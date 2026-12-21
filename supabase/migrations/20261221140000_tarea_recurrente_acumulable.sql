-- Tareas recurrentes acumulables: cada ocurrencia es su propia tarea y no
-- desaparece si no se termina. Cuando llega la hora de una ocurrencia, se crea
-- la siguiente aunque la anterior siga abierta; las pendientes se acumulan
-- hasta que el responsable las envíe y se cierren.
--
-- recurrencia_serie: id de la primera tarea de la serie (todas sus ocurrencias
--   la comparten).
-- recurrencia_ocurrencia: fecha y hora de la ejecución que representa esa tarea.
-- Antes, la siguiente ocurrencia solo nacía al completar la anterior; eso se
-- quita de tarea_cambiar_estatus para no duplicarla.

alter table public.obra_tareas
  add column if not exists recurrencia_serie uuid,
  add column if not exists recurrencia_ocurrencia timestamptz;

create unique index if not exists obra_tareas_recurrencia_ocurrencia_uidx
  on public.obra_tareas (recurrencia_serie, recurrencia_ocurrencia)
  where recurrencia_serie is not null and recurrencia_ocurrencia is not null;

-- Una tarea recurrente nueva arranca su serie con la próxima ejecución.
create or replace function public.tarea_iniciar_serie() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.es_recurrente and new.padre_id is null then
    new.recurrencia_serie := coalesce(new.recurrencia_serie, new.id);
    new.recurrencia_ocurrencia := coalesce(new.recurrencia_ocurrencia,
      public.tarea_proxima_fecha(coalesce(new.recurrencia_frecuencia, 'semanal'),
        new.recurrencia_dia, new.recurrencia_hora));
  end if;
  return new;
end;
$$;
revoke all on function public.tarea_iniciar_serie() from public, anon, authenticated;

drop trigger if exists tarea_iniciar_serie on public.obra_tareas;
create trigger tarea_iniciar_serie before insert or update of es_recurrente, recurrencia_frecuencia,
  recurrencia_dia, recurrencia_hora on public.obra_tareas
  for each row execute function public.tarea_iniciar_serie();

-- Las recurrentes que ya existían se vuelven el inicio de su serie.
update public.obra_tareas set
  recurrencia_serie = id,
  recurrencia_ocurrencia = public.tarea_proxima_fecha(
    coalesce(recurrencia_frecuencia, 'semanal'), recurrencia_dia, recurrencia_hora)
where es_recurrente and padre_id is null and recurrencia_serie is null
  and estatus in ('pendiente', 'en_progreso', 'en_validacion');

-- La columna de fecha límite muestra la ejecución que representa cada
-- ocurrencia (las acumuladas aparecen vencidas).
create or replace function public.proxima_ejecucion(public.obra_tareas) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select case
    when $1.es_recurrente and $1.estatus in ('pendiente', 'en_progreso') then
      coalesce($1.recurrencia_ocurrencia,
        public.tarea_proxima_fecha(coalesce($1.recurrencia_frecuencia, 'semanal'), $1.recurrencia_dia, $1.recurrencia_hora))
  end;
$$;

-- Cuando llega la hora de la última ocurrencia de una serie, crea la
-- siguiente, sin tocar las anteriores. Una serie se detiene si su última
-- ocurrencia se canceló o dejó de ser recurrente.
create or replace function public.tarea_generar_ocurrencias() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  ultima public.obra_tareas%rowtype;
  siguiente timestamptz;
  creadas integer := 0;
  vueltas integer;
begin
  for ultima in
    select distinct on (recurrencia_serie) *
    from public.obra_tareas
    where recurrencia_serie is not null and recurrencia_ocurrencia is not null
    order by recurrencia_serie, recurrencia_ocurrencia desc
  loop
    continue when not ultima.es_recurrente or ultima.estatus = 'cancelada';
    vueltas := 0;
    -- Si el job estuvo detenido, se ponen al día las ocurrencias perdidas.
    while ultima.recurrencia_ocurrencia <= now() and vueltas < 62 loop
      siguiente := public.tarea_proxima_fecha(coalesce(ultima.recurrencia_frecuencia, 'semanal'),
        ultima.recurrencia_dia, ultima.recurrencia_hora, ultima.recurrencia_ocurrencia);
      exit when siguiente is null;
      insert into public.obra_tareas (
        company_id, obra_id, creado_por, asignado_a, titulo, descripcion, fecha_limite, prioridad,
        requiere_evidencia, evidencia_tipos, es_recurrente, recurrencia_frecuencia, recurrencia_dia,
        recurrencia_hora, recurrencia_serie, recurrencia_ocurrencia
      ) values (
        ultima.company_id, ultima.obra_id, ultima.creado_por, ultima.asignado_a, ultima.titulo,
        ultima.descripcion, siguiente, ultima.prioridad, ultima.requiere_evidencia, ultima.evidencia_tipos,
        true, ultima.recurrencia_frecuencia, ultima.recurrencia_dia, ultima.recurrencia_hora,
        ultima.recurrencia_serie, siguiente
      )
      on conflict do nothing;
      creadas := creadas + 1;
      ultima.recurrencia_ocurrencia := siguiente;
      vueltas := vueltas + 1;
    end loop;
  end loop;
  return creadas;
end;
$$;
revoke all on function public.tarea_generar_ocurrencias() from public, anon, authenticated;

select cron.unschedule('tareas-generar-ocurrencias')
where exists (select 1 from cron.job where jobname = 'tareas-generar-ocurrencias');
select cron.schedule(
  'tareas-generar-ocurrencias',
  '* * * * *',
  $cron$ select public.tarea_generar_ocurrencias(); $cron$
);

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
    -- Solo Dirección reabre una tarea terminada, cerrada o cancelada.
    if not director then
      raise exception 'Solo Dirección puede reabrir una tarea';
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
    raise exception 'Las tareas ya no se completan directamente: usa «Enviar» para mandarla a validación';
  elsif _estatus = 'en_validacion' and t.estatus in ('pendiente', 'en_progreso') then
    accion := 'Enviada a validación';
    if not responsable then raise exception 'Tarea no disponible'; end if;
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
  if _estatus = 'en_validacion' and t.requiere_evidencia then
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

  -- Quien creó la tarea y la envía él mismo no necesita validarse: se cierra.
  if _estatus = 'en_validacion' and t.creado_por = auth.uid() then
    _estatus := 'cerrada';
    accion := 'Enviada y cerrada';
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

  -- Las ocurrencias de una tarea recurrente ya no se crean al terminarla:
  -- las genera tarea_procesar_recurrentes cada minuto (ver arriba).
end;
$$;

revoke all on function public.tarea_cambiar_estatus(uuid,text,timestamptz,text,text) from public, anon;
grant execute on function public.tarea_cambiar_estatus(uuid,text,timestamptz,text,text) to authenticated;
