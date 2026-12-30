ALTER TABLE public.productos
  ADD COLUMN IF NOT EXISTS lista_nombre text,
  ADD COLUMN IF NOT EXISTS lista_tipo text,
  ADD COLUMN IF NOT EXISTS lista_subtipo text,
  ADD COLUMN IF NOT EXISTS lista_visible boolean NOT NULL DEFAULT true;