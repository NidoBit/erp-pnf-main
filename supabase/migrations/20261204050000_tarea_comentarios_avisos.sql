-- El aviso de un comentario va a la contraparte de la conversación:
-- al responsable cuando comenta quien asignó la tarea y a quien la asignó
-- cuando comenta el responsable. También puede comentar quien creó la tarea,
-- aunque no sea parte de Dirección.

create or replace function public.tarea_comentar(_tarea uuid, _comentario text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  t public.obra_tareas%rowtype;
  actor text;
  nuevo uuid;
  avisado uuid;
begin
  select * into t from public.obra_tareas
    where id = _tarea
      and company_id = public.current_company_id()
      and (asignado_a = auth.uid() or creado_por = auth.uid() or public.is_director_of(company_id))
      and public.has_obra_permission(obra_id, 'tareas.ver');
  if not found then
    raise exception 'Solo la persona asignada, quien creó la tarea o Dirección pueden comentar esta tarea';
  end if;
  if length(btrim(coalesce(_comentario, ''))) not between 1 and 2000 then
    raise exception 'El comentario debe tener entre 1 y 2000 caracteres';
  end if;

  select nombre_completo into actor from public.profiles where id = auth.uid();

  insert into public.obra_tarea_comentarios (company_id, tarea_id, autor_id, autor_nombre, comentario)
    values (t.company_id, t.id, auth.uid(), actor, btrim(_comentario))
    returning id into nuevo;

  -- Si comenta el responsable, se avisa a quien asignó la tarea; en cualquier
  -- otro caso, se avisa al responsable. Nunca se avisa a quien escribió.
  avisado := case when t.asignado_a = auth.uid() then t.creado_por else t.asignado_a end;
  if avisado is not null and avisado <> auth.uid() then
    insert into public.notificaciones (user_id, company_id, obra_id, tipo, titulo, mensaje, link)
      values (avisado, t.company_id, t.obra_id, 'tarea_comentario',
        'Nuevo comentario en tarea',
        format('%s comentó «%s»: %s', actor, t.titulo, left(btrim(_comentario), 140)),
        '/app/obras/' || t.obra_id || '/tareas');
  end if;

  return nuevo;
end;
$$;

revoke all on function public.tarea_comentar(uuid, text) from public, anon;
grant execute on function public.tarea_comentar(uuid, text) to authenticated;
