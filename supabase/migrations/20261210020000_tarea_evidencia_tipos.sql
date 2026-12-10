-- Quien crea una tarea que requiere evidencia puede elegir qué tipos de archivo
-- debe subir el responsable (Excel, Word, PowerPoint, PDF, XML o imagen). Para
-- completarla tiene que haber al menos un adjunto de cada tipo elegido. Sin
-- tipos elegidos se conserva la regla anterior: basta cualquier archivo.
-- Las extensiones de cada tipo coinciden con extensionesArchivoTarea y
-- tiposEvidenciaTarea en src/lib/tareas.ts.
alter table public.obra_tareas
  add column if not exists evidencia_tipos text[] not null default '{}'
    check (evidencia_tipos <@ array['excel','word','powerpoint','pdf','xml','imagen']);

create or replace function public.tarea_extensiones_evidencia(_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case _tipo
    when 'excel' then array['.xls','.xlsx','.xlsm','.xlsb']
    when 'word' then array['.doc','.docx']
    when 'powerpoint' then array['.ppt','.pptx']
    when 'pdf' then array['.pdf']
    when 'xml' then array['.xml']
    when 'imagen' then array['.png','.jpg','.jpeg','.webp','.gif','.bmp','.svg']
    else '{}'::text[]
  end;
$$;

create or replace function public.tarea_etiqueta_evidencia(_tipo text) returns text
language sql immutable set search_path = '' as $$
  select case _tipo
    when 'excel' then 'Excel'
    when 'word' then 'Word'
    when 'powerpoint' then 'PowerPoint'
    when 'pdf' then 'PDF'
    when 'xml' then 'XML'
    when 'imagen' then 'Imagen'
    else _tipo
  end;
$$;

revoke all on function public.tarea_extensiones_evidencia(text) from public, anon, authenticated;
revoke all on function public.tarea_etiqueta_evidencia(text) from public, anon, authenticated;

drop function if exists public.tarea_guardar(
  uuid,text,uuid,text,timestamptz,uuid,timestamptz,text,boolean,boolean,smallint,time,uuid,text);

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
  _recurrencia_frecuencia text default 'semanal',
  _evidencia_tipos text[] default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  empresa uuid := public.current_company_id();
  director boolean := public.is_director_of(empresa);
  recurrente boolean := coalesce(_es_recurrente, false);
  frecuencia text := case when coalesce(_es_recurrente, false) then coalesce(_recurrencia_frecuencia, 'semanal') end;
  dia smallint := case when coalesce(_es_recurrente, false) and _recurrencia_frecuencia is distinct from 'diaria'
    then _recurrencia_dia end;
  tipos text[] := case when coalesce(_requiere_evidencia, false)
    then array(select distinct v from unnest(coalesce(_evidencia_tipos, '{}'::text[])) as v order by v) else '{}'::text[] end;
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
  if not tipos <@ array['excel','word','powerpoint','pdf','xml','imagen'] then
    raise exception 'Tipo de archivo de evidencia no válido';
  end if;
  if _padre is not null and recurrente then
    raise exception 'Una subtarea no puede ser recurrente';
  end if;

  if _id is null then
    insert into public.obra_tareas (
      company_id, obra_id, creado_por, asignado_a, titulo, descripcion, fecha_limite, prioridad,
      requiere_evidencia, evidencia_tipos, es_recurrente, recurrencia_frecuencia, recurrencia_dia, recurrencia_hora, padre_id
    )
    values (
      empresa, _obra, auth.uid(), _asignado, btrim(_titulo), _descripcion, _fecha, _prioridad::public.tarea_prioridad,
      coalesce(_requiere_evidencia, false),
      tipos,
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
      evidencia_tipos = tipos,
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
  uuid,text,uuid,text,timestamptz,uuid,timestamptz,text,boolean,boolean,smallint,time,uuid,text,text[]) from public, anon;
grant execute on function public.tarea_guardar(
  uuid,text,uuid,text,timestamptz,uuid,timestamptz,text,boolean,boolean,smallint,time,uuid,text,text[]) to authenticated;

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
  faltantes text;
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

  if _estatus = 'completada' and t.requiere_evidencia then
    if coalesce(cardinality(t.evidencia_tipos), 0) = 0 then
      -- Sin tipos elegidos basta cualquier archivo o la foto de cierre.
      if nullif(btrim(coalesce(_foto, '')), '') is null then
        select exists(select 1 from public.obra_tarea_adjuntos where tarea_id = _id) into tiene_adjunto;
        if not tiene_adjunto then
          raise exception 'Esta tarea requiere un archivo de evidencia para completarse';
        end if;
      end if;
    else
      -- Debe haber al menos un adjunto de cada tipo pedido. La foto de cierre
      -- cuenta como imagen.
      select string_agg(public.tarea_etiqueta_evidencia(tipo), ', ' order by tipo) into faltantes
      from unnest(t.evidencia_tipos) as tipo
      where not (
        (tipo = 'imagen' and nullif(btrim(coalesce(_foto, '')), '') is not null)
        or exists (
          select 1 from public.obra_tarea_adjuntos a
          where a.tarea_id = _id
            and lower(substring(a.nombre from '\.[^.]*$')) = any (public.tarea_extensiones_evidencia(tipo))
        )
      );
      if faltantes is not null then
        raise exception 'Para completar la tarea falta adjuntar: %', faltantes;
      end if;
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
        requiere_evidencia, evidencia_tipos, es_recurrente, recurrencia_frecuencia, recurrencia_dia, recurrencia_hora
      ) values (
        t.company_id, t.obra_id, t.creado_por, t.asignado_a, t.titulo, t.descripcion, proxima_fecha, t.prioridad,
        t.requiere_evidencia, t.evidencia_tipos, t.es_recurrente, coalesce(t.recurrencia_frecuencia, 'semanal'),
        t.recurrencia_dia, t.recurrencia_hora
      );
    end if;
  end if;
end;
$$;

revoke all on function public.tarea_cambiar_estatus(uuid,text,timestamptz,text,text) from public, anon;
grant execute on function public.tarea_cambiar_estatus(uuid,text,timestamptz,text,text) to authenticated;
