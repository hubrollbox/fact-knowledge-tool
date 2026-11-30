-- Reconstructed from the live production function definition and ACL.
-- The original migration source is absent from the repository. This restores
-- the verified public wrapper without changing the private authorization helper.
CREATE OR REPLACE FUNCTION public.is_fkt_global_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT private.is_fkt_global_admin();
$$;

REVOKE ALL ON FUNCTION public.is_fkt_global_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_fkt_global_admin() TO authenticated, service_role;
