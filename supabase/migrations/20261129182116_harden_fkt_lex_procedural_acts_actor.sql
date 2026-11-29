-- FKT Lex: enforce the authenticated actor on procedural acts and maintain updated_at.
DROP POLICY juridico_actos_processuais_insert ON public.juridico_actos_processuais;
CREATE POLICY juridico_actos_processuais_insert
  ON public.juridico_actos_processuais FOR INSERT TO authenticated
  WITH CHECK (
    public.workspace_can_write(workspace_id, (SELECT auth.uid()))
    AND created_by = (SELECT auth.uid())
  );

DROP POLICY juridico_actos_processuais_update ON public.juridico_actos_processuais;
CREATE POLICY juridico_actos_processuais_update
  ON public.juridico_actos_processuais FOR UPDATE TO authenticated
  USING (public.workspace_can_write(workspace_id, (SELECT auth.uid())))
  WITH CHECK (
    public.workspace_can_write(workspace_id, (SELECT auth.uid()))
    AND created_by = (SELECT auth.uid())
  );

CREATE TRIGGER update_juridico_actos_processuais_updated_at
  BEFORE UPDATE ON public.juridico_actos_processuais
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();