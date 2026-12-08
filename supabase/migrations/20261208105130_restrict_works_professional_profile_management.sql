-- Restrict management of Works professional profiles to workspace owners and global admins.
-- Editors may retain normal Works write access, but cannot grant, change or remove
-- privileged professional profiles.

CREATE OR REPLACE FUNCTION private.obras_can_manage_professional_profiles(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT auth.uid() IS NOT NULL
    AND (
      private.workspace_is_owner(_ws)
      OR private.is_fkt_global_admin()
    );
$function$;

REVOKE ALL ON FUNCTION private.obras_can_manage_professional_profiles(uuid)
  FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS obras_perfis_profissionais_insert
  ON public.obras_perfis_profissionais;
CREATE POLICY obras_perfis_profissionais_insert
  ON public.obras_perfis_profissionais
  FOR INSERT TO authenticated
  WITH CHECK (
    private.obras_can_manage_professional_profiles(workspace_id)
    AND assigned_by = (SELECT auth.uid())
    AND user_id <> (SELECT auth.uid())
  );

DROP POLICY IF EXISTS obras_perfis_profissionais_update
  ON public.obras_perfis_profissionais;
CREATE POLICY obras_perfis_profissionais_update
  ON public.obras_perfis_profissionais
  FOR UPDATE TO authenticated
  USING (private.obras_can_manage_professional_profiles(workspace_id))
  WITH CHECK (
    private.obras_can_manage_professional_profiles(workspace_id)
    AND assigned_by = (SELECT auth.uid())
    AND user_id <> (SELECT auth.uid())
  );

DROP POLICY IF EXISTS obras_perfis_profissionais_delete
  ON public.obras_perfis_profissionais;
CREATE POLICY obras_perfis_profissionais_delete
  ON public.obras_perfis_profissionais
  FOR DELETE TO authenticated
  USING (private.obras_can_manage_professional_profiles(workspace_id));
