-- Build issued Works report snapshots from persisted records on the server.
-- The client no longer supplies report content to this SECURITY DEFINER RPC.
BEGIN;

CREATE OR REPLACE FUNCTION public.emitir_relatorio_visita(p_visita_id uuid)
RETURNS public.obras_relatorios_emitidos
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_visita public.obras_visitas%ROWTYPE;
  v_snapshot jsonb;
  v_user_id uuid;
  v_versao integer;
  v_anterior uuid;
  v_result public.obras_relatorios_emitidos%ROWTYPE;
BEGIN
  v_user_id := (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'É necessário iniciar sessão para emitir o relatório';
  END IF;

  SELECT v.* INTO v_visita
  FROM public.obras_visitas AS v
  WHERE v.id = p_visita_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Visita não encontrada';
  END IF;
  IF NOT private.obras_can_write(v_visita.workspace_id) THEN
    RAISE EXCEPTION 'Sem permissões para emitir relatórios nesta obra';
  END IF;

  -- Lock only after authorization, then re-read the visit so its workspace
  -- and obra cannot change between the permission check and snapshot insert.
  SELECT v.* INTO v_visita
  FROM public.obras_visitas AS v
  WHERE v.id = p_visita_id
  FOR SHARE;

  IF NOT FOUND OR NOT private.obras_can_write(v_visita.workspace_id) THEN
    RAISE EXCEPTION 'Sem permissões para emitir relatórios nesta obra';
  END IF;

  -- One SQL statement captures the obra, visita and all related data from the
  -- same MVCC snapshot. No report fields are accepted from the caller.
  SELECT jsonb_build_object(
    'schema_version', 2,
    'obra_id', o.id,
    'visita_id', v.id,
    'obra', to_jsonb(o),
    'visita', to_jsonb(v),
    'ocorrencias', COALESCE((
      SELECT jsonb_agg(to_jsonb(oc) ORDER BY oc.created_at, oc.id)
      FROM public.obras_ocorrencias AS oc
      WHERE oc.visita_id = v.id
        AND oc.obra_id = o.id
        AND oc.workspace_id = v.workspace_id
    ), '[]'::jsonb),
    'acoes', COALESCE((
      SELECT jsonb_agg(to_jsonb(ac) ORDER BY ac.created_at, ac.id)
      FROM public.obras_acoes AS ac
      WHERE ac.obra_id = o.id
        AND ac.workspace_id = v.workspace_id
        AND ac.ocorrencia_id IN (
          SELECT oc.id FROM public.obras_ocorrencias AS oc
          WHERE oc.visita_id = v.id
            AND oc.obra_id = o.id
            AND oc.workspace_id = v.workspace_id
        )
    ), '[]'::jsonb),
    'fotos_visita', COALESCE((
      SELECT jsonb_agg(to_jsonb(fv) ORDER BY fv.capturada_em NULLS LAST, fv.id)
      FROM public.obras_fotos AS fv
      WHERE fv.visita_id = v.id
        AND fv.workspace_id = v.workspace_id
    ), '[]'::jsonb),
    'fotos_ocorrencias', COALESCE((
      SELECT jsonb_agg(to_jsonb(fo) ORDER BY fo.capturada_em NULLS LAST, fo.id)
      FROM public.obras_fotos AS fo
      WHERE fo.workspace_id = v.workspace_id
        AND fo.ocorrencia_id IN (
          SELECT oc.id FROM public.obras_ocorrencias AS oc
          WHERE oc.visita_id = v.id
            AND oc.obra_id = o.id
            AND oc.workspace_id = v.workspace_id
        )
    ), '[]'::jsonb),
    'formularios', COALESCE((
      SELECT jsonb_agg(to_jsonb(fr) ORDER BY fr.created_at, fr.id)
      FROM public.obras_formularios_respostas AS fr
      WHERE fr.visita_id = v.id
        AND fr.obra_id = o.id
        AND fr.workspace_id = v.workspace_id
        AND fr.estado = 'concluido'
    ), '[]'::jsonb),
    'documentos_formularios', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', d.id, 'titulo', d.titulo) ORDER BY d.titulo, d.id)
      FROM public.obras_documentos AS d
      WHERE d.id IN (
        SELECT DISTINCT
          CASE
            WHEN answer.value #>> '{}' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              THEN (answer.value #>> '{}')::uuid
            ELSE NULL
          END
        FROM public.obras_formularios_respostas AS fr
        CROSS JOIN LATERAL jsonb_array_elements(fr.definicao_snapshot->'sections') AS section(value)
        CROSS JOIN LATERAL jsonb_array_elements(section.value->'fields') AS field(value)
        CROSS JOIN LATERAL jsonb_array_elements(
          CASE
            WHEN jsonb_typeof(fr.respostas -> (field.value->>'id')) = 'array'
              THEN fr.respostas -> (field.value->>'id')
            ELSE '[]'::jsonb
          END
        ) AS answer(value)
        WHERE fr.visita_id = v.id
          AND fr.obra_id = o.id
          AND fr.workspace_id = v.workspace_id
          AND fr.estado = 'concluido'
          AND field.value->>'type' = 'attachment'
      )
    ), '[]'::jsonb),
    'analises', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'ocorrencia_id', oc.id,
          'analise', to_jsonb(an),
          'factos', COALESCE((
            SELECT jsonb_agg(to_jsonb(fa) ORDER BY fa.created_at, fa.id)
            FROM public.obras_ocorrencia_factos AS fa
            WHERE fa.analise_id = an.id
              AND fa.ocorrencia_id = oc.id
              AND fa.workspace_id = v.workspace_id
          ), '[]'::jsonb),
          'referencias', COALESCE((
            SELECT jsonb_agg(to_jsonb(rf) ORDER BY rf.created_at, rf.id)
            FROM public.obras_ocorrencia_referencias AS rf
            WHERE rf.analise_id = an.id
              AND rf.ocorrencia_id = oc.id
              AND rf.workspace_id = v.workspace_id
          ), '[]'::jsonb),
          'versoes', COALESCE((
            SELECT jsonb_agg(
              jsonb_build_object(
                'id', dv.id,
                'documento_id', dv.documento_id,
                'numero_versao', dv.numero_versao,
                'nome_ficheiro', dv.nome_ficheiro,
                'storage_path', dv.storage_path
              ) ORDER BY dv.numero_versao, dv.id
            )
            FROM public.obras_documento_versoes AS dv
            WHERE dv.id IN (
              SELECT rf.documento_versao_id
              FROM public.obras_ocorrencia_referencias AS rf
              WHERE rf.analise_id = an.id
                AND rf.ocorrencia_id = oc.id
                AND rf.workspace_id = v.workspace_id
                AND rf.documento_versao_id IS NOT NULL
            )
          ), '[]'::jsonb),
          'documentos', COALESCE((
            SELECT jsonb_agg(jsonb_build_object('id', d.id, 'titulo', d.titulo) ORDER BY d.titulo, d.id)
            FROM public.obras_documentos AS d
            WHERE d.id IN (
              SELECT dv.documento_id
              FROM public.obras_documento_versoes AS dv
              JOIN public.obras_ocorrencia_referencias AS rf
                ON rf.documento_versao_id = dv.id
              WHERE rf.analise_id = an.id
                AND rf.ocorrencia_id = oc.id
                AND rf.workspace_id = v.workspace_id
            )
          ), '[]'::jsonb)
        ) ORDER BY oc.created_at, oc.id
      )
      FROM public.obras_ocorrencias AS oc
      JOIN public.obras_ocorrencia_analises AS an
        ON an.ocorrencia_id = oc.id
       AND an.workspace_id = oc.workspace_id
      WHERE oc.visita_id = v.id
        AND oc.obra_id = o.id
        AND oc.workspace_id = v.workspace_id
    ), '[]'::jsonb),
    'emitido_em_servidor', clock_timestamp()
  )
  INTO v_snapshot
  FROM public.obras AS o
  JOIN public.obras_visitas AS v
    ON v.obra_id = o.id
   AND v.workspace_id = o.workspace_id
  WHERE v.id = p_visita_id;

  IF v_snapshot IS NULL THEN
    RAISE EXCEPTION 'Não foi possível construir o snapshot da visita';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_visita_id::text, 0));
  SELECT COALESCE(MAX(r.numero_versao), 0) + 1
    INTO v_versao
  FROM public.obras_relatorios_emitidos AS r
  WHERE r.visita_id = p_visita_id;

  SELECT r.id INTO v_anterior
  FROM public.obras_relatorios_emitidos AS r
  WHERE r.visita_id = p_visita_id
  ORDER BY r.numero_versao DESC
  LIMIT 1;

  INSERT INTO public.obras_relatorios_emitidos (
    workspace_id, obra_id, visita_id, numero_versao,
    relatorio_anterior_id, estado, emitido_por, snapshot
  ) VALUES (
    v_visita.workspace_id, v_visita.obra_id, v_visita.id, v_versao,
    v_anterior, 'emitido', v_user_id, v_snapshot
  )
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$function$;

-- Backward-compatible overload for already-open clients. The legacy JSON
-- argument is intentionally ignored; every version is rebuilt from persisted
-- records by the one-argument SECURITY DEFINER function above.
CREATE OR REPLACE FUNCTION public.emitir_relatorio_visita(
  p_visita_id uuid,
  p_snapshot jsonb
)
RETURNS public.obras_relatorios_emitidos
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT public.emitir_relatorio_visita(p_visita_id);
$function$;

REVOKE ALL ON FUNCTION public.emitir_relatorio_visita(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.emitir_relatorio_visita(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.emitir_relatorio_visita(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.emitir_relatorio_visita(uuid, jsonb) TO authenticated;

COMMIT;
