-- Works Campo access: a separate, least-privilege operational identity.
-- Field access does not create workspace membership and grants no generic Works access.
BEGIN;

CREATE TABLE public.obras_acessos_campo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  estado text NOT NULL DEFAULT 'active' CHECK (estado IN ('active', 'revoked')),
  valid_until timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoked_at timestamptz,
  CONSTRAINT obras_acessos_campo_revocation_consistency CHECK (
    (estado = 'active' AND revoked_by IS NULL AND revoked_at IS NULL)
    OR (estado = 'revoked' AND revoked_by IS NOT NULL AND revoked_at IS NOT NULL)
  ),
  CONSTRAINT obras_acessos_campo_not_self CHECK (created_by <> user_id)
);

CREATE UNIQUE INDEX obras_acessos_campo_active_user_idx
  ON public.obras_acessos_campo(workspace_id, user_id)
  WHERE estado = 'active';

CREATE INDEX obras_acessos_campo_user_active_idx
  ON public.obras_acessos_campo(user_id, workspace_id)
  WHERE estado = 'active';

ALTER TABLE public.obras_acessos_campo ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.obras_acessos_campo FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.obras_acessos_campo TO service_role;

COMMENT ON TABLE public.obras_acessos_campo IS
  'Autorizações operacionais Works Campo, independentes de workspace_members e sem acesso genérico ao workspace. Revogações são preservadas.';

CREATE OR REPLACE FUNCTION public.obras_campo_conceder_acesso(
  p_workspace_id uuid,
  p_user_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '28000';
  END IF;
  IF p_user_id IS NULL OR p_user_id = v_actor THEN
    RAISE EXCEPTION 'Destinatário Campo inválido' USING ERRCODE = '22023';
  END IF;
  IF NOT private.workspace_is_owner(p_workspace_id) THEN
    RAISE EXCEPTION 'Apenas o Owner pode conceder acesso Campo' USING ERRCODE = '42501';
  END IF;
  IF NOT private.workspace_module_is_active(p_workspace_id, 'obras') THEN
    RAISE EXCEPTION 'O módulo Works não está activo neste workspace' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p_user_id) THEN
    RAISE EXCEPTION 'Utilizador destinatário inexistente' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = p_workspace_id AND wm.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Utilizadores com membership geral não usam acesso Campo externo' USING ERRCODE = '23514';
  END IF;

  SELECT a.id INTO v_id
  FROM public.obras_acessos_campo a
  WHERE a.workspace_id = p_workspace_id
    AND a.user_id = p_user_id
    AND a.estado = 'active'
    AND (a.valid_until IS NULL OR a.valid_until > now())
  ORDER BY a.created_at DESC
  LIMIT 1;

  IF v_id IS NOT NULL THEN
    RETURN v_id;
  END IF;

  INSERT INTO public.obras_acessos_campo(workspace_id, user_id, created_by)
  VALUES (p_workspace_id, p_user_id, v_actor)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.obras_campo_revogar_acesso(
  p_workspace_id uuid,
  p_user_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_count integer;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '28000';
  END IF;
  IF NOT private.workspace_is_owner(p_workspace_id) THEN
    RAISE EXCEPTION 'Apenas o Owner pode revogar acesso Campo' USING ERRCODE = '42501';
  END IF;

  UPDATE public.obras_acessos_campo
  SET estado = 'revoked',
      revoked_by = v_actor,
      revoked_at = clock_timestamp()
  WHERE workspace_id = p_workspace_id
    AND user_id = p_user_id
    AND estado = 'active';

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.obras_campo_minhas_acoes()
RETURNS TABLE (
  acao_id uuid,
  obra_id uuid,
  obra_nome text,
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
  SELECT a.id, a.obra_id, o.nome, a.descricao, a.prazo, a.estado, a.prioridade
  FROM public.obras_acoes a
  JOIN public.obras o
    ON o.id = a.obra_id AND o.workspace_id = a.workspace_id
  JOIN public.obras_acessos_campo ac
    ON ac.workspace_id = a.workspace_id AND ac.user_id = v_actor
   AND ac.estado = 'active'
   AND (ac.valid_until IS NULL OR ac.valid_until > now())
  WHERE a.responsavel_user_id = v_actor
    AND a.estado NOT IN ('concluida', 'cancelada')
    AND private.workspace_module_is_active(a.workspace_id, 'obras')
  ORDER BY a.prazo NULLS LAST, a.created_at;
END;
$$;

-- Keep the existing assignment integrity trigger, allowing an external Campo
-- identity only when it has an active Works Campo grant in the same workspace.
CREATE OR REPLACE FUNCTION private.validar_responsavel_obras_acao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.responsavel_user_id IS NOT NULL
     AND NOT (
       EXISTS (
         SELECT 1 FROM public.workspaces w
         WHERE w.id = NEW.workspace_id AND w.user_id = NEW.responsavel_user_id
       )
       OR EXISTS (
         SELECT 1 FROM public.workspace_members wm
         WHERE wm.workspace_id = NEW.workspace_id
           AND wm.user_id = NEW.responsavel_user_id
           AND wm.role = 'editor'
       )
       OR EXISTS (
         SELECT 1 FROM public.obras_acessos_campo ac
         WHERE ac.workspace_id = NEW.workspace_id
           AND ac.user_id = NEW.responsavel_user_id
           AND ac.estado = 'active'
           AND (ac.valid_until IS NULL OR ac.valid_until > now())
       )
     )
  THEN
    RAISE EXCEPTION 'O responsável tem de ser Owner, Editor ou utilizador Campo activo deste workspace'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.estado = 'concluida' AND (TG_OP = 'INSERT' OR OLD.estado IS DISTINCT FROM 'concluida') THEN
    NEW.concluida_em := clock_timestamp();
  ELSIF NEW.estado <> 'concluida' THEN
    NEW.concluida_em := NULL;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.obras_campo_conceder_acesso(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.obras_campo_revogar_acesso(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.obras_campo_minhas_acoes() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.obras_campo_conceder_acesso(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.obras_campo_revogar_acesso(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.obras_campo_minhas_acoes() TO authenticated;
REVOKE ALL ON FUNCTION private.validar_responsavel_obras_acao() FROM PUBLIC, anon, authenticated;

COMMIT;
