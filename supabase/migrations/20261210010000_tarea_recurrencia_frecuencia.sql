-- Las tareas recurrentes pueden repetirse a diario, cada semana o cada mes.
--   diaria:  recurrencia_dia es null; se repite todos los días a recurrencia_hora.
--   semanal: recurrencia_dia es el día de la semana (0 = domingo … 6 = sábado).
--   mensual: recurrencia_dia es el día del mes (1 … 31). Si el mes tiene menos
--            días, la tarea vence el último día de ese mes.
-- Las tareas recurrentes que ya existían eran semanales.
alter table public.obra_tareas
  add column if not exists recurrencia_frecuencia text
    check (recurrencia_frecuencia in ('diaria', 'semanal', 'mensual'));

update public.obra_tareas set recurrencia_frecuencia = 'semanal'
where es_recurrente and recurrencia_frecuencia is null;

alter table public.obra_tareas drop constraint if exists obra_tareas_recurrencia_dia_check;
alter table public.obra_tareas add constraint obra_tareas_recurrencia_dia_check check (
  recurrencia_dia is null
  or (recurrencia_frecuencia = 'semanal' and recurrencia_dia between 0 and 6)
  or (recurrencia_frecuencia = 'mensual' and recurrencia_dia between 1 and 31)
);

drop function if exists public.tarea_guardar(
  uuid,text,uuid,text,timestamptz,uuid,timestamptz,text,boolean,boolean,smallint,time,uuid);

create function public.tarea_guardar(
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
  _padre uuid default null,
  _recurrencia_frecuencia text default 'semanal'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  empresa uuid := public.current_company_id();
  director boolean := public.is_director_of(empresa);
  recurrente boolean := coalesce(_es_recurrente, false);
  frecuencia text := case when coalesce(_es_recurrente, false) then coalesce(_recurrencia_frecuencia, 'semanal') end;
  dia smallint := case when coalesce(_es_recurrente, false) and _recurrencia_frecuencia is distinct from 'diaria'
    then _recurrencia_dia end;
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
  if recurrente then
    if frecuencia not in ('diaria', 'semanal', 'mensual') then
      raise exception 'Selecciona si la tarea se repite a diario, cada semana o cada mes';
    end if;
    if _recurrencia_hora is null
      or (frecuencia = 'semanal' and (dia is null or dia not between 0 and 6))
      or (frecuencia = 'mensual' and (dia is null or dia not between 1 and 31)) then
      raise exception 'Selecciona el día y la hora para la tarea recurrente';
    end if;
  end if;
  if _padre is not null and recurrente then
    raise exception 'Una subtarea no puede ser recurrente';
  end if;

  if _id is null then
    insert into public.obra_tareas (
      company_id, obra_id, creado_por, asignado_a, titulo, descripcion, fecha_limite, prioridad,
      requiere_evidencia, es_recurrente, recurrencia_frecuencia, recurrencia_dia, recurrencia_hora, padre_id
    )
    values (
      empresa, _obra, auth.uid(), _asignado, btrim(_titulo), _descripcion, _fecha, _prioridad::public.tarea_prioridad,
      coalesce(_requiere_evidencia, false),
      recurrente,
      frecuencia,
      dia,
      case when recurrente then _recurrencia_hora else null end,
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
      es_recurrente = recurrente,
      recurrencia_frecuencia = frecuencia,
      recurrencia_dia = dia,
      recurrencia_hora = case when recurrente then _recurrencia_hora else null end
    where id = _id and company_id = empresa and obra_id = _obra and updated_at = _version
      and (director or creado_por = auth.uid())
    returning id into guardada;
    if not found then raise exception 'La tarea cambió o ya no está disponible'; end if;
  end if;
  return guardada;
end;
$$;

revoke all on function public.tarea_guardar(
  uuid,text,uuid,text,timestamptz,uuid,timestamptz,text,boolean,boolean,smallint,time,uuid,text) from public, anon;
grant execute on function public.tarea_guardar(
  uuid,text,uuid,text,timestamptz,uuid,timestamptz,text,boolean,boolean,smallint,time,uuid,text) to authenticated;

-- Siguiente vencimiento de una tarea recurrente, contado desde ahora y en la
-- hora local de México.
create or replace function public.tarea_proxima_fecha(
  _frecuencia text,
  _dia smallint,
  _hora time,
  _desde timestamptz default now()
) returns timestamptz
language plpgsql stable set search_path = '' as $$
declare
  ahora_local timestamp := _desde at time zone 'America/Mexico_City';
  hoy date := ahora_local::date;
  mes date;
  fecha date;
begin
  if _hora is null then return null; end if;
  if _frecuencia = 'diaria' then
    fecha := hoy;
    if ahora_local::time >= _hora then fecha := hoy + 1; end if;
  elsif _frecuencia = 'mensual' then
    if _dia is null then return null; end if;
    mes := date_trunc('month', hoy)::date;
    fecha := mes + (least(_dia, extract(day from (mes + interval '1 month - 1 day'))::integer) - 1);
    if fecha + _hora <= ahora_local then
      mes := (mes + interval '1 month')::date;
      fecha := mes + (least(_dia, extract(day from (mes + interval '1 month - 1 day'))::integer) - 1);
    end if;
  else
    if _dia is null then return null; end if;
    fecha := hoy + (_dia - extract(dow from ahora_local)::integer + 7) % 7;
    if fecha = hoy and ahora_local::time >= _hora then fecha := hoy + 7; end if;
  end if;
  return (fecha + _hora) at time zone 'America/Mexico_City';
end;
$$;

revoke all on function public.tarea_proxima_fecha(text,smallint,time,timestamptz) from public, anon, authenticated;

create or replace function public.tarea_cambiar_estatus(
  _id uuid,
  _estatus text,
  _version timestamptz,
  _nota text default null,
  _foto text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  empresa uuid := public.current_company_id();
  director boolean := public.is_director_of(empresa);
  t public.obra_tareas%rowtype;
  accion text;
  tiene_adjunto boolean;
  proxima_fecha timestamptz;
  actor text;
begin
  select * into t from public.obra_tareas
  where id = _id and company_id = empresa
    and (director or (asignado_a = auth.uid() and public.is_member_of_obra(obra_id)))
    and public.has_obra_permission(obra_id, 'tareas.ver')
  for update;

  if not found then
    raise exception 'Tarea no disponible';
  end if;
  -- Nadie más que Dirección puede cancelar una tarea.
  if _estatus = 'cancelada' and not director then
    raise exception 'Solo Dirección puede cancelar tareas';
  end if;
  -- Y una cancelación solo la puede revertir Dirección.
  if t.estatus = 'cancelada' and not director then
    raise exception 'Solo Dirección puede reabrir una tarea cancelada';
  end if;
  if t.updated_at is distinct from _version then
    raise exception 'La tarea cambió. Actualiza la lista e inténtalo de nuevo';
  end if;

  if _estatus = 'pendiente' and t.estatus in ('completada', 'cancelada') then
    accion := 'Reabierta';
  elsif _estatus = 'en_progreso' and t.estatus = 'pendiente' then
    accion := 'Iniciada';
  elsif _estatus = 'completada' and t.estatus in ('pendiente', 'en_progreso') then
    accion := 'Completada';
  elsif _estatus = 'cancelada' and t.estatus in ('pendiente', 'en_progreso') then
    accion := 'Cancelada';
  else
    raise exception 'Cambio de estatus no disponible';
  end if;

  if (_foto is not null and _estatus <> 'completada') or
     (_nota is not null and _estatus not in ('completada', 'cancelada')) then
    raise exception 'La nota o la foto no corresponden a este cambio de estatus';
  end if;

  if _estatus = 'completada' and t.requiere_evidencia and nullif(btrim(coalesce(_foto, '')), '') is null then
    select exists(select 1 from public.obra_tarea_adjuntos where tarea_id = _id) into tiene_adjunto;
    if not tiene_adjunto then
      raise exception 'Esta tarea requiere un archivo de evidencia para completarse';
    end if;
  end if;

  update public.obra_tareas set
    estatus = _estatus,
    completada_at = case when _estatus = 'completada' then now() else null end
  where id = _id;

  select nombre_completo into actor from public.profiles where id = auth.uid();
  insert into public.tarea_historial (tarea_id, accion, actor_id, actor_nombre, nota, foto)
  values (
    _id,
    accion,
    auth.uid(),
    coalesce(actor, 'Usuario'),
    nullif(btrim(coalesce(_nota, '')), ''),
    _foto
  );

  if _estatus = 'completada' and t.es_recurrente then
    proxima_fecha := public.tarea_proxima_fecha(
      coalesce(t.recurrencia_frecuencia, 'semanal'), t.recurrencia_dia, t.recurrencia_hora);
    if proxima_fecha is not null then
      insert into public.obra_tareas (
        company_id, obra_id, creado_por, asignado_a, titulo, descripcion, fecha_limite, prioridad,
        requiere_evidencia, es_recurrente, recurrencia_frecuencia, recurrencia_dia, recurrencia_hora
      ) values (
        t.company_id, t.obra_id, t.creado_por, t.asignado_a, t.titulo, t.descripcion, proxima_fecha, t.prioridad,
        t.requiere_evidencia, t.es_recurrente, coalesce(t.recurrencia_frecuencia, 'semanal'),
        t.recurrencia_dia, t.recurrencia_hora
      );
    end if;
  end if;
end;
$$;

revoke all on function public.tarea_cambiar_estatus(uuid,text,timestamptz,text,text) from public, anon;
grant execute on function public.tarea_cambiar_estatus(uuid,text,timestamptz,text,text) to authenticated;
