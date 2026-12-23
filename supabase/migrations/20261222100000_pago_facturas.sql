-- Facturas obligatorias al registrar un pago.
--
-- pagos.factura_estatus: null = el pago no requiere factura (o es anterior a
--   esta regla), 'pendiente' = se registró como urgente y falta la factura,
--   'completa' = ya tiene sus facturas (PDF y XML).
-- pago_facturas: una fila por factura, con su PDF y su XML.
-- Mientras un pago siga pendiente, un job de pg_cron avisa cada hora, de 8:00 a
-- 18:00 (hora de México), a quien lo registró.

alter table public.pagos
  add column if not exists factura_estatus text
    check (factura_estatus in ('pendiente', 'completa')),
  add column if not exists factura_recordada_at timestamptz;

create index if not exists pagos_factura_pendiente_idx on public.pagos (company_id)
  where factura_estatus = 'pendiente' and cancelado_at is null;

create table if not exists public.pago_facturas (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  pago_id uuid not null references public.pagos(id) on delete cascade,
  uuid_fiscal uuid not null,
  serie_folio text,
  rfc_emisor text not null,
  nombre_emisor text,
  total numeric(14,2) not null check (total >= 0),
  moneda text not null default 'MXN',
  pdf_path text not null unique,
  pdf_nombre text not null check (char_length(pdf_nombre) between 1 and 255),
  xml_path text not null unique,
  xml_nombre text not null check (char_length(xml_nombre) between 1 and 255),
  creado_por uuid not null,
  created_at timestamptz not null default now(),
  unique (pago_id, uuid_fiscal)
);

create index if not exists pago_facturas_company_idx on public.pago_facturas (company_id);

-- Solo el servidor escribe: valida el XML antes de guardar la factura.
revoke all on public.pago_facturas from public, anon, authenticated;
grant select on public.pago_facturas to authenticated;
grant all on public.pago_facturas to service_role;
alter table public.pago_facturas enable row level security;

-- Misma visibilidad que public.pagos.
drop policy if exists "pago_facturas_ver" on public.pago_facturas;
create policy "pago_facturas_ver" on public.pago_facturas
  for select to authenticated
  using (
    company_id = public.current_company_id()
    and (
      public.is_director_of(company_id)
      or public.has_role(auth.uid(), company_id, 'administrativo'::public.app_role)
    )
  );

-- Archivos: <company_id>/<user_id>/<uuid>.(pdf|xml), hasta 10 MB.
insert into storage.buckets (id, name, public, file_size_limit)
values ('pagos-facturas', 'pagos-facturas', false, 10485760)
on conflict (id) do update
set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "pagos_facturas_select" on storage.objects;
create policy "pagos_facturas_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'pagos-facturas'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and (
      public.is_director_of(public.current_company_id())
      or public.has_role(auth.uid(), public.current_company_id(), 'administrativo'::public.app_role)
    )
  );

drop policy if exists "pagos_facturas_insert" on storage.objects;
create policy "pagos_facturas_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pagos-facturas'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and (storage.foldername(name))[2] = auth.uid()::text
    and storage.filename(name) ~
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|xml)$'
    and (
      public.is_director_of(public.current_company_id())
      or public.has_role(auth.uid(), public.current_company_id(), 'administrativo'::public.app_role)
    )
  );

-- Solo se pueden borrar archivos propios que no quedaron ligados a un pago
-- (se usa para limpiar cuando el registro del pago falla).
drop policy if exists "pagos_facturas_delete" on storage.objects;
create policy "pagos_facturas_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'pagos-facturas'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and (storage.foldername(name))[2] = auth.uid()::text
    and not exists (
      select 1 from public.pago_facturas f where name in (f.pdf_path, f.xml_path)
    )
  );

-- Al completar las facturas o cancelar el pago, los recordatorios sin leer se
-- apagan junto con el job.
create or replace function public.pago_factura_apagar_recordatorios() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.notificaciones set leida_at = now()
  where user_id = new.creado_por
    and tipo = 'pago_factura_pendiente'
    and link = '/app/admin/cuentas-por-pagar?tab=facturas&pago=' || new.id
    and leida_at is null;
  return null;
end;
$$;
revoke all on function public.pago_factura_apagar_recordatorios() from public, anon, authenticated;

drop trigger if exists pago_factura_apagar_recordatorios on public.pagos;
create trigger pago_factura_apagar_recordatorios
  after update of factura_estatus, cancelado_at on public.pagos
  for each row
  when (
    old.factura_estatus = 'pendiente'
    and (new.factura_estatus is distinct from 'pendiente' or new.cancelado_at is not null)
  )
  execute function public.pago_factura_apagar_recordatorios();

-- Un recordatorio por pago y por hora. El anterior se marca como leído para que
-- no se acumulen en la campana.
create or replace function public.pago_recordar_facturas(_ahora timestamptz default now())
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  p record;
  avisos integer := 0;
  enlace text;
begin
  if extract(hour from _ahora at time zone 'America/Mexico_City') not between 8 and 18 then
    return 0;
  end if;

  for p in
    select g.id, g.company_id, g.creado_por, g.concepto, g.monto,
      coalesce(oc.obra_id, cxp.obra_id) as obra_id
    from public.pagos g
    join public.profiles u on u.id = g.creado_por and u.is_active
    left join public.ordenes_compra oc on g.origen_tipo = 'oc' and oc.id = g.origen_id
    left join public.cuentas_por_pagar cxp on g.origen_tipo = 'cxp' and cxp.id = g.origen_id
    where g.factura_estatus = 'pendiente'
      and g.cancelado_at is null
      and (g.factura_recordada_at is null
        or g.factura_recordada_at < date_trunc('hour', _ahora))
    for update of g skip locked
  loop
    enlace := '/app/admin/cuentas-por-pagar?tab=facturas&pago=' || p.id;
    update public.notificaciones set leida_at = now()
    where user_id = p.creado_por and tipo = 'pago_factura_pendiente'
      and link = enlace and leida_at is null;

    insert into public.notificaciones (user_id, company_id, obra_id, tipo, titulo, mensaje, link)
    values (p.creado_por, p.company_id, p.obra_id, 'pago_factura_pendiente',
      'Falta subir la factura de un pago',
      format('%s por $%s: sube la factura (PDF) y su XML para dejar de recibir este aviso.',
        coalesce(p.concepto, 'Pago'), to_char(p.monto, 'FM999,999,999,990.00')),
      enlace);
    update public.pagos set factura_recordada_at = _ahora where id = p.id;
    avisos := avisos + 1;
  end loop;
  return avisos;
end;
$$;
revoke all on function public.pago_recordar_facturas(timestamptz) from public, anon, authenticated;

create extension if not exists pg_cron;

select cron.unschedule('pagos-recordar-facturas')
where exists (select 1 from cron.job where jobname = 'pagos-recordar-facturas');

-- Cada hora en punto; la función decide si está dentro del horario de México.
select cron.schedule(
  'pagos-recordar-facturas',
  '0 * * * *',
  $cron$ select public.pago_recordar_facturas(); $cron$
);
