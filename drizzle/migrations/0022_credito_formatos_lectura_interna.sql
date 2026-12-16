DROP POLICY IF EXISTS "credito-formatos lectura" ON storage.objects;
CREATE POLICY "credito-formatos lectura" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'credito-formatos' AND (SELECT public.is_internal_user((SELECT auth.uid()))));