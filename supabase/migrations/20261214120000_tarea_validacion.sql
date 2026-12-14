-- Reglas de flujo de tareas:
-- 1. Una tarea principal no puede completarse, enviarse a validación ni
--    cerrarse mientras tenga subtareas sin terminar. Una subtarea cuenta como
--    terminada si está completada, cerrada o cancelada.
-- 2. Una tarea que exige documentos (requiere_evidencia) ya no se marca como
--    completada: su responsable la «Envía» y queda «en_validacion». El envío
--    revisa los documentos exigidos y avisa a quien creó la tarea.
-- 3. Quien creó la tarea (o Dirección) la valida: si la aprueba pasa a
--    «cerrada»; si la rechaza vuelve a «en_progreso». En ambos casos se avisa
--    al responsable.
-- Las tareas sin documentos conservan su cierre directo como «completada».

do $$
declare
  restriccion record;
begin
  for restriccion in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.obra_tareas'::regclass
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%estatus%'
  loop
    execute format('alter table public.obra_tareas drop constraint %I', restriccion.conname);
  end loop;
end;
$$;

alter table public.obra_tareas
  add constraint obra_tareas_estatus_check
  check (estatus in ('pendiente', 'en_progreso', 'en_validacion', 'completada', 'cerrada', 'cancelada'));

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
  responsable boolean;
  validador boolean;
  accion text;
  tiene_adjunto boolean;
  proxima_fecha timestamptz;
  actor text;
  faltantes text;
  abiertas integer;
  nota_limpia text := nullif(btrim(coalesce(_nota, '')), '');
  enlace text;
  etiqueta text;
begin
  select * into t from public.obra_tareas
  where id = _id and company_id = empresa
    and (director
      or ((asignado_a = auth.uid() or creado_por = auth.uid()) and public.is_member_of_obra(obra_id)))
    and public.has_obra_permission(obra_id, 'tareas.ver')
  for update;

  if not found then
    raise exception 'Tarea no disponible';
  end if;

  responsable := director or t.asignado_a = auth.uid();
  -- Valida quien creó la tarea; Dirección también puede hacerlo.
  validador := director or t.creado_por = auth.uid();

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

  if _estatus = 'pendiente' and t.estatus in ('completada', 'cancelada', 'cerrada') then
    accion := 'Reabierta';
    if t.estatus = 'cerrada' and not validador then
      raise exception 'Solo quien creó la tarea o Dirección pueden reabrir una tarea cerrada';
    end if;
    if t.estatus <> 'cerrada' and not responsable then
      raise exception 'Tarea no disponible';
    end if;
  elsif _estatus = 'en_progreso' and t.estatus = 'pendiente' then
    accion := 'Iniciada';
    if not responsable then raise exception 'Tarea no disponible'; end if;
  elsif _estatus = 'en_progreso' and t.estatus = 'en_validacion' then
    accion := 'Rechazada';
    if not validador then
      raise exception 'Solo quien creó la tarea o Dirección pueden rechazarla';
    end if;
  elsif _estatus = 'completada' and t.estatus in ('pendiente', 'en_progreso') then
    accion := 'Completada';
    if not responsable then raise exception 'Tarea no disponible'; end if;
    if t.requiere_evidencia then
      raise exception 'Esta tarea exige documentos: adjúntalos y usa «Enviar» para mandarla a validación';
    end if;
  elsif _estatus = 'en_validacion' and t.estatus in ('pendiente', 'en_progreso') then
    accion := 'Enviada a validación';
    if not responsable then raise exception 'Tarea no disponible'; end if;
    if not t.requiere_evidencia then
      raise exception 'Solo las tareas que exigen documentos se envían a validación';
    end if;
  elsif _estatus = 'cerrada' and t.estatus = 'en_validacion' then
    accion := 'Aprobada y cerrada';
    if not validador then
      raise exception 'Solo quien creó la tarea o Dirección pueden aprobarla';
    end if;
  elsif _estatus = 'cancelada' and t.estatus in ('pendiente', 'en_progreso', 'en_validacion') then
    accion := 'Cancelada';
  else
    raise exception 'Cambio de estatus no disponible';
  end if;

  if (_foto is not null and _estatus not in ('completada', 'en_validacion')) or
     (_nota is not null and _estatus = 'pendiente') or
     (_nota is not null and _estatus = 'en_progreso' and t.estatus <> 'en_validacion') then
    raise exception 'La nota o la foto no corresponden a este cambio de estatus';
  end if;

  -- Regla 1: la tarea principal espera a que terminen sus subtareas.
  if _estatus in ('completada', 'en_validacion', 'cerrada') then
    select count(*) into abiertas from public.obra_tareas
    where padre_id = t.id and estatus not in ('completada', 'cerrada', 'cancelada');
    if abiertas > 0 then
      raise exception 'No se puede terminar la tarea: % % sin terminar',
        abiertas, case when abiertas = 1 then 'subtarea sigue' else 'subtareas siguen' end;
    end if;
  end if;

  -- Regla 2: los documentos exigidos se revisan al enviar a validación.
  if _estatus = 'en_validacion' then
    if coalesce(cardinality(t.evidencia_tipos), 0) = 0 then
      -- Sin tipos elegidos basta cualquier archivo o la foto de cierre.
      if nullif(btrim(coalesce(_foto, '')), '') is null then
        select exists(select 1 from public.obra_tarea_adjuntos where tarea_id = _id) into tiene_adjunto;
        if not tiene_adjunto then
          raise exception 'Adjunta al menos un documento antes de enviar la tarea';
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
        raise exception 'Para enviar la tarea falta adjuntar: %', faltantes;
      end if;
    end if;
  end if;

  update public.obra_tareas set
    estatus = _estatus,
    completada_at = case when _estatus in ('completada', 'cerrada') then now() else null end
  where id = _id;

  select nombre_completo into actor from public.profiles where id = auth.uid();
  insert into public.tarea_historial (tarea_id, accion, actor_id, actor_nombre, nota, foto)
  values (_id, accion, auth.uid(), coalesce(actor, 'Usuario'), nota_limpia, _foto);

  -- Avisos del flujo de validación. Nunca se avisa a quien hizo el cambio.
  enlace := '/app/obras/' || t.obra_id || '/tareas?tarea=' || t.id;
  etiqueta := case when t.padre_id is not null then 'subtarea' else 'tarea' end;
  if _estatus = 'en_validacion' and t.creado_por is distinct from auth.uid() then
    insert into public.notificaciones (user_id, company_id, obra_id, tipo, titulo, mensaje, link)
    values (t.creado_por, t.company_id, t.obra_id, 'tarea_validacion',
      'Tarea por validar',
      format('%s envió la %s «%s» para tu validación.', coalesce(actor, 'El responsable'), etiqueta, t.titulo),
      enlace);
  elsif accion in ('Aprobada y cerrada', 'Rechazada') and t.asignado_a is distinct from auth.uid() then
    insert into public.notificaciones (user_id, company_id, obra_id, tipo, titulo, mensaje, link)
    values (t.asignado_a, t.company_id, t.obra_id,
      case when accion = 'Rechazada' then 'tarea_rechazada' else 'tarea_cerrada' end,
      case when accion = 'Rechazada' then 'Tarea rechazada' else 'Tarea cerrada' end,
      case
        when accion = 'Rechazada' then
          format('%s rechazó la %s «%s» y volvió a En progreso.', coalesce(actor, 'Quien la creó'), etiqueta, t.titulo)
          || coalesce(' Motivo: ' || left(nota_limpia, 280), '')
        else
          format('%s aprobó la %s «%s» y quedó cerrada.', coalesce(actor, 'Quien la creó'), etiqueta, t.titulo)
      end,
      enlace);
  end if;

  if _estatus in ('completada', 'cerrada') and t.es_recurrente then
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
