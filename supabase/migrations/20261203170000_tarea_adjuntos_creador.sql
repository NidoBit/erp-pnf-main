-- Quien crea una tarea puede adjuntarle archivos aunque ya la haya asignado a otra
-- persona: tareas_por_responsable deja de mostrársela en cuanto se reasigna.
CREATE FUNCTION public.tarea_adjunto_empresa(_tarea text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT t.company_id
  FROM public.obra_tareas t
  WHERE t.id::text = _tarea
    AND t.company_id = public.current_company_id()
    AND public.has_obra_permission(t.obra_id, 'tareas.ver')
    AND (
      t.asignado_a = (SELECT auth.uid())
      OR t.creado_por = (SELECT auth.uid())
      OR public.is_director_of(t.company_id)
    );
$$;

REVOKE ALL ON FUNCTION public.tarea_adjunto_empresa(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.tarea_adjunto_empresa(text) TO authenticated;

DROP POLICY "adjuntos_tarea_subir" ON public.obra_tarea_adjuntos;
CREATE POLICY "adjuntos_tarea_subir" ON public.obra_tarea_adjuntos
  FOR INSERT TO authenticated
  WITH CHECK (
    company_id = public.current_company_id()
    AND creado_por = (SELECT auth.uid())
    AND public.tarea_adjunto_empresa(tarea_id::text) = company_id
  );

DROP POLICY "tareas_adjuntos_insert" ON storage.objects;
CREATE POLICY "tareas_adjuntos_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'tareas-adjuntos'
    AND (storage.foldername(name))[1] = public.current_company_id()::text
    AND storage.filename(name) ~
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(xls|xlsx|xlsm|xlsb|doc|docx|ppt|pptx|pdf|xml|png|jpg|jpeg|webp|gif|bmp|svg)$'
    AND public.tarea_adjunto_empresa((storage.foldername(name))[2]) =
      public.current_company_id()
  );
