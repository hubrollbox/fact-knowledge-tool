-- Keep activation requests readable by workspace members, but writable only through RPCs.
BEGIN;

REVOKE ALL ON TABLE public.workspace_module_activation_requests
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.workspace_module_activation_requests TO authenticated;

COMMIT;
