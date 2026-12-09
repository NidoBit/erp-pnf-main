-- Distingue en el aviso si lo asignado es una tarea principal o una subtarea.
-- El enlace sigue abriendo el detalle concreto (?tarea=<id>).

create or replace function public.tarea_registrar_edicion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  responsable text;
  accion text;
  actor text;
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' or new.asignado_a is distinct from old.asignado_a then
    select r.nombre into responsable from public.tarea_responsables(new.obra_id) r where r.id = new.asignado_a;
    if not found then raise exception 'La persona asignada debe tener acceso a Tareas en esta obra'; end if;
    accion := case when tg_op = 'INSERT' then 'Creada' else 'Reasignada' end;
    if new.asignado_a <> auth.uid() then
      insert into public.notificaciones(user_id, company_id, obra_id, tipo, titulo, mensaje, link)
      values (
        new.asignado_a,
        new.company_id,
        new.obra_id,
        'tarea_asignada',
        case when new.padre_id is not null then 'Nueva subtarea' else 'Nueva tarea' end,
        case
          when new.padre_id is not null then format('Se te asignó la subtarea «%s».', new.titulo)
          else format('Se te asignó la tarea «%s».', new.titulo)
        end,
        '/app/obras/' || new.obra_id || '/tareas?tarea=' || new.id
      );
    end if;
  else
    accion := 'Editada';
  end if;
  select nombre_completo into actor from public.profiles where id = auth.uid();
  insert into public.tarea_historial(tarea_id, accion, actor_id, actor_nombre, nota)
  values (new.id, accion, auth.uid(), actor, case when responsable is not null then 'Responsable: ' || responsable end);
  return new;
end;
$$;

revoke all on function public.tarea_registrar_edicion() from public, anon, authenticated;
