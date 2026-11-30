-- Reconstructed from the live production function definition and ACL.
-- The original migration source is absent from the repository. The audit table
-- is created by the preceding occurrence cause/action effectiveness migration.
CREATE OR REPLACE FUNCTION public.reabrir_obras_ocorrencia(_ocorrencia_id uuid, _motivo text)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  ws_id uuid;
  current_state text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória';
  END IF;
  IF _motivo IS NULL OR length(btrim(_motivo)) = 0 THEN
    RAISE EXCEPTION 'O motivo da reabertura é obrigatório';
  END IF;

  SELECT o.workspace_id, o.estado
  INTO ws_id, current_state
  FROM public.obras_ocorrencias AS o
  WHERE o.id = _ocorrencia_id
  FOR UPDATE;

  IF ws_id IS NULL OR NOT private.obras_can_write(ws_id) THEN
    RAISE EXCEPTION 'Ocorrência inexistente ou sem permissões';
  END IF;
  IF current_state <> 'resolvida' THEN
    RAISE EXCEPTION 'Só é possível reabrir uma ocorrência resolvida';
  END IF;

  UPDATE public.obras_ocorrencias
  SET estado = 'aberta'
  WHERE id = _ocorrencia_id AND workspace_id = ws_id;

  INSERT INTO public.obras_ocorrencia_reaberturas
    (ocorrencia_id, workspace_id, motivo, reaberta_por)
  VALUES
    (_ocorrencia_id, ws_id, btrim(_motivo), (SELECT auth.uid()));

  RETURN _ocorrencia_id;
END;
$$;

REVOKE ALL ON FUNCTION public.reabrir_obras_ocorrencia(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reabrir_obras_ocorrencia(uuid, text) TO authenticated, service_role;
