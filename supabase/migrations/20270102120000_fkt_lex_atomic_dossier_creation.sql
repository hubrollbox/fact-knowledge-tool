BEGIN;

-- Create the conflict review, optional new Core/Lex client, dossier and client
-- participant as one transaction. Any failure rolls the entire operation back.
CREATE OR REPLACE FUNCTION public.create_fkt_lex_dossier(
  p_workspace_id uuid,
  p_titulo text,
  p_tipo text,
  p_tribunal text,
  p_termo_pesquisa text,
  p_resultados jsonb,
  p_decisao text,
  p_nota_revisao text,
  p_cliente_id uuid,
  p_novo_cliente jsonb
)
RETURNS TABLE (
  processo_id uuid,
  cliente_id uuid,
  core_entity_id uuid
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  _review_id uuid;
  _process_id uuid;
  _client_id uuid;
  _core_entity_id uuid;
  _client_name text;
  _client_nif text;
  _client_contact text;
  _client_type text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  IF p_workspace_id IS NULL OR NOT private.workspace_can_write(p_workspace_id)
     OR NOT private.workspace_module_is_active(p_workspace_id, 'juridico') THEN
    RAISE EXCEPTION 'Workspace sem permissões ou módulo Jurídico inactivo.'
      USING ERRCODE = '42501';
  END IF;

  IF p_titulo IS NULL OR char_length(btrim(p_titulo)) NOT BETWEEN 1 AND 180 THEN
    RAISE EXCEPTION 'O título do dossier deve ter entre 1 e 180 caracteres.'
      USING ERRCODE = '22023';
  END IF;
  IF p_tipo IS NOT NULL AND p_tipo NOT IN ('civel','penal','administrativo','laboral','outro') THEN
    RAISE EXCEPTION 'Natureza do processo inválida.' USING ERRCODE = '22023';
  END IF;
  IF p_termo_pesquisa IS NULL OR char_length(btrim(p_termo_pesquisa)) < 2 THEN
    RAISE EXCEPTION 'A verificação de conflitos exige um termo de pesquisa válido.'
      USING ERRCODE = '22023';
  END IF;
  IF p_resultados IS NULL OR pg_catalog.jsonb_typeof(p_resultados) <> 'array' THEN
    RAISE EXCEPTION 'Resultados da verificação de conflitos inválidos.'
      USING ERRCODE = '22023';
  END IF;
  IF (p_decisao = 'sem_correspondencia' AND pg_catalog.jsonb_array_length(p_resultados) <> 0)
     OR (p_decisao = 'revisto_sem_impedimento' AND pg_catalog.jsonb_array_length(p_resultados) = 0)
     OR p_decisao IS NULL
     OR p_decisao NOT IN ('sem_correspondencia','revisto_sem_impedimento') THEN
    RAISE EXCEPTION 'A decisão de conflitos não corresponde aos resultados apresentados.'
      USING ERRCODE = '23514';
  END IF;

  IF p_cliente_id IS NOT NULL AND p_novo_cliente IS NOT NULL THEN
    RAISE EXCEPTION 'Seleccione um cliente existente ou introduza um novo, não ambos.'
      USING ERRCODE = '22023';
  ELSIF p_cliente_id IS NULL THEN
    IF p_novo_cliente IS NULL OR pg_catalog.jsonb_typeof(p_novo_cliente) <> 'object' THEN
      RAISE EXCEPTION 'É necessário seleccionar ou criar um cliente.'
        USING ERRCODE = '22023';
    END IF;
    _client_name := NULLIF(pg_catalog.btrim(p_novo_cliente->>'nome'), '');
    _client_type := COALESCE(NULLIF(p_novo_cliente->>'entity_type', ''), 'person');
    _client_nif := NULLIF(pg_catalog.btrim(p_novo_cliente->>'nif'), '');
    _client_contact := NULLIF(pg_catalog.btrim(p_novo_cliente->>'contacto'), '');
    IF _client_name IS NULL OR _client_type NOT IN ('person','organization') THEN
      RAISE EXCEPTION 'Os dados do novo cliente são inválidos.'
        USING ERRCODE = '22023';
    END IF;

    SELECT c.cliente_id, c.core_entity_id
      INTO _client_id, _core_entity_id
      FROM public.save_fkt_lex_client_entity(
        p_workspace_id, NULL, _client_type, _client_name,
        _client_nif,
        NULLIF(pg_catalog.btrim(p_novo_cliente->>'email'), ''),
        _client_contact,
        NULL
      ) AS c;
  ELSE
    SELECT c.id, c.nome, c.nif, c.contacto, c.core_entity_id
      INTO _client_id, _client_name, _client_nif, _client_contact, _core_entity_id
      FROM public.juridico_clientes c
     WHERE c.id = p_cliente_id
       AND c.workspace_id = p_workspace_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Cliente não encontrado neste workspace.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO public.juridico_conflito_pesquisas (
    workspace_id, termo_pesquisa, resultados, decisao, nota_revisao
  ) VALUES (
    p_workspace_id, pg_catalog.btrim(p_termo_pesquisa), p_resultados,
    p_decisao, NULLIF(pg_catalog.btrim(p_nota_revisao), '')
  )
  RETURNING id INTO _review_id;

  INSERT INTO public.juridico_processos (
    workspace_id, titulo, tipo, tribunal, verificacao_conflito_id
  ) VALUES (
    p_workspace_id, pg_catalog.btrim(p_titulo), p_tipo,
    NULLIF(pg_catalog.btrim(p_tribunal), ''), _review_id
  )
  RETURNING id INTO _process_id;

  INSERT INTO public.juridico_partes (
    processo_id, workspace_id, tipo, nome, nif, contacto, cliente_id, core_entity_id
  ) VALUES (
    _process_id, p_workspace_id, 'cliente', _client_name,
    _client_nif, _client_contact, _client_id, _core_entity_id
  );

  RETURN QUERY SELECT _process_id, _client_id, _core_entity_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_fkt_lex_dossier(
  uuid,text,text,text,text,jsonb,text,text,uuid,jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_fkt_lex_dossier(
  uuid,text,text,text,text,jsonb,text,text,uuid,jsonb
) TO authenticated;

COMMENT ON FUNCTION public.create_fkt_lex_dossier(
  uuid,text,text,text,text,jsonb,text,text,uuid,jsonb
) IS 'Atomically records the human conflict review, optional new Core/Lex client, legal dossier and client participant under caller RLS policies.';

COMMIT;
