-- Quien creó la tarea también puede verla y seguir su conversación aunque la
-- haya asignado a otra persona. Sin esto, el aviso de un comentario llegaría a
-- una tarea que no aparece en la lista del creador.
drop policy if exists tareas_por_responsable on public.obra_tareas;
create policy tareas_por_responsable on public.obra_tareas as restrictive for all to authenticated
  using (
    asignado_a = (select auth.uid())
    or creado_por = (select auth.uid())
    or public.is_director_of(company_id)
  )
  with check (true);
