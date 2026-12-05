-- Issue #546: persist a Works activity and its dependencies in one transaction.
-- SECURITY INVOKER preserves the existing table grants and RLS policies.
BEGIN;

CREATE OR REPLACE FUNCTION public.guardar_obras_actividade_com_dependencias(
  p_actividade_id uuid,
  p_workspace_id uuid,
  p_obra_id uuid,
  p_dados jsonb,
  p_dependencias uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
  v_dependency uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Sem permissões para editar o planeamento desta obra'
      USING ERRCODE = '42501';
  END IF;

  IF p_dados IS NULL OR jsonb_typeof(p_dados) <> 'object'
     OR NULLIF(btrim(p_dados->>'titulo'), '') IS NULL THEN
    RAISE EXCEPTION 'O título da actividade é obrigatório'
      USING ERRCODE = '23514';
  END IF;

  IF p_actividade_id IS NULL THEN
    INSERT INTO public.obras_actividades (
      workspace_id, obra_id, titulo, descricao,
      data_inicio_prevista, data_fim_prevista, duracao_dias,
      responsavel, responsavel_user_id, data_inicio_real,
      data_fim_real, motivo_desvio, acao_id, ocorrencia_id, created_by
    )
    VALUES (
      p_workspace_id, p_obra_id, btrim(p_dados->>'titulo'),
      NULLIF(p_dados->>'descricao', ''),
      NULLIF(p_dados->>'data_inicio_prevista', '')::date,
      NULLIF(p_dados->>'data_fim_prevista', '')::date,
      NULLIF(p_dados->>'duracao_dias', '')::integer,
      NULLIF(p_dados->>'responsavel', ''),
      NULLIF(p_dados->>'responsavel_user_id', '')::uuid,
      NULLIF(p_dados->>'data_inicio_real', '')::date,
      NULLIF(p_dados->>'data_fim_real', '')::date,
      NULLIF(p_dados->>'motivo_desvio', ''),
      NULLIF(p_dados->>'acao_id', '')::uuid,
      NULLIF(p_dados->>'ocorrencia_id', '')::uuid,
      auth.uid()
    )
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.obras_actividades
    SET titulo = btrim(p_dados->>'titulo'),
        descricao = NULLIF(p_dados->>'descricao', ''),
        data_inicio_prevista = NULLIF(p_dados->>'data_inicio_prevista', '')::date,
        data_fim_prevista = NULLIF(p_dados->>'data_fim_prevista', '')::date,
        duracao_dias = NULLIF(p_dados->>'duracao_dias', '')::integer,
        responsavel = NULLIF(p_dados->>'responsavel', ''),
        responsavel_user_id = NULLIF(p_dados->>'responsavel_user_id', '')::uuid,
        data_inicio_real = NULLIF(p_dados->>'data_inicio_real', '')::date,
        data_fim_real = NULLIF(p_dados->>'data_fim_real', '')::date,
        motivo_desvio = NULLIF(p_dados->>'motivo_desvio', ''),
        acao_id = NULLIF(p_dados->>'acao_id', '')::uuid,
        ocorrencia_id = NULLIF(p_dados->>'ocorrencia_id', '')::uuid
    WHERE id = p_actividade_id
      AND workspace_id = p_workspace_id
      AND obra_id = p_obra_id
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Actividade não encontrada ou sem permissões de edição'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  DELETE FROM public.obras_actividades_dependencias
  WHERE actividade_id = v_id
    AND workspace_id = p_workspace_id
    AND obra_id = p_obra_id;

  FOR v_dependency IN
    SELECT DISTINCT unnest(COALESCE(p_dependencias, ARRAY[]::uuid[]))
  LOOP
    INSERT INTO public.obras_actividades_dependencias (
      workspace_id, obra_id, actividade_id, depende_de_id, created_by
    )
    VALUES (
      p_workspace_id, p_obra_id, v_id, v_dependency, auth.uid()
    );
  END LOOP;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.guardar_obras_actividade_com_dependencias(uuid, uuid, uuid, jsonb, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guardar_obras_actividade_com_dependencias(uuid, uuid, uuid, jsonb, uuid[]) TO authenticated;

COMMENT ON FUNCTION public.guardar_obras_actividade_com_dependencias(uuid, uuid, uuid, jsonb, uuid[])
IS 'Cria ou actualiza uma actividade e substitui as dependências na mesma transacção.';

COMMIT;
