-- Return only display-safe technician choices to workspace members.
BEGIN;

CREATE OR REPLACE FUNCTION public.perito_inspection_technician_options(_workspace_id uuid)
RETURNS TABLE (
  user_id uuid,
  display_name text,
  workspace_role text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.workspace_can_read(_workspace_id) THEN
    RAISE EXCEPTION 'Acesso reservado a membros do workspace'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT eligible.user_id,
         COALESCE(NULLIF(pg_catalog.btrim(up.display_name), ''), eligible.fallback_name),
         eligible.workspace_role
  FROM (
    SELECT w.user_id, 'owner'::text AS workspace_role, 'Proprietário (nome não definido)'::text AS fallback_name
    FROM public.workspaces w
    WHERE w.id = _workspace_id
    UNION
    SELECT wm.user_id, wm.role::text, CASE wm.role
      WHEN 'editor' THEN 'Editor (nome não definido)'
      ELSE 'Viewer (nome não definido)'
    END
    FROM public.workspace_members wm
    WHERE wm.workspace_id = _workspace_id
      AND wm.role IN ('editor', 'viewer')
      AND wm.user_id <> (SELECT w.user_id FROM public.workspaces w WHERE w.id = _workspace_id)
  ) eligible
  LEFT JOIN public.user_profiles up ON up.user_id = eligible.user_id
  ORDER BY CASE eligible.workspace_role WHEN 'owner' THEN 0 WHEN 'editor' THEN 1 ELSE 2 END,
           COALESCE(NULLIF(pg_catalog.btrim(up.display_name), ''), eligible.fallback_name);
END;
$function$;

REVOKE ALL ON FUNCTION public.perito_inspection_technician_options(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_inspection_technician_options(uuid) TO authenticated;

COMMENT ON FUNCTION public.perito_inspection_technician_options(uuid) IS
  'Lista opções de atribuição de vistorias para membros do workspace, sem expor perfis fora do workspace.';

COMMIT;
