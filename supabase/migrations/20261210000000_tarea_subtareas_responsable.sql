-- El responsable asignado a una tarea principal también puede dividirla en
-- subtareas y asignarlas a otras personas de la obra. Además de él, solo
-- Dirección o quien creó la tarea principal pueden agregar subtareas.
-- Quien crea la subtarea queda como su creador, así que puede editarla o
-- eliminarla; la tarea principal sigue sin poder editarse por el responsable.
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
    and not (
      public.is_director_of(new.company_id)
      or padre.creado_por = auth.uid()
      or padre.asignado_a = auth.uid()
    ) then
    raise exception 'Solo Dirección, quien creó la tarea principal o su responsable pueden agregar subtareas';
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
