ALTER POLICY "Autenticados pueden ver clasificaciones" ON public.precio_clasificaciones
  USING ((SELECT public.is_internal_user(auth.uid())));