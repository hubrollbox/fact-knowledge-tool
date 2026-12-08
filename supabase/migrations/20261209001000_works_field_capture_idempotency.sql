-- Works Campo capture: transactional visits/occurrences and idempotent retries.
-- New records are linked to assigned actions without replacing legacy singular links.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE public.obras_acoes_registos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  acao_id uuid NOT NULL,
  visita_id uuid,
  ocorrencia_id uuid,
  criado_por uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obras_acoes_registos_one_record CHECK (
    (visita_id IS NOT NULL AND ocorrencia_id IS NULL)
    OR (visita_id IS NULL AND ocorrencia_id IS NOT NULL)
  ),
  CONSTRAINT obras_acoes_registos_action_fk
    FOREIGN KEY (acao_id, workspace_id, obra_id)
    REFERENCES public.obras_acoes(id, workspace_id, obra_id) ON DELETE CASCADE,
  CONSTRAINT obras_acoes_registos_visit_fk
    FOREIGN KEY (visita_id, workspace_id, obra_id)
    REFERENCES public.obras_visitas(id, workspace_id, obra_id) ON DELETE CASCADE,
  CONSTRAINT obras_acoes_registos_occurrence_fk
    FOREIGN KEY (ocorrencia_id, workspace_id, obra_id)
    REFERENCES public.obras_ocorrencias(id, workspace_id, obra_id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX obras_acoes_registos_action_visit_uidx
  ON public.obras_acoes_registos(acao_id, visita_id) WHERE visita_id IS NOT NULL;
CREATE UNIQUE INDEX obras_acoes_registos_action_occurrence_uidx
  ON public.obras_acoes_registos(acao_id, ocorrencia_id) WHERE ocorrencia_id IS NOT NULL;
CREATE INDEX obras_acoes_registos_workspace_action_idx
  ON public.obras_acoes_registos(workspace_id, acao_id, created_at DESC);

ALTER TABLE public.obras_acoes_registos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.obras_acoes_registos FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.obras_acoes_registos TO service_role;

COMMENT ON TABLE public.obras_acoes_registos IS
  'Associação explícita e múltipla entre acções Works e visitas/ocorrências; acesso por RPC controlada.';

CREATE TABLE private.obras_campo_idempotencia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  operacao text NOT NULL CHECK (operacao IN ('registar_visita', 'registar_ocorrencia')),
  idempotency_key uuid NOT NULL,
  payload_hash text NOT NULL CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  resultado_tipo text CHECK (resultado_tipo IN ('visita', 'ocorrencia')),
  resultado_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obras_campo_idempotencia_actor_operation_key
    UNIQUE (actor_id, operacao, idempotency_key),
  CONSTRAINT obras_campo_idempotencia_result_consistency CHECK (
    (resultado_tipo IS NULL AND resultado_id IS NULL)
    OR (resultado_tipo IS NOT NULL AND resultado_id IS NOT NULL)
  )
);

REVOKE ALL ON TABLE private.obras_campo_idempotencia FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE private.obras_campo_idempotencia TO service_role;

CREATE OR REPLACE FUNCTION public.obras_campo_registar_visita(
  p_acao_id uuid,
  p_idempotency_key uuid,
  p_payload jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_workspace uuid;
  v_obra uuid;
  v_hash text;
  v_result uuid;
  v_existing_hash text;
  v_existing_result uuid;
  v_name text;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '28000';
  END IF;
  IF p_idempotency_key IS NULL OR p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Chave idempotente e payload objecto são obrigatórios' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_object_keys(p_payload) k
    WHERE k NOT IN ('data_visita','hora_inicio','hora_fim','condicoes_meteo','notas',
                    'trabalhos_executados','equipa_intervenientes','equipamentos',
                    'materiais','condicionantes','atrasos')
  ) THEN
    RAISE EXCEPTION 'O payload contém campos não permitidos' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_each(p_payload) e
    WHERE jsonb_typeof(e.value) NOT IN ('string','null')
  ) THEN
    RAISE EXCEPTION 'Todos os campos da visita têm de ser texto ou null' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_each_text(p_payload) e
    WHERE e.key <> 'data_visita' AND length(e.value) > 4000
  ) THEN
    RAISE EXCEPTION 'Um campo da visita excede 4000 caracteres' USING ERRCODE = '22023';
  END IF;
  IF p_payload ? 'data_visita' AND NULLIF(p_payload->>'data_visita','') IS NOT NULL
     AND (p_payload->>'data_visita') !~ '^\\d{4}-\\d{2}-\\d{2}$' THEN
    RAISE EXCEPTION 'Data de visita inválida' USING ERRCODE = '22023';
  END IF;
  IF p_payload ? 'hora_inicio' AND NULLIF(p_payload->>'hora_inicio','') IS NOT NULL
     AND (p_payload->>'hora_inicio') !~ '^([01]\\d|2[0-3]):[0-5]\\d(:[0-5]\\d)?$' THEN
    RAISE EXCEPTION 'Hora de início inválida' USING ERRCODE = '22023';
  END IF;
  IF p_payload ? 'hora_fim' AND NULLIF(p_payload->>'hora_fim','') IS NOT NULL
     AND (p_payload->>'hora_fim') !~ '^([01]\\d|2[0-3]):[0-5]\\d(:[0-5]\\d)?$' THEN
    RAISE EXCEPTION 'Hora de fim inválida' USING ERRCODE = '22023';
  END IF;

  SELECT a.workspace_id, a.obra_id INTO v_workspace, v_obra
  FROM public.obras_acoes a
  JOIN public.obras_acessos_campo ac
    ON ac.workspace_id = a.workspace_id AND ac.user_id = v_actor
   AND ac.estado = 'active' AND (ac.valid_until IS NULL OR ac.valid_until > now())
  WHERE a.id = p_acao_id AND a.responsavel_user_id = v_actor
    AND a.estado IN ('pendente','em_curso')
    AND private.workspace_module_is_active(a.workspace_id, 'obras')
  FOR UPDATE OF a;
  IF v_workspace IS NULL THEN
    RAISE EXCEPTION 'Acção não atribuída, não executável ou acesso Campo inactivo' USING ERRCODE = '42501';
  END IF;

  v_hash := encode(extensions.digest(convert_to(
    jsonb_build_object('acao_id',p_acao_id,'payload',p_payload)::text, 'UTF8'
  ), 'sha256'), 'hex');

  INSERT INTO private.obras_campo_idempotencia(actor_id,operacao,idempotency_key,payload_hash)
  VALUES (v_actor,'registar_visita',p_idempotency_key,v_hash)
  ON CONFLICT (actor_id,operacao,idempotency_key) DO NOTHING;

  SELECT payload_hash,resultado_id INTO v_existing_hash,v_existing_result
  FROM private.obras_campo_idempotencia
  WHERE actor_id=v_actor AND operacao='registar_visita' AND idempotency_key=p_idempotency_key
  FOR UPDATE;

  IF v_existing_hash IS DISTINCT FROM v_hash THEN
    RAISE EXCEPTION 'Chave idempotente reutilizada com conteúdo diferente' USING ERRCODE = '22023';
  END IF;
  IF v_existing_result IS NOT NULL THEN
    RETURN v_existing_result;
  END IF;

  v_name := NULLIF(left(btrim(COALESCE(
    (SELECT auth.jwt())->'user_metadata'->>'full_name',
    (SELECT auth.jwt())->'user_metadata'->>'name',
    (SELECT auth.jwt())->'user_metadata'->>'display_name'
  )),120),'');
  INSERT INTO public.obras_visitas(
    obra_id,workspace_id,data_visita,hora_inicio,hora_fim,condicoes_meteo,tecnico,notas,
    tipo_registo,trabalhos_executados,equipa_intervenientes,equipamentos,materiais,
    condicionantes,atrasos,created_by
  ) VALUES (
    v_obra,v_workspace,
    COALESCE(NULLIF(p_payload->>'data_visita','')::date,CURRENT_DATE),
    NULLIF(p_payload->>'hora_inicio','')::time,
    NULLIF(p_payload->>'hora_fim','')::time,
    NULLIF(p_payload->>'condicoes_meteo',''),
    v_name,
    NULLIF(p_payload->>'notas',''),
    'visita',
    NULLIF(p_payload->>'trabalhos_executados',''),
    NULLIF(p_payload->>'equipa_intervenientes',''),
    NULLIF(p_payload->>'equipamentos',''),
    NULLIF(p_payload->>'materiais',''),
    NULLIF(p_payload->>'condicionantes',''),
    NULLIF(p_payload->>'atrasos',''),
    v_actor
  ) RETURNING id INTO v_result;

  INSERT INTO public.obras_acoes_registos(workspace_id,obra_id,acao_id,visita_id,criado_por)
  VALUES (v_workspace,v_obra,p_acao_id,v_result,v_actor);

  UPDATE private.obras_campo_idempotencia
  SET resultado_tipo='visita',resultado_id=v_result
  WHERE actor_id=v_actor AND operacao='registar_visita' AND idempotency_key=p_idempotency_key;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.obras_campo_registar_ocorrencia(
  p_acao_id uuid,
  p_visita_id uuid,
  p_idempotency_key uuid,
  p_payload jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_workspace uuid;
  v_obra uuid;
  v_hash text;
  v_result uuid;
  v_existing_hash text;
  v_existing_result uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '28000';
  END IF;
  IF p_idempotency_key IS NULL OR p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Chave idempotente e payload objecto são obrigatórios' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_object_keys(p_payload) k
    WHERE k NOT IN ('titulo','descricao','localizacao','gravidade','tipo','especialidade')
  ) THEN
    RAISE EXCEPTION 'O payload contém campos não permitidos' USING ERRCODE = '22023';
  END IF;
  IF NOT (p_payload ? 'titulo') OR NULLIF(btrim(p_payload->>'titulo'),'') IS NULL
     OR length(p_payload->>'titulo') > 200 THEN
    RAISE EXCEPTION 'Título da ocorrência obrigatório (máximo 200 caracteres)' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_each(p_payload) e
    WHERE jsonb_typeof(e.value) NOT IN ('string','null')
  ) THEN
    RAISE EXCEPTION 'Todos os campos da ocorrência têm de ser texto ou null' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_each_text(p_payload) e
    WHERE length(e.value) > CASE e.key WHEN 'titulo' THEN 200 WHEN 'gravidade' THEN 20
      WHEN 'tipo' THEN 80 WHEN 'especialidade' THEN 80 ELSE 4000 END
  ) THEN
    RAISE EXCEPTION 'Um campo da ocorrência excede o limite permitido' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(p_payload->>'gravidade','media') NOT IN ('baixa','media','alta','critica') THEN
    RAISE EXCEPTION 'Gravidade inválida' USING ERRCODE = '22023';
  END IF;

  SELECT a.workspace_id, a.obra_id INTO v_workspace, v_obra
  FROM public.obras_acoes a
  JOIN public.obras_acessos_campo ac
    ON ac.workspace_id = a.workspace_id AND ac.user_id = v_actor
   AND ac.estado = 'active' AND (ac.valid_until IS NULL OR ac.valid_until > now())
  WHERE a.id = p_acao_id AND a.responsavel_user_id = v_actor
    AND a.estado IN ('pendente','em_curso')
    AND private.workspace_module_is_active(a.workspace_id, 'obras')
  FOR UPDATE OF a;
  IF v_workspace IS NULL THEN
    RAISE EXCEPTION 'Acção não atribuída, não executável ou acesso Campo inactivo' USING ERRCODE = '42501';
  END IF;

  IF p_visita_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.obras_acoes_registos ar
    JOIN public.obras_visitas v ON v.id=ar.visita_id
      AND v.workspace_id=ar.workspace_id AND v.obra_id=ar.obra_id
    WHERE ar.acao_id=p_acao_id AND ar.visita_id=p_visita_id
      AND ar.workspace_id=v_workspace AND ar.obra_id=v_obra
  ) THEN
    RAISE EXCEPTION 'A visita não está associada a esta acção' USING ERRCODE = '42501';
  END IF;

  v_hash := encode(extensions.digest(convert_to(
    jsonb_build_object('acao_id',p_acao_id,'visita_id',p_visita_id,'payload',p_payload)::text, 'UTF8'
  ), 'sha256'), 'hex');

  INSERT INTO private.obras_campo_idempotencia(actor_id,operacao,idempotency_key,payload_hash)
  VALUES (v_actor,'registar_ocorrencia',p_idempotency_key,v_hash)
  ON CONFLICT (actor_id,operacao,idempotency_key) DO NOTHING;

  SELECT payload_hash,resultado_id INTO v_existing_hash,v_existing_result
  FROM private.obras_campo_idempotencia
  WHERE actor_id=v_actor AND operacao='registar_ocorrencia' AND idempotency_key=p_idempotency_key
  FOR UPDATE;

  IF v_existing_hash IS DISTINCT FROM v_hash THEN
    RAISE EXCEPTION 'Chave idempotente reutilizada com conteúdo diferente' USING ERRCODE = '22023';
  END IF;
  IF v_existing_result IS NOT NULL THEN
    RETURN v_existing_result;
  END IF;

  INSERT INTO public.obras_ocorrencias(
    obra_id,workspace_id,visita_id,titulo,descricao,localizacao,gravidade,estado,tipo,especialidade
  ) VALUES (
    v_obra,v_workspace,p_visita_id,btrim(p_payload->>'titulo'),
    NULLIF(p_payload->>'descricao',''),NULLIF(p_payload->>'localizacao',''),
    COALESCE(NULLIF(p_payload->>'gravidade',''),'media'),'aberta',
    NULLIF(p_payload->>'tipo',''),NULLIF(p_payload->>'especialidade','')
  ) RETURNING id INTO v_result;

  INSERT INTO public.obras_acoes_registos(workspace_id,obra_id,acao_id,ocorrencia_id,criado_por)
  VALUES (v_workspace,v_obra,p_acao_id,v_result,v_actor);

  UPDATE private.obras_campo_idempotencia
  SET resultado_tipo='ocorrencia',resultado_id=v_result
  WHERE actor_id=v_actor AND operacao='registar_ocorrencia' AND idempotency_key=p_idempotency_key;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.obras_campo_registar_visita(uuid,uuid,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.obras_campo_registar_ocorrencia(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.obras_campo_registar_visita(uuid,uuid,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.obras_campo_registar_ocorrencia(uuid,uuid,uuid,jsonb) TO authenticated;

COMMIT;
