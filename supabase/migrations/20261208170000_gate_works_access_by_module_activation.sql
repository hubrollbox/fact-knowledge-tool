-- Restrict only Works project and visit reads to workspaces with an active Works module.
-- Other Works operations retain their existing membership/role semantics.
BEGIN;

CREATE OR REPLACE FUNCTION private.works_module_can_read(_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.workspace_can_read(_workspace_id)
    AND private.workspace_module_is_active(_workspace_id, 'obras');
$function$;

REVOKE ALL ON FUNCTION private.works_module_can_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.works_module_can_read(uuid) TO authenticated;

DROP POLICY IF EXISTS obras_select ON public.obras;
CREATE POLICY obras_select
ON public.obras
FOR SELECT
TO authenticated
USING (private.works_module_can_read(workspace_id));

DROP POLICY IF EXISTS obras_visitas_select ON public.obras_visitas;
CREATE POLICY obras_visitas_select
ON public.obras_visitas
FOR SELECT
TO authenticated
USING (private.works_module_can_read(workspace_id));

COMMIT;
