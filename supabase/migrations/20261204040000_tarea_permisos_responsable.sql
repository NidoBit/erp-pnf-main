-- El responsable asignado puede comentar, mover el estatus y administrar sus
-- adjuntos, pero no editar, reasignar ni eliminar la tarea. Solo Dirección o
-- quien creó la tarea pueden administrarla.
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

-- Solo Dirección o quien creó la tarea principal pueden agregarla como padre
-- de una subtarea. Las subtareas tampoco pueden tener hijas.
create or replace function public.tarea_validar_padre() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  padre public.obra_tareas%rowtype;
  hijas integer;
begin
  if new.padre_id is null then return new; end if;
  if new.padre_id = new.id then
    raise exception 'Una tarea no puede ser subtarea de sí misma';
  end if;

  select * into padre from public.obra_tareas where id = new.padre_id;
  if not found then
    raise exception 'La tarea principal no existe';
  end if;
  if padre.padre_id is not null then
    raise exception 'Una subtarea no puede tener subtareas';
  end if;
  if padre.company_id <> new.company_id or padre.obra_id <> new.obra_id then
    raise exception 'La subtarea debe pertenecer a la misma obra';
  end if;
  if auth.uid() is not null
    and not (public.is_director_of(new.company_id) or padre.creado_por = auth.uid()) then
    raise exception 'Solo Dirección o quien creó la tarea principal pueden agregar subtareas';
  end if;

  if tg_op = 'UPDATE' then
    select count(*) into hijas from public.obra_tareas where padre_id = new.id;
    if hijas > 0 then
      raise exception 'Una tarea con subtareas no puede convertirse en subtarea';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.tarea_validar_padre() from public, anon, authenticated;

-- Defensa en profundidad: un UPDATE directo tampoco debe permitir que el
-- responsable cambie la tarea. La app sigue usando tarea_guardar.
drop policy if exists "Actualizar tareas" on public.obra_tareas;
create policy "Actualizar tareas" on public.obra_tareas for update to authenticated
  using (
    company_id = public.current_company_id()
    and (public.is_director_of(company_id) or creado_por = (select auth.uid()))
  )
  with check (company_id = public.current_company_id());
