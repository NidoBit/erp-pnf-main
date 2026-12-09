-- Comentarios de tareas: los escriben la persona asignada o Dirección y son de texto.
-- Los comentarios heredan la visibilidad de la tarea (obra, permiso tareas.ver y responsable).

create table public.obra_tarea_comentarios (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  tarea_id uuid not null references public.obra_tareas(id) on delete cascade,
  autor_id uuid not null,
  autor_nombre text not null,
  comentario text not null check (length(btrim(comentario)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index obra_tarea_comentarios_tarea_idx
  on public.obra_tarea_comentarios (tarea_id, created_at);

alter table public.obra_tarea_comentarios enable row level security;
revoke all on public.obra_tarea_comentarios from public, anon, authenticated;
grant select on public.obra_tarea_comentarios to authenticated;

create policy comentarios_visibles on public.obra_tarea_comentarios
  for select to authenticated using (
    exists (select 1 from public.obra_tareas t where t.id = tarea_id)
  );

-- La escritura pasa por esta función: valida que quien comenta sea la persona asignada
-- o parte de Dirección, y avisa a la contraparte.
create function public.tarea_comentar(_tarea uuid, _comentario text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  t public.obra_tareas%rowtype;
  actor text;
  nuevo uuid;
begin
  select * into t from public.obra_tareas
    where id = _tarea
      and company_id = public.current_company_id()
      and (asignado_a = auth.uid() or public.is_director_of(company_id))
      and public.has_obra_permission(obra_id, 'tareas.ver');
  if not found then
    raise exception 'Solo la persona asignada o Dirección pueden comentar esta tarea';
  end if;
  if length(btrim(coalesce(_comentario, ''))) not between 1 and 2000 then
    raise exception 'El comentario debe tener entre 1 y 2000 caracteres';
  end if;

  select nombre_completo into actor from public.profiles where id = auth.uid();

  insert into public.obra_tarea_comentarios (company_id, tarea_id, autor_id, autor_nombre, comentario)
    values (t.company_id, t.id, auth.uid(), actor, btrim(_comentario))
    returning id into nuevo;

  if t.asignado_a = auth.uid() then
    -- El responsable comenta: se avisa a Dirección.
    insert into public.notificaciones (user_id, company_id, obra_id, tipo, titulo, mensaje, link)
      select ur.user_id, t.company_id, t.obra_id, 'tarea_comentario',
        'Nuevo comentario en tarea',
        format('%s comentó «%s»: %s', actor, t.titulo, left(btrim(_comentario), 140)),
        '/app/obras/' || t.obra_id || '/tareas'
      from public.user_roles ur
      join public.profiles p on p.id = ur.user_id and p.is_active
      where ur.company_id = t.company_id
        and ur.role = 'director'
        and ur.user_id <> auth.uid();
  else
    -- Dirección comenta: se avisa al responsable.
    insert into public.notificaciones (user_id, company_id, obra_id, tipo, titulo, mensaje, link)
      values (t.asignado_a, t.company_id, t.obra_id, 'tarea_comentario',
        'Nuevo comentario en tarea',
        format('%s comentó «%s»: %s', actor, t.titulo, left(btrim(_comentario), 140)),
        '/app/obras/' || t.obra_id || '/tareas');
  end if;

  return nuevo;
end;
$$;

revoke all on function public.tarea_comentar(uuid, text) from public, anon;
grant execute on function public.tarea_comentar(uuid, text) to authenticated;
