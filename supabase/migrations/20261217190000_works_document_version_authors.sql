-- Expor a autoria das revisões apenas a membros autorizados do workspace da obra.
-- Não altera a RLS de user_profiles nem revela identificadores de utilizadores.
BEGIN;

CREATE OR REPLACE FUNCTION public.works_list_document_version_authors(
  _workspace_id uuid,
  _obra_id uuid
)
RETURNS TABLE (
  version_id uuid,
  display_name text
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

  IF NOT EXISTS (
    SELECT 1
    FROM public.obras o
    WHERE o.id = _obra_id
      AND o.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Obra não encontrada neste workspace'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT v.id,
         CASE
           WHEN wm.user_id IS NULL THEN 'Utilizador anterior'::text
           ELSE COALESCE(NULLIF(pg_catalog.btrim(up.display_name), ''), 'Membro sem nome')
         END
  FROM public.obras_documento_versoes v
  JOIN public.obras_documentos d
    ON d.id = v.documento_id
   AND d.workspace_id = _workspace_id
   AND d.obra_id = _obra_id
  LEFT JOIN public.workspace_members wm
    ON wm.workspace_id = _workspace_id
   AND wm.user_id = v.uploaded_by
  LEFT JOIN public.user_profiles up
    ON up.user_id = v.uploaded_by
   AND wm.user_id IS NOT NULL
  ORDER BY v.created_at DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.works_list_document_version_authors(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_list_document_version_authors(uuid, uuid) TO authenticated;

COMMENT ON FUNCTION public.works_list_document_version_authors(uuid, uuid) IS
  'Devolve apenas o nome de apresentação dos autores das versões documentais de uma obra ao membro autorizado do respectivo workspace.';

COMMIT;
