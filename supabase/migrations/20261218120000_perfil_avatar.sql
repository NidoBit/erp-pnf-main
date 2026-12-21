-- Foto de perfil: la ruta del archivo se guarda en public.profiles.avatar_url y
-- los bytes en el bucket público "avatares" (las rutas incluyen un uuid aleatorio).
-- Layout: <company_id>/<user_id>/<uuid>.<ext>

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url text
  CHECK (avatar_url IS NULL OR char_length(avatar_url) <= 500);

-- Cada usuario sólo puede cambiar su nombre y su foto.
GRANT UPDATE (nombre_completo, avatar_url) ON public.profiles TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatares', 'avatares', true, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "avatares_insert_propio"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatares'
    AND (storage.foldername(name))[1] = public.current_company_id()::text
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
    AND storage.filename(name) ~
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|jpeg|webp)$'
  );

CREATE POLICY "avatares_select_propio"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'avatares'
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
  );

CREATE POLICY "avatares_delete_propio"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatares'
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
  );
