-- Tareas recurrentes:
-- 1. «proxima_ejecucion» es la próxima vez que toca ejecutar una tarea
--    recurrente abierta (hora de México). Es un campo calculado que PostgREST
--    expone con select("*, proxima_ejecucion"); la lista lo muestra en la
--    columna de fecha límite.
-- 2. Un job de pg_cron revisa cada minuto y avisa al responsable 10 minutos
--    antes de cada ejecución. tarea_avisos_recurrencia evita avisar dos veces
--    la misma ejecución sin tocar la tarea (su updated_at es su versión).

create or replace function public.proxima_ejecucion(public.obra_tareas) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select case
    when $1.es_recurrente and $1.estatus in ('pendiente', 'en_progreso') then
      public.tarea_proxima_fecha(coalesce($1.recurrencia_frecuencia, 'semanal'), $1.recurrencia_dia, $1.recurrencia_hora)
  end;
$$;

revoke all on function public.proxima_ejecucion(public.obra_tareas) from public, anon;
grant execute on function public.proxima_ejecucion(public.obra_tareas) to authenticated;

create table if not exists public.tarea_avisos_recurrencia (
  tarea_id uuid not null references public.obra_tareas(id) on delete cascade,
  ejecucion timestamptz not null,
  avisado_at timestamptz not null default now(),
  primary key (tarea_id, ejecucion)
);
alter table public.tarea_avisos_recurrencia enable row level security;
revoke all on public.tarea_avisos_recurrencia from public, anon, authenticated;

create or replace function public.tarea_avisar_recurrentes() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  avisos integer;
begin
  with proximas as (
    select t.*, public.proxima_ejecucion(t) as ejecucion
    from public.obra_tareas t
    where t.es_recurrente and t.estatus in ('pendiente', 'en_progreso')
  ),
  nuevas as (
    insert into public.tarea_avisos_recurrencia (tarea_id, ejecucion)
    select id, ejecucion from proximas
    where ejecucion > now() and ejecucion <= now() + interval '10 minutes'
    on conflict do nothing
    returning tarea_id, ejecucion
  )
  insert into public.notificaciones (user_id, company_id, obra_id, tipo, titulo, mensaje, link)
  select p.asignado_a, p.company_id, p.obra_id, 'tarea_recurrente_proxima',
    'Tarea recurrente en 10 minutos',
    format('La tarea «%s» se ejecuta a las %s.', p.titulo,
      to_char(n.ejecucion at time zone 'America/Mexico_City', 'HH24:MI')),
    '/app/obras/' || p.obra_id || '/tareas?tarea=' || p.id
  from nuevas n join proximas p on p.id = n.tarea_id;
  get diagnostics avisos = row_count;
  return avisos;
end;
$$;

revoke all on function public.tarea_avisar_recurrentes() from public, anon, authenticated;

create extension if not exists pg_cron;

select cron.unschedule('tareas-avisar-recurrentes')
where exists (select 1 from cron.job where jobname = 'tareas-avisar-recurrentes');

select cron.schedule(
  'tareas-avisar-recurrentes',
  '* * * * *',
  $$ select public.tarea_avisar_recurrentes(); $$
);
