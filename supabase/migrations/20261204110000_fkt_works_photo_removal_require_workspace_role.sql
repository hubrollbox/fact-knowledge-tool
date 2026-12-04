-- FKT Works: reject photo removal when the caller has no workspace role.
-- SQL NULL semantics make "NULL NOT IN (...)" evaluate to NULL, not TRUE.
-- An IF condition evaluating to NULL is not entered, so the previous guard
-- accidentally allowed authenticated users outside the workspace to remove photos.

BEGIN;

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
  v_role text;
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

  v_role := private.workspace_role_for_current_user(v_workspace_id);

  IF v_role IS NULL OR v_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Apenas Owner ou Admin podem remover uma fotografia';
  END IF;

  IF v_removed_at IS NOT NULL THEN
    RAISE EXCEPTION 'A fotografia já foi marcada como removida';
  END IF;

  UPDATE public.obras_fotos
  SET removed_at = clock_timestamp(),
      removed_by = auth.uid(),
      removal_reason = btrim(p_motivo)
  WHERE id = p_foto_id;

  RETURN p_foto_id;
END;
$$;

REVOKE ALL ON FUNCTION private.obras_remover_foto_privileged(uuid, text)
  FROM PUBLIC, anon, authenticated;

COMMIT;
