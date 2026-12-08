-- Prevent workspace writers from granting themselves a privileged Works profile.
-- The assigning actor is stamped by the database, never trusted from the client.

CREATE OR REPLACE FUNCTION private.prevent_self_works_professional_profile_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Trusted server-side maintenance and service-role operations may run without
  -- an end-user JWT. Authenticated client writes remain constrained by RLS.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id = auth.uid() THEN
    RAISE EXCEPTION 'Não pode atribuir um perfil profissional a si próprio'
      USING ERRCODE = '42501';
  END IF;

  NEW.assigned_by := auth.uid();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_self_works_professional_profile_assignment()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS prevent_self_works_professional_profile_assignment
  ON public.obras_perfis_profissionais;
CREATE TRIGGER prevent_self_works_professional_profile_assignment
BEFORE INSERT OR UPDATE OF user_id, assigned_by
ON public.obras_perfis_profissionais
FOR EACH ROW
EXECUTE FUNCTION private.prevent_self_works_professional_profile_assignment();

DROP POLICY IF EXISTS obras_perfis_profissionais_insert
  ON public.obras_perfis_profissionais;
CREATE POLICY obras_perfis_profissionais_insert
  ON public.obras_perfis_profissionais
  FOR INSERT TO authenticated
  WITH CHECK (
    private.obras_can_write(workspace_id)
    AND assigned_by = (SELECT auth.uid())
    AND user_id <> (SELECT auth.uid())
  );

DROP POLICY IF EXISTS obras_perfis_profissionais_update
  ON public.obras_perfis_profissionais;
CREATE POLICY obras_perfis_profissionais_update
  ON public.obras_perfis_profissionais
  FOR UPDATE TO authenticated
  USING (private.obras_can_write(workspace_id))
  WITH CHECK (
    private.obras_can_write(workspace_id)
    AND assigned_by = (SELECT auth.uid())
    AND user_id <> (SELECT auth.uid())
  );
