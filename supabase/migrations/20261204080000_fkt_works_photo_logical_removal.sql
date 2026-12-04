-- FKT Works: preserve submitted photographic evidence and allow audited logical removal only.
-- This migration does not purge Storage objects or define retention periods.

BEGIN;

ALTER TABLE public.obras_fotos
  ADD COLUMN removed_at timestamptz,
  ADD COLUMN removed_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  ADD COLUMN removal_reason text;

ALTER TABLE public.obras_fotos
  ADD CONSTRAINT obras_fotos_removal_state_check
  CHECK (
    (removed_at IS NULL AND removed_by IS NULL AND removal_reason IS NULL)
    OR
    (removed_at IS NOT NULL AND removed_by IS NOT NULL
      AND removal_reason IS NOT NULL AND length(btrim(removal_reason)) > 0)
  );

-- Physical deletion of a parent must not cascade through submitted evidence.
ALTER TABLE public.obras_fotos
  DROP CONSTRAINT obras_fotos_visita_id_fkey,
  ADD CONSTRAINT obras_fotos_visita_id_fkey
    FOREIGN KEY (visita_id) REFERENCES public.obras_visitas(id) ON DELETE RESTRICT,
  DROP CONSTRAINT obras_fotos_ocorrencia_id_fkey,
  ADD CONSTRAINT obras_fotos_ocorrencia_id_fkey
    FOREIGN KEY (ocorrencia_id) REFERENCES public.obras_ocorrencias(id) ON DELETE RESTRICT,
  DROP CONSTRAINT obras_fotos_workspace_id_fkey,
  ADD CONSTRAINT obras_fotos_workspace_id_fkey
    FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE RESTRICT;

-- Preserve the optional visit association of an occurrence; do not silently null it.
ALTER TABLE public.obras_ocorrencias
  DROP CONSTRAINT obras_ocorrencias_visita_id_fkey,
  ADD CONSTRAINT obras_ocorrencias_visita_id_fkey
    FOREIGN KEY (visita_id) REFERENCES public.obras_visitas(id) ON DELETE RESTRICT;

-- Client roles may read and submit photos, but may not rewrite or physically delete
-- submitted photo metadata. The security-definer RPC below is the sole removal path.
DROP POLICY IF EXISTS obras_fotos_update ON public.obras_fotos;
DROP POLICY IF EXISTS obras_fotos_delete ON public.obras_fotos;
REVOKE UPDATE, DELETE, INSERT ON public.obras_fotos FROM authenticated;
GRANT SELECT ON public.obras_fotos TO authenticated;
GRANT INSERT (
  id, workspace_id, visita_id, ocorrencia_id, storage_path,
  legenda, capturada_em, latitude, longitude
) ON public.obras_fotos TO authenticated;

-- A removed photo remains in the private bucket but is no longer readable through
-- normal authenticated Storage access. Existing signed URLs may live until expiry.
DROP POLICY IF EXISTS obras_fotos_storage_select ON storage.objects;
CREATE POLICY obras_fotos_storage_select
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'obras-fotos'
    AND EXISTS (
      SELECT 1
      FROM public.obras_fotos AS f
      WHERE f.storage_path = storage.objects.name
        AND f.workspace_id = ((storage.foldername(storage.objects.name))[1])::uuid
        AND f.removed_at IS NULL
        AND private.obras_can_read(f.workspace_id)
    )
  );

DROP POLICY IF EXISTS obras_fotos_storage_delete ON storage.objects;
-- No authenticated DELETE policy is intentionally created for obras-fotos.

CREATE OR REPLACE FUNCTION private.obras_remover_foto_privileged(
  p_foto_id uuid,
  p_motivo text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_workspace_id uuid;
  v_removed_at timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'É necessário iniciar sessão';
  END IF;

  IF p_motivo IS NULL OR length(btrim(p_motivo)) = 0 THEN
    RAISE EXCEPTION 'O motivo da remoção é obrigatório';
  END IF;
  IF length(btrim(p_motivo)) > 1000 THEN
    RAISE EXCEPTION 'O motivo da remoção não pode exceder 1000 caracteres';
  END IF;

  SELECT f.workspace_id, f.removed_at
    INTO v_workspace_id, v_removed_at
  FROM public.obras_fotos AS f
  WHERE f.id = p_foto_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fotografia não encontrada';
  END IF;

  IF private.workspace_role_for_current_user(v_workspace_id)
       NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Apenas Owner ou Admin podem remover uma fotografia';
  END IF;

  IF v_removed_at IS NOT NULL THEN
    RAISE EXCEPTION 'A fotografia já foi marcada como removida';
  END IF;

  UPDATE public.obras_fotos
  SET removed_at = clock_timestamp(),
      removed_by = auth.uid(),
      removal_reason = btrim(p_motivo)
  WHERE id = p_foto_id
  RETURNING removed_at INTO v_removed_at;

  RETURN p_foto_id;
END;
$$;

REVOKE ALL ON FUNCTION private.obras_remover_foto_privileged(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.obras_remover_foto_privileged(uuid, text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.works_remove_photo(
  p_foto_id uuid,
  p_motivo text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT private.obras_remover_foto_privileged(p_foto_id, p_motivo);
$$;

REVOKE ALL ON FUNCTION public.works_remove_photo(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_remove_photo(uuid, text) TO authenticated;

COMMIT;
