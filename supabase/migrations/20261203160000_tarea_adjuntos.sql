-- Adjuntos de tareas: metadatos en public.obra_tarea_adjuntos, bytes en Storage.
-- La ruta en el bucket es <company_id>/<tarea_id>/<uuid>.<ext>.

CREATE TABLE public.obra_tarea_adjuntos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  tarea_id uuid NOT NULL REFERENCES public.obra_tareas(id) ON DELETE CASCADE,
  nombre text NOT NULL CHECK (char_length(nombre) BETWEEN 1 AND 255),
  path text NOT NULL UNIQUE,
  tamano bigint NOT NULL CHECK (tamano BETWEEN 1 AND 26214400),
  creado_por uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX obra_tarea_adjuntos_tarea_idx ON public.obra_tarea_adjuntos (tarea_id, created_at);

GRANT SELECT, INSERT, DELETE ON public.obra_tarea_adjuntos TO authenticated;
GRANT ALL ON public.obra_tarea_adjuntos TO service_role;

ALTER TABLE public.obra_tarea_adjuntos ENABLE ROW LEVEL SECURITY;

-- Los adjuntos heredan la visibilidad de la tarea (obra, permiso tareas.ver y responsable).
CREATE POLICY "adjuntos_tarea_visibles" ON public.obra_tarea_adjuntos
  FOR SELECT TO authenticated
  USING (
    company_id = public.current_company_id()
    AND EXISTS (SELECT 1 FROM public.obra_tareas t WHERE t.id = tarea_id)
  );

CREATE POLICY "adjuntos_tarea_subir" ON public.obra_tarea_adjuntos
  FOR INSERT TO authenticated
  WITH CHECK (
    company_id = public.current_company_id()
    AND creado_por = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.obra_tareas t
      WHERE t.id = tarea_id AND t.company_id = company_id
    )
  );

-- Solo quien subió el archivo o Dirección puede eliminarlo.
CREATE POLICY "adjuntos_tarea_eliminar" ON public.obra_tarea_adjuntos
  FOR DELETE TO authenticated
  USING (
    company_id = public.current_company_id()
    AND EXISTS (SELECT 1 FROM public.obra_tareas t WHERE t.id = tarea_id)
    AND (creado_por = (SELECT auth.uid()) OR public.is_director_of(company_id))
  );

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('tareas-adjuntos', 'tareas-adjuntos', false, 26214400)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit;

-- Layout: <company_id>/<tarea_id>/<uuid>.<ext> con extensiones permitidas.
CREATE POLICY "tareas_adjuntos_select"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'tareas-adjuntos'
    AND (storage.foldername(name))[1] = public.current_company_id()::text
    AND EXISTS (
      SELECT 1 FROM public.obra_tareas t
      WHERE t.id::text = (storage.foldername(name))[2]
        AND t.company_id = public.current_company_id()
    )
  );

CREATE POLICY "tareas_adjuntos_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'tareas-adjuntos'
    AND (storage.foldername(name))[1] = public.current_company_id()::text
    AND storage.filename(name) ~
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(xls|xlsx|xlsm|xlsb|doc|docx|ppt|pptx|pdf|xml|png|jpg|jpeg|webp|gif|bmp|svg)$'
    AND EXISTS (
      SELECT 1 FROM public.obra_tareas t
      WHERE t.id::text = (storage.foldername(name))[2]
        AND t.company_id = public.current_company_id()
    )
  );

CREATE POLICY "tareas_adjuntos_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'tareas-adjuntos'
    AND (storage.foldername(name))[1] = public.current_company_id()::text
    AND EXISTS (
      SELECT 1 FROM public.obra_tareas t
      WHERE t.id::text = (storage.foldername(name))[2]
        AND t.company_id = public.current_company_id()
    )
  );
