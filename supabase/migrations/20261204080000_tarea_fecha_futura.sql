-- Al crear una tarea, la fecha y hora límite deben ser futuras. En edición se
-- permite conservar una fecha pasada para no bloquear tareas ya vencidas.

create or replace function public.tarea_guardar(
  _obra uuid,
  _titulo text,
  _asignado uuid,
  _descripcion text default null,
  _fecha timestamptz default null,
  _id uuid default null,
  _version timestamptz default null,
  _prioridad text default '',
  _requiere_evidencia boolean default false,
  _es_recurrente boolean default false,
  _recurrencia_dia smallint default null,
  _recurrencia_hora time default null,
  _padre uuid default null
) returns uuid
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
  if _fecha is null then
    raise exception 'La fecha y hora límite son obligatorias';
  end if;
  if _id is null and _fecha <= now() then
    raise exception 'La fecha y hora límite deben ser futuras';
  end if;
  if nullif(_prioridad, '') is null then
    raise exception 'La prioridad es obligatoria';
  end if;
  if coalesce(_es_recurrente, false) and (_recurrencia_dia is null or _recurrencia_dia not between 0 and 6 or _recurrencia_hora is null) then
    raise exception 'Selecciona el día y la hora para la tarea recurrente';
  end if;
  if _padre is not null and coalesce(_es_recurrente, false) then
    raise exception 'Una subtarea no puede ser recurrente';
  end if;

  if _id is null then
    insert into public.obra_tareas (
      company_id, obra_id, creado_por, asignado_a, titulo, descripcion, fecha_limite, prioridad,
      requiere_evidencia, es_recurrente, recurrencia_dia, recurrencia_hora, padre_id
    )
    values (
      empresa, _obra, auth.uid(), _asignado, btrim(_titulo), _descripcion, _fecha, _prioridad::public.tarea_prioridad,
      coalesce(_requiere_evidencia, false),
      coalesce(_es_recurrente, false),
      case when coalesce(_es_recurrente, false) then _recurrencia_dia else null end,
      case when coalesce(_es_recurrente, false) then _recurrencia_hora else null end,
      _padre
    )
    returning id into guardada;
  else
    -- Solo Dirección o quien creó la tarea pueden modificarla o reasignarla.
    -- El padre no se modifica al editar: una subtarea conserva su tarea principal.
    update public.obra_tareas set
      titulo = btrim(_titulo),
      asignado_a = _asignado,
      descripcion = _descripcion,
      fecha_limite = _fecha,
      prioridad = _prioridad::public.tarea_prioridad,
      requiere_evidencia = coalesce(_requiere_evidencia, false),
      es_recurrente = coalesce(_es_recurrente, false),
      recurrencia_dia = case when coalesce(_es_recurrente, false) then _recurrencia_dia else null end,
      recurrencia_hora = case when coalesce(_es_recurrente, false) then _recurrencia_hora else null end
    where id = _id and company_id = empresa and obra_id = _obra and updated_at = _version
      and (director or creado_por = auth.uid())
    returning id into guardada;
    if not found then raise exception 'La tarea cambió o ya no está disponible'; end if;
  end if;
  return guardada;
end;
$$;

revoke all on function public.tarea_guardar(
  uuid,text,uuid,text,timestamptz,uuid,timestamptz,text,boolean,boolean,smallint,time,uuid) from public, anon;
grant execute on function public.tarea_guardar(
  uuid,text,uuid,text,timestamptz,uuid,timestamptz,text,boolean,boolean,smallint,time,uuid) to authenticated;
