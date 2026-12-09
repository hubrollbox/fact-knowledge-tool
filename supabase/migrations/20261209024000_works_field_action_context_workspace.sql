-- Return the authorized workspace identifier with the minimal Campo action context.
-- Campo users are not workspace members; the client must not resolve the workspace
-- through workspace_members or infer it from local storage.
BEGIN;

DROP FUNCTION public.obras_campo_contexto_acao(uuid);

CREATE FUNCTION public.obras_campo_contexto_acao(p_acao_id uuid)
RETURNS TABLE (
  workspace_id uuid,
  acao_id uuid,
  obra_id uuid,
  obra_nome text,
  obra_codigo text,
  obra_morada text,
  descricao text,
  prazo date,
  estado text,
  prioridade text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := (SELECT auth.uid());
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '28000';
  END IF;

  RETURN QUERY
  SELECT
    a.workspace_id,
    a.id,
    a.obra_id,
    o.nome,
    o.codigo,
    o.morada,
    a.descricao,
    a.prazo,
    a.estado,
    a.prioridade
  FROM public.obras_acoes a
  JOIN public.obras o
    ON o.id = a.obra_id
   AND o.workspace_id = a.workspace_id
  JOIN public.obras_acessos_campo ac
    ON ac.workspace_id = a.workspace_id
   AND ac.user_id = v_actor
   AND ac.estado = 'active'
   AND (ac.valid_until IS NULL OR ac.valid_until > now())
  WHERE a.id = p_acao_id
    AND a.responsavel_user_id = v_actor
    AND private.workspace_module_is_active(a.workspace_id, 'obras');
END;
$$;

REVOKE ALL ON FUNCTION public.obras_campo_contexto_acao(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.obras_campo_contexto_acao(uuid) TO authenticated;

COMMIT;
