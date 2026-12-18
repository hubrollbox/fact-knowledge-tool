-- Retire obsolete application RPCs for promoting/removing the singleton Global Admin.
-- Historical audit rows remain intact. Recovery is a DBA-only break-glass procedure.
-- Drop public wrappers first; RESTRICT is intentional so unknown dependencies fail the migration.
BEGIN;

DROP FUNCTION IF EXISTS public.fkt_global_admin_add(text, text);
DROP FUNCTION IF EXISTS public.fkt_global_admin_remove(text, text);
DROP FUNCTION IF EXISTS private.fkt_global_admin_add(text, text);
DROP FUNCTION IF EXISTS private.fkt_global_admin_remove(text, text);

COMMIT;
