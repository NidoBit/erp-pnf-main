-- Cancelar una tarea queda reservado a Dirección. El responsable asignado y el
-- creador pueden avanzar el estatus, pero no cancelar.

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
  ahora_local timestamp;
  dias_hasta integer;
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

revoke all on function public.tarea_cambiar_estatus(uuid,text,timestamptz,text,text) from public, anon;
grant execute on function public.tarea_cambiar_estatus(uuid,text,timestamptz,text,text) to authenticated;
