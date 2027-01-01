-- Preserve the fact/inference distinction in immutable conclusion snapshots.
-- Existing snapshots are intentionally not backfilled: their historical nature cannot
-- be established reliably from the current mutable fact record.
CREATE OR REPLACE FUNCTION public.capture_juridico_conclusao_context()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _factos_questao jsonb;
  _fontes_questao jsonb;
  _factos_aplicacao jsonb;
  _fontes_aplicacao jsonb;
  _aplicacao jsonb;
BEGIN
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'facto_id', f.id,
      'descricao', f.descricao,
      'estado', f.estado,
      'natureza', f.natureza,
      'data_facto', f.data_facto,
      'origem', f.origem,
      'notas', f.notas
    ) ORDER BY f.created_at, f.id
  ), '[]'::jsonb)
  INTO _factos_questao
  FROM public.juridico_questoes_factos qf
  JOIN public.juridico_factos f
    ON f.id = qf.facto_id AND f.processo_id = qf.processo_id
   AND f.workspace_id = qf.workspace_id
  WHERE qf.questao_id = NEW.questao_id
    AND qf.processo_id = NEW.processo_id
    AND qf.workspace_id = NEW.workspace_id;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'fonte_id', f.id,
      'tipo', f.tipo,
      'titulo', f.titulo,
      'entidade', f.entidade,
      'referencia', f.referencia,
      'jurisdicao', f.jurisdicao,
      'url_origem', f.url_origem,
      'data_fonte', f.data_fonte,
      'versao', f.versao,
      'notas', f.notas,
      'segmento_aplicavel', qf.segmento_aplicavel
    ) ORDER BY f.created_at, f.id
  ), '[]'::jsonb)
  INTO _fontes_questao
  FROM public.juridico_questoes_fontes qf
  JOIN public.juridico_fontes f
    ON f.id = qf.fonte_id AND f.processo_id = qf.processo_id
   AND f.workspace_id = qf.workspace_id
  WHERE qf.questao_id = NEW.questao_id
    AND qf.processo_id = NEW.processo_id
    AND qf.workspace_id = NEW.workspace_id;

  IF NEW.aplicacao_id IS NOT NULL THEN
    SELECT to_jsonb(a) - 'workspace_id' - 'processo_id'
      INTO _aplicacao
      FROM public.juridico_aplicacoes a
     WHERE a.id = NEW.aplicacao_id
       AND a.processo_id = NEW.processo_id
       AND a.workspace_id = NEW.workspace_id;

    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'facto_id', f.id,
        'descricao', f.descricao,
        'estado', f.estado,
      'natureza', f.natureza,
        'data_facto', f.data_facto,
        'origem', f.origem,
        'notas', f.notas,
        'ligacao_notas', af.notas
      ) ORDER BY f.created_at, f.id
    ), '[]'::jsonb)
    INTO _factos_aplicacao
    FROM public.juridico_aplicacoes_factos af
    JOIN public.juridico_factos f
      ON f.id = af.facto_id AND f.processo_id = af.processo_id
     AND f.workspace_id = af.workspace_id
    WHERE af.aplicacao_id = NEW.aplicacao_id
      AND af.processo_id = NEW.processo_id
      AND af.workspace_id = NEW.workspace_id;

    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'fonte_id', f.id,
        'tipo', f.tipo,
        'titulo', f.titulo,
        'entidade', f.entidade,
        'referencia', f.referencia,
        'jurisdicao', f.jurisdicao,
        'url_origem', f.url_origem,
        'data_fonte', f.data_fonte,
        'versao', f.versao,
        'notas', f.notas,
        'ligacao_notas', af.notas
      ) ORDER BY f.created_at, f.id
    ), '[]'::jsonb)
    INTO _fontes_aplicacao
    FROM public.juridico_aplicacoes_fontes af
    JOIN public.juridico_fontes f
      ON f.id = af.fonte_id AND f.processo_id = af.processo_id
     AND f.workspace_id = af.workspace_id
    WHERE af.aplicacao_id = NEW.aplicacao_id
      AND af.processo_id = NEW.processo_id
      AND af.workspace_id = NEW.workspace_id;
  ELSE
    _factos_aplicacao := '[]'::jsonb;
    _fontes_aplicacao := '[]'::jsonb;
  END IF;

  INSERT INTO public.juridico_conclusoes_snapshots (
    conclusao_id, processo_id, workspace_id, questao_id, aplicacao_id,
    factos_questao, fontes_questao, factos_aplicacao, fontes_aplicacao,
    aplicacao, captured_by
  ) VALUES (
    NEW.id, NEW.processo_id, NEW.workspace_id, NEW.questao_id, NEW.aplicacao_id,
    COALESCE(_factos_questao, '[]'::jsonb),
    COALESCE(_fontes_questao, '[]'::jsonb),
    COALESCE(_factos_aplicacao, '[]'::jsonb),
    COALESCE(_fontes_aplicacao, '[]'::jsonb),
    _aplicacao,
    COALESCE(auth.uid(), NEW.autor_id)
  );

  RETURN NEW;
END;
$$;
