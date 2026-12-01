create type public.tarea_prioridad as enum ('Baja', 'Media', 'Alta');
alter table public.obra_tareas add column prioridad public.tarea_prioridad;

-- En llamadas anteriores que omiten el campo, conservar su valor al editar.
-- Un NULL explícito quita la prioridad.
drop function public.tarea_guardar(uuid,text,uuid,text,date,uuid,timestamptz);
create function public.tarea_guardar(_obra uuid, _titulo text, _asignado uuid,
  _descripcion text default null, _fecha date default null, _id uuid default null,
  _version timestamptz default null, _prioridad text default '') returns uuid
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
    insert into public.obra_tareas (company_id, obra_id, creado_por, asignado_a, titulo, descripcion, fecha_limite, prioridad)
    values (empresa, _obra, auth.uid(), _asignado, btrim(_titulo), _descripcion, _fecha, nullif(_prioridad, '')::public.tarea_prioridad)
    returning id into guardada;
  else
    update public.obra_tareas set titulo = btrim(_titulo), asignado_a = _asignado,
      descripcion = _descripcion, fecha_limite = _fecha,
      prioridad = case when _prioridad = '' then prioridad else _prioridad::public.tarea_prioridad end
    where id = _id and company_id = empresa and obra_id = _obra and updated_at = _version
      and (director or asignado_a = auth.uid())
    returning id into guardada;
    if not found then raise exception 'La tarea cambió o ya no está disponible'; end if;
  end if;
  return guardada;
end;
$$;
revoke all on function public.tarea_guardar(uuid,text,uuid,text,date,uuid,timestamptz,text) from public, anon;
grant execute on function public.tarea_guardar(uuid,text,uuid,text,date,uuid,timestamptz,text) to authenticated;
