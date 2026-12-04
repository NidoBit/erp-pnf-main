alter table public.obra_tareas
  add column if not exists requiere_evidencia boolean not null default false,
  add column if not exists es_recurrente boolean not null default false,
  add column if not exists recurrencia_dia smallint check (recurrencia_dia between 0 and 6),
  add column if not exists recurrencia_hora time;

drop function if exists public.tarea_guardar(uuid,text,uuid,text,timestamptz,uuid,timestamptz,text);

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
  _recurrencia_hora time default null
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
  if nullif(_prioridad, '') is null then
    raise exception 'La prioridad es obligatoria';
  end if;
  if coalesce(_es_recurrente, false) and (_recurrencia_dia is null or _recurrencia_dia not between 0 and 6 or _recurrencia_hora is null) then
    raise exception 'Selecciona el día y la hora para la tarea recurrente';
  end if;

  if _id is null then
    insert into public.obra_tareas (
      company_id, obra_id, creado_por, asignado_a, titulo, descripcion, fecha_limite, prioridad,
      requiere_evidencia, es_recurrente, recurrencia_dia, recurrencia_hora
    )
    values (
      empresa, _obra, auth.uid(), _asignado, btrim(_titulo), _descripcion, _fecha, _prioridad::public.tarea_prioridad,
      coalesce(_requiere_evidencia, false),
      coalesce(_es_recurrente, false),
      case when coalesce(_es_recurrente, false) then _recurrencia_dia else null end,
      case when coalesce(_es_recurrente, false) then _recurrencia_hora else null end
    )
    returning id into guardada;
  else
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
      and (director or asignado_a = auth.uid())
    returning id into guardada;
    if not found then raise exception 'La tarea cambió o ya no está disponible'; end if;
  end if;
  return guardada;
end;
$$;

revoke all on function public.tarea_guardar(uuid,text,uuid,text,timestamptz,uuid,timestamptz,text,boolean,boolean,smallint,time) from public, anon;
grant execute on function public.tarea_guardar(uuid,text,uuid,text,timestamptz,uuid,timestamptz,text,boolean,boolean,smallint,time) to authenticated;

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
  tiene_adjunto boolean;
  ahora_local timestamp;
  dias_hasta integer;
  proxima_fecha timestamptz;
begin
  select * into t from public.obra_tareas
  where id = _id and company_id = empresa
    and (director or asignado_a = auth.uid() or public.has_obra_permission(obra_id, 'tareas.ver'))
  for update;

  if not found or t.updated_at <> _version then
    raise exception 'La tarea cambió o ya no está disponible';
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

  insert into public.tarea_historial (company_id, tarea_id, actor_id, accion, nota, foto, tiene_foto)
  values (
    empresa,
    _id,
    auth.uid(),
    'Estatus: ' || _estatus,
    nullif(btrim(coalesce(_nota, '')), ''),
    _foto,
    nullif(btrim(coalesce(_foto, '')), '') is not null
  );

  if _estatus = 'completada' and t.es_recurrente and t.recurrencia_dia is not null and t.recurrencia_hora is not null then
    ahora_local := now() at time zone 'America/Mexico_City';
    dias_hasta := (t.recurrencia_dia - extract(dow from ahora_local)::integer + 7) % 7;
    if dias_hasta = 0 and ahora_local::time >= t.recurrencia_hora then
      dias_hasta := 7;
    end if;
    proxima_fecha := (((ahora_local::date + dias_hasta) + t.recurrencia_hora) at time zone 'America/Mexico_City');

    insert into public.obra_tareas (
      company_id, obra_id, creado_por, asignado_a, titulo, descripcion, fecha_limite, prioridad,
      requiere_evidencia, es_recurrente, recurrencia_dia, recurrencia_hora
    ) values (
      t.company_id, t.obra_id, t.creado_por, t.asignado_a, t.titulo, t.descripcion, proxima_fecha, t.prioridad,
      t.requiere_evidencia, t.es_recurrente, t.recurrencia_dia, t.recurrencia_hora
    );
  end if;
end;
$$;
