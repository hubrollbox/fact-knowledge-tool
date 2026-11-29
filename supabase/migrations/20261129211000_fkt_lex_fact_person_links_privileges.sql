-- Restrict fact/participant links to the intended read, insert and unlink operations.
REVOKE ALL ON public.juridico_factos_partes FROM anon;
REVOKE UPDATE, TRUNCATE ON public.juridico_factos_partes FROM authenticated;
GRANT SELECT, INSERT, DELETE ON public.juridico_factos_partes TO authenticated;