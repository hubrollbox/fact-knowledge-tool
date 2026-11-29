-- Personal alerts must not be readable or mutable by other workspace members.
DROP POLICY IF EXISTS "Members can view alertas in their workspace" ON public.alertas;
CREATE POLICY alertas_select_recipient
ON public.alertas FOR SELECT TO authenticated
USING (
  (user_id IS NULL OR user_id = auth.uid())
  AND (
    EXISTS (SELECT 1 FROM public.workspaces w
      WHERE w.id = alertas.workspace_id AND w.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = alertas.workspace_id AND wm.user_id = auth.uid())
  )
);

DROP POLICY IF EXISTS alertas_update ON public.alertas;
CREATE POLICY alertas_update
ON public.alertas FOR UPDATE TO authenticated
USING (
  (user_id IS NULL OR user_id = auth.uid())
  AND (
    EXISTS (SELECT 1 FROM public.workspaces w
      WHERE w.id = alertas.workspace_id AND w.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = alertas.workspace_id AND wm.user_id = auth.uid())
  )
)
WITH CHECK (
  (user_id IS NULL OR user_id = auth.uid())
  AND (
    EXISTS (SELECT 1 FROM public.workspaces w
      WHERE w.id = alertas.workspace_id AND w.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = alertas.workspace_id AND wm.user_id = auth.uid())
  )
);

DROP POLICY IF EXISTS alertas_delete ON public.alertas;
CREATE POLICY alertas_delete
ON public.alertas FOR DELETE TO authenticated
USING (
  (user_id IS NULL OR user_id = auth.uid())
  AND (
    EXISTS (SELECT 1 FROM public.workspaces w
      WHERE w.id = alertas.workspace_id AND w.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = alertas.workspace_id
        AND wm.user_id = auth.uid()
        AND wm.role = ANY (ARRAY['editor','admin']::text[]))
  )
);
