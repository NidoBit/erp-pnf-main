-- Facturas del proveedor por orden de compra, sus conceptos y sus complementos
-- de pago.
--
-- pago_facturas deja de depender de un pago: la factura de una OC se puede subir
--   en cuanto el proveedor la entrega. oc_id = la orden que factura; pago_id =
--   el pago con el que se subió, si fue con uno.
-- factura_conceptos: los conceptos del XML y el insumo de la orden que cobran.
--   Una orden puede quedar repartida entre varias facturas.
-- factura_complementos: complementos de pago (CFDI tipo P). Se ligan a las
--   facturas por folio fiscal, porque uno solo puede pagar varias.

alter table public.pago_facturas
  alter column pago_id drop not null,
  add column if not exists oc_id uuid references public.ordenes_compra(id) on delete cascade,
  -- Importe antes de impuestos: el total de la OC también es antes de IVA.
  add column if not exists subtotal numeric(14,2) check (subtotal >= 0),
  -- PUE = pago en una exhibición; PPD = en parcialidades o diferido (exige complemento).
  add column if not exists metodo_pago text;

update public.pago_facturas f set oc_id = p.origen_id
from public.pagos p
where p.id = f.pago_id and p.origen_tipo = 'oc' and f.oc_id is null
  and exists (select 1 from public.ordenes_compra oc where oc.id = p.origen_id);

alter table public.pago_facturas drop constraint if exists pago_facturas_origen_check;
alter table public.pago_facturas add constraint pago_facturas_origen_check
  check (pago_id is not null or oc_id is not null);

create index if not exists pago_facturas_oc_idx on public.pago_facturas (oc_id);
create index if not exists pago_facturas_uuid_idx on public.pago_facturas (company_id, uuid_fiscal);
-- La misma factura no se sube dos veces directamente a la orden.
create unique index if not exists pago_facturas_oc_uuid_key
  on public.pago_facturas (oc_id, uuid_fiscal) where pago_id is null;

create table if not exists public.factura_conceptos (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  factura_id uuid not null references public.pago_facturas(id) on delete cascade,
  orden integer not null,
  descripcion text not null,
  cantidad numeric not null,
  unidad text,
  valor_unitario numeric not null,
  -- Ya con el descuento restado y antes de impuestos.
  importe numeric(14,2) not null,
  insumo_id uuid references public.insumos(id) on delete set null,
  unique (factura_id, orden)
);
create index if not exists factura_conceptos_company_idx on public.factura_conceptos (company_id);

create table if not exists public.factura_complementos (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  uuid_fiscal uuid not null,
  serie_folio text,
  rfc_emisor text not null,
  nombre_emisor text,
  fecha_pago date not null,
  xml_path text not null unique,
  xml_nombre text not null check (char_length(xml_nombre) between 1 and 255),
  -- El PDF es opcional: el comprobante fiscal es el XML.
  pdf_path text unique,
  pdf_nombre text check (char_length(pdf_nombre) between 1 and 255),
  creado_por uuid not null,
  created_at timestamptz not null default now(),
  unique (company_id, uuid_fiscal),
  check ((pdf_path is null) = (pdf_nombre is null))
);

create table if not exists public.factura_complemento_documentos (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  complemento_id uuid not null references public.factura_complementos(id) on delete cascade,
  factura_uuid uuid not null,
  parcialidad integer,
  importe_pagado numeric(14,2) not null check (importe_pagado >= 0),
  saldo_insoluto numeric(14,2)
);
create index if not exists factura_complemento_documentos_complemento_idx
  on public.factura_complemento_documentos (complemento_id);
create index if not exists factura_complemento_documentos_factura_idx
  on public.factura_complemento_documentos (company_id, factura_uuid);

-- Solo el servidor escribe (valida el XML antes); se ven igual que las facturas.
do $$
declare
  t text;
begin
  foreach t in array array['factura_conceptos', 'factura_complementos', 'factura_complemento_documentos']
  loop
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_ver', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (
        company_id = public.current_company_id()
        and (
          public.is_director_of(company_id)
          or public.has_role(auth.uid(), company_id, ''administrativo''::public.app_role)
        )
      )', t || '_ver', t);
  end loop;
end;
$$;

-- Los archivos de un complemento guardado tampoco se pueden borrar.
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
    and not exists (
      select 1 from public.factura_complementos c where name in (c.pdf_path, c.xml_path)
    )
  );
