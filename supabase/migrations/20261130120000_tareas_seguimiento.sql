-- Only visible works can expose their team, tasks and evidence.
create policy tareas_permiso on public.obra_tareas as restrictive for all to authenticated
  using (public.has_obra_permission(obra_id, 'tareas.ver') and company_id = public.current_company_id())
  with check (public.has_obra_permission(obra_id, 'tareas.ver') and company_id = public.current_company_id());

create function public.tarea_responsables(_obra uuid)
returns table(id uuid, nombre text, roles text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nombre_completo, string_agg(distinct coalesce(cr.name, initcap(ur.role::text)), ', ')
  from public.obras o
  join public.profiles p on p.company_id = o.company_id and p.is_active
  join public.user_roles ur on ur.company_id = o.company_id and ur.user_id = p.id
  left join public.company_roles cr on cr.id = ur.custom_role_id
  left join public.role_permissions cp on cp.company_id = o.company_id
    and cp.role = coalesce(ur.custom_role_id::text, ur.role::text) and cp.action_key = 'tareas.ver'
  left join public.obra_role_permissions op on op.obra_id = o.id and op.company_id = o.company_id
    and op.role = coalesce(ur.custom_role_id::text, ur.role::text) and op.action_key = 'tareas.ver'
  where o.id = _obra and public.has_obra_permission(o.id, 'tareas.ver')
    and (public.is_director_of(o.company_id) or public.is_member_of_obra(o.id))
  group by p.id, p.nombre_completo, o.id
  having bool_or(ur.role = 'director') or
    (exists (select 1 from public.obra_team t where t.obra_id = o.id and t.user_id = p.id)
     and bool_or(coalesce(op.allowed, cp.allowed, ur.custom_role_id is null and
       (public.obra_permission_defaults() -> 'tareas.ver' ->> ur.role::text)::boolean)))
  order by p.nombre_completo, p.id;
$$;

create table public.tarea_historial (
  id uuid primary key default gen_random_uuid(),
  tarea_id uuid not null references public.obra_tareas(id) on delete cascade,
  accion text not null,
  actor_id uuid not null,
  actor_nombre text not null,
  fecha timestamptz not null default now(),
  nota text check (length(nota) <= 2000),
  foto text check (length(foto) <= 700000 and foto like 'data:image/jpeg;base64,/9j/%'),
  tiene_foto boolean generated always as (foto is not null) stored
);
create index tarea_historial_por_tarea on public.tarea_historial(tarea_id, fecha desc);
alter table public.tarea_historial enable row level security;
revoke all on public.tarea_historial from public, anon, authenticated;
grant select on public.tarea_historial to authenticated;
create policy historial_visible on public.tarea_historial for select to authenticated using (
  exists (select 1 from public.obra_tareas t where t.id = tarea_id)
);

-- The ordinary client can edit task details. Status, actors and timestamps are server-owned.
revoke insert, update on public.obra_tareas from public, anon, authenticated;
grant insert(company_id, obra_id, titulo, descripcion, asignado_a, creado_por, fecha_limite),
  update(titulo, descripcion, asignado_a, fecha_limite) on public.obra_tareas to authenticated;

create function public.tarea_registrar_edicion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  responsable text;
  accion text;
  actor text;
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' or new.asignado_a is distinct from old.asignado_a then
    select r.nombre into responsable from public.tarea_responsables(new.obra_id) r where r.id = new.asignado_a;
    if not found then raise exception 'La persona asignada debe tener acceso a Tareas en esta obra'; end if;
    accion := case when tg_op = 'INSERT' then 'Creada' else 'Reasignada' end;
    if new.asignado_a <> auth.uid() then
      insert into public.notificaciones(user_id, company_id, obra_id, tipo, titulo, mensaje, link)
      values (new.asignado_a, new.company_id, new.obra_id, 'tarea_asignada', 'Nueva tarea asignada',
        format('Se te asignó la tarea «%s».', new.titulo), '/app/obras/' || new.obra_id || '/tareas');
    end if;
  else
    accion := 'Editada';
  end if;
  select nombre_completo into actor from public.profiles where id = auth.uid();
  insert into public.tarea_historial(tarea_id, accion, actor_id, actor_nombre, nota)
  values (new.id, accion, auth.uid(), actor, case when responsable is not null then 'Responsable: ' || responsable end);
  return new;
end;
$$;
create trigger tarea_edicion after insert or update of titulo, descripcion, asignado_a, fecha_limite
  on public.obra_tareas for each row execute function public.tarea_registrar_edicion();

create or replace function public.tarea_cambiar_estatus(_id uuid, _estatus text, _version timestamptz,
  _nota text default null, _foto text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  tarea public.obra_tareas;
  accion text;
begin
  select * into tarea from public.obra_tareas t where t.id = _id
    and t.company_id = public.current_company_id()
    and (public.is_director_of(t.company_id) or public.is_member_of_obra(t.obra_id))
    and public.has_obra_permission(t.obra_id, 'tareas.ver') for update;
  if not found then raise exception 'Tarea no disponible'; end if;
  if tarea.updated_at is distinct from _version then raise exception 'La tarea cambió. Actualiza la lista e inténtalo de nuevo'; end if;
  if _estatus = 'pendiente' and tarea.estatus in ('completada','cancelada') then accion := 'Reabierta';
  elsif _estatus = 'en_progreso' and tarea.estatus = 'pendiente' then accion := 'Iniciada';
  elsif _estatus = 'completada' and tarea.estatus in ('pendiente','en_progreso') then accion := 'Completada';
  elsif _estatus = 'cancelada' and tarea.estatus in ('pendiente','en_progreso') then accion := 'Cancelada';
  else raise exception 'Cambio de estatus no disponible'; end if;
  if (_foto is not null and _estatus <> 'completada') or
     (_nota is not null and _estatus not in ('completada','cancelada')) then
    raise exception 'La nota o la foto no corresponden a este cambio de estatus';
  end if;
  update public.obra_tareas set estatus = _estatus,
    completada_at = case when _estatus = 'completada' then now() end where id = _id;
  insert into public.tarea_historial(tarea_id, accion, actor_id, actor_nombre, nota, foto)
    select _id, accion, p.id, p.nombre_completo, nullif(btrim(_nota), ''), _foto
    from public.profiles p where p.id = auth.uid();
end;
$$;
revoke all on function public.tarea_registrar_edicion(), public.tarea_responsables(uuid),
  public.tarea_cambiar_estatus(uuid,text,timestamptz,text,text) from public, anon, authenticated;
grant execute on function public.tarea_responsables(uuid),
  public.tarea_cambiar_estatus(uuid,text,timestamptz,text,text) to authenticated;
