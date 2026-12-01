-- El historial y las fotos heredan la visibilidad de obra_tareas mediante historial_visible.
create policy tareas_por_responsable on public.obra_tareas as restrictive for all to authenticated
  using (asignado_a = (select auth.uid()) or public.is_director_of(company_id))
  with check (true);

-- El traspaso puede dejar la fila fuera de la vista de quien la creó o editó.
-- Devuelve únicamente el identificador y verifica al responsable anterior en el UPDATE.
create function public.tarea_guardar(_obra uuid, _titulo text, _asignado uuid,
  _descripcion text default null, _fecha date default null, _id uuid default null,
  _version timestamptz default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  empresa uuid := public.current_company_id();
  director boolean := public.is_director_of(empresa);
  guardada uuid;
begin
  if empresa is null or not public.has_obra_permission(_obra, 'tareas.ver')
    or not (director or public.is_member_of_obra(_obra)) then
    raise exception 'Obra no disponible';
  end if;
  if _titulo is null or length(btrim(_titulo)) not between 1 and 255 or length(_descripcion) > 2000 then
    raise exception 'Revisa el título y la descripción de la tarea';
  end if;
  if _id is null then
    insert into public.obra_tareas (company_id, obra_id, creado_por, asignado_a, titulo, descripcion, fecha_limite)
    values (empresa, _obra, auth.uid(), _asignado, btrim(_titulo), _descripcion, _fecha)
    returning id into guardada;
  else
    update public.obra_tareas set titulo = btrim(_titulo), asignado_a = _asignado,
      descripcion = _descripcion, fecha_limite = _fecha
    where id = _id and company_id = empresa and obra_id = _obra and updated_at = _version
      and (director or asignado_a = auth.uid())
    returning id into guardada;
    if not found then raise exception 'La tarea cambió o ya no está disponible'; end if;
  end if;
  return guardada;
end;
$$;
revoke all on function public.tarea_guardar(uuid,text,uuid,text,date,uuid,timestamptz) from public, anon;
grant execute on function public.tarea_guardar(uuid,text,uuid,text,date,uuid,timestamptz) to authenticated;

create or replace function public.tarea_cambiar_estatus(_id uuid, _estatus text, _version timestamptz,
  _nota text default null, _foto text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  tarea public.obra_tareas;
  accion text;
begin
  select * into tarea from public.obra_tareas t where t.id = _id
    and t.company_id = public.current_company_id()
    and (public.is_director_of(t.company_id) or
         (t.asignado_a = auth.uid() and public.is_member_of_obra(t.obra_id)))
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
