-- Bind the fixed Demo photo exception to the authenticated uploader as well as the Owner's workspace.
BEGIN;

DROP POLICY IF EXISTS obras_fotos_demo_seed_insert ON storage.objects;
CREATE POLICY obras_fotos_demo_seed_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'obras-fotos'
    AND owner_id = (SELECT auth.uid()::text)
    AND name = (
      (SELECT w.id::text || '/f7140000-0000-4000-8000-000000000001.svg'
       FROM public.workspaces w
       WHERE w.user_id = auth.uid() AND w.name = 'FKT Demo Workspace'
       LIMIT 1)
    )
    AND EXISTS (
      SELECT 1 FROM public.workspace_modules wm
      WHERE wm.workspace_id = split_part(name, '/', 1)::uuid
        AND wm.module_slug = 'obras' AND wm.is_active IS TRUE
    )
  );

COMMIT;
