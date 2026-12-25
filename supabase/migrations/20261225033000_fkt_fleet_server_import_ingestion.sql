BEGIN;

CREATE TABLE public.fleet_import_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  batch_id uuid REFERENCES public.fleet_import_batches(id) ON DELETE SET NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('batch_registered','duplicate_file_rejected')),
  file_sha256 text NOT NULL CHECK (file_sha256 ~ '^[a-f0-9]{64}$'),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata)='object'),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX fleet_import_audit_workspace_time_idx
  ON public.fleet_import_audit_events(workspace_id,occurred_at DESC);
ALTER TABLE public.fleet_import_audit_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fleet_import_audit_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.fleet_import_audit_events TO authenticated;
CREATE POLICY fleet_import_audit_read ON public.fleet_import_audit_events
  FOR SELECT TO authenticated
  USING (
    private.fleet_has_capability(workspace_id,'view_fleet')
    AND private.fleet_has_capability(workspace_id,'view_economics')
  );

CREATE OR REPLACE FUNCTION public.fkt_fleet_register_import_batch(
  _workspace_id uuid,
  _source_id uuid,
  _actor_id uuid,
  _file_name text,
  _file_sha256 text,
  _file_size_bytes bigint,
  _provider_report_type text,
  _declared_currency text,
  _rows jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _source public.fleet_sources%ROWTYPE;
  _row jsonb;
  _batch_id uuid;
  _line integer;
  _fingerprint text;
  _incoming_status text;
  _final_status text;
  _warnings jsonb;
  _source_payload jsonb;
  _record_key text;
  _total integer;
  _rejected integer := 0;
  _duplicates integer := 0;
BEGIN
  IF _workspace_id IS NULL OR _source_id IS NULL OR _actor_id IS NULL THEN
    RAISE EXCEPTION 'Workspace, fonte e actor são obrigatórios' USING ERRCODE='22023';
  END IF;
  IF _file_name IS NULL OR char_length(btrim(_file_name)) NOT BETWEEN 1 AND 255
    OR _file_size_bytes IS NULL OR _file_size_bytes NOT BETWEEN 1 AND 5242880
    OR _file_sha256 IS NULL OR _file_sha256 !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Metadados do ficheiro inválidos' USING ERRCODE='22023';
  END IF;
  IF _rows IS NULL OR jsonb_typeof(_rows)<>'array'
    OR jsonb_array_length(_rows) NOT BETWEEN 1 AND 5000 THEN
    RAISE EXCEPTION 'O relatório tem de conter entre 1 e 5.000 linhas' USING ERRCODE='22023';
  END IF;
  IF _declared_currency IS NOT NULL AND (
    _declared_currency !~ '^[A-Z]{3}
  IF NOT EXISTS (
    SELECT 1 FROM public.fkt_account_approvals aa
    WHERE aa.user_id=_actor_id AND aa.status IN ('pending','approved')
  ) OR NOT EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id=_workspace_id AND wm.user_id=_actor_id
  ) OR NOT EXISTS (
    SELECT 1 FROM public.workspace_modules wm
    WHERE wm.workspace_id=_workspace_id AND wm.module_slug='fleet' AND wm.is_active
  ) THEN
    RAISE EXCEPTION 'Conta, workspace ou módulo Fleet sem acesso' USING ERRCODE='42501';
  END IF;

  SELECT * INTO _source
  FROM public.fleet_sources
  WHERE id=_source_id AND workspace_id=_workspace_id
    AND status='active'
    AND provider IN ('uber_fleet_portal','bolt_fleet_portal')
  FOR SHARE;
  IF NOT FOUND OR _source.report_type IS DISTINCT FROM _provider_report_type THEN
    RAISE EXCEPTION 'Fonte inactiva, incompatível ou inexistente' USING ERRCODE='42501';
  END IF;

  -- Serialize imports per workspace so concurrent submissions cannot both
  -- pass the file/row duplicate checks.
  PERFORM pg_advisory_xact_lock(hashtextextended(_workspace_id::text,0));
  IF EXISTS (
    SELECT 1 FROM public.fleet_import_batches b
    WHERE b.workspace_id=_workspace_id AND b.file_sha256=_file_sha256
  ) THEN
    INSERT INTO public.fleet_import_audit_events(
      workspace_id,batch_id,actor_id,action,file_sha256,metadata
    ) VALUES (
      _workspace_id,NULL,_actor_id,'duplicate_file_rejected',_file_sha256,
      jsonb_build_object('source_id',_source_id,'file_name',_file_name,'file_size_bytes',_file_size_bytes)
    );
    RETURN jsonb_build_object('duplicate_file',true);
  END IF;

  INSERT INTO public.fleet_import_batches(
    workspace_id,source_id,provider_report_type,file_name,file_sha256,file_size_bytes,
    mapping_version,declared_currency,status,total_rows,accepted_rows,rejected_rows,created_by
  ) VALUES (
    _workspace_id,_source_id,_provider_report_type,_file_name,_file_sha256,_file_size_bytes,
    1,_declared_currency,'validating',jsonb_array_length(_rows),0,0,_actor_id
  ) RETURNING id INTO _batch_id;

  _total := jsonb_array_length(_rows);
  FOR _row IN SELECT value FROM jsonb_array_elements(_rows) AS rows(value)
  LOOP
    IF jsonb_typeof(_row)<>'object'
      OR COALESCE(_row->>'source_row_number','') !~ '^[1-9][0-9]*$'
      OR COALESCE(_row->>'row_fingerprint','') !~ '^[a-f0-9]{64}$'
      OR COALESCE(jsonb_typeof(_row->'source_payload'),'')<>'object'
      OR COALESCE(jsonb_typeof(_row->'warnings'),'')<>'array'
      OR COALESCE(_row->>'row_status','') NOT IN ('pending','rejected') THEN
      RAISE EXCEPTION 'Estrutura de linha inválida' USING ERRCODE='22023';
    END IF;
    _line := (_row->>'source_row_number')::integer;
    _fingerprint := _row->>'row_fingerprint';
    _source_payload := _row->'source_payload';
    IF (_source_payload->'mapped_fields') ? 'person_or_item' THEN
      RAISE EXCEPTION 'Dados pessoais de motorista não podem ser persistidos' USING ERRCODE='22023';
    END IF;
    _incoming_status := _row->>'row_status';
    _warnings := _row->'warnings';
    _record_key := NULLIF(left(COALESCE(_row->>'source_record_key',''),240),'');
    IF _incoming_status='rejected' THEN
      _final_status := 'rejected';
      _rejected := _rejected + 1;
    ELSIF EXISTS (
      SELECT 1
      FROM public.fleet_import_rows r
      JOIN public.fleet_import_batches prior_batch
        ON prior_batch.id=r.batch_id AND prior_batch.workspace_id=r.workspace_id
      WHERE r.workspace_id=_workspace_id
        AND prior_batch.source_id=_source_id
        AND r.row_fingerprint=_fingerprint
    ) THEN
      _final_status := 'duplicate';
      _rejected := _rejected + 1;
      _duplicates := _duplicates + 1;
      _warnings := _warnings || jsonb_build_array('Linha repetida num lote anterior ou no próprio relatório.');
    ELSE
      _final_status := 'pending';
    END IF;

    INSERT INTO public.fleet_import_rows(
      workspace_id,batch_id,source_row_number,source_record_key,row_fingerprint,
      source_payload,normalized_payload,mapping_status,row_status,warnings
    ) VALUES (
      _workspace_id,_batch_id,_line,_record_key,_fingerprint,
      _source_payload,'{}'::jsonb,'needs_review',_final_status,_warnings
    );
  END LOOP;

  UPDATE public.fleet_import_batches
  SET status=CASE WHEN _rejected>0 THEN 'partially_rejected' ELSE 'ready_for_review' END,
      accepted_rows=0,rejected_rows=_rejected,
      warnings=CASE WHEN _rejected>0
        THEN jsonb_build_array('Existem linhas rejeitadas ou duplicadas; consultar detalhe do lote.')
        ELSE '[]'::jsonb END
  WHERE id=_batch_id AND workspace_id=_workspace_id;

  INSERT INTO public.fleet_import_audit_events(
    workspace_id,batch_id,actor_id,action,file_sha256,metadata
  ) VALUES (
    _workspace_id,_batch_id,_actor_id,'batch_registered',_file_sha256,
    jsonb_build_object(
      'source_id',_source_id,'provider',_source.provider,'report_type',_provider_report_type,
      'file_name',_file_name,'file_size_bytes',_file_size_bytes,
      'total_rows',_total,'rejected_rows',_rejected,'duplicate_rows',_duplicates,
      'mapping_version',1,'original_file_stored',false
    )
  );

  RETURN jsonb_build_object(
    'duplicate_file',false,'batch_id',_batch_id,'total_rows',_total,
    'rejected_rows',_rejected,'duplicate_rows',_duplicates
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_fleet_register_import_batch(
  uuid,uuid,uuid,text,text,bigint,text,text,jsonb
) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_register_import_batch(
  uuid,uuid,uuid,text,text,bigint,text,text,jsonb
) TO service_role;

COMMENT ON TABLE public.fleet_import_audit_events IS
  'Auditoria append-only do registo de relatórios Fleet; não contém o CSV nem dados de motoristas.';
COMMENT ON FUNCTION public.fkt_fleet_register_import_batch(
  uuid,uuid,uuid,text,text,bigint,text,text,jsonb
) IS
  'Regista lotes e linhas de importação Fleet atomicamente; execução reservada a service_role após validação JWT e capacidades na Edge Function.';

COMMIT;

    OR NOT EXISTS (
      SELECT 1 FROM public.finance_assets fa
      WHERE fa.code=_declared_currency AND fa.asset_type='fiat' AND fa.is_active
    )
  ) THEN
    RAISE EXCEPTION 'Moeda declarada inválida ou não suportada pela Tesouraria' USING ERRCODE='22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.fkt_account_approvals aa
    WHERE aa.user_id=_actor_id AND aa.status IN ('pending','approved')
  ) OR NOT EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id=_workspace_id AND wm.user_id=_actor_id
  ) OR NOT EXISTS (
    SELECT 1 FROM public.workspace_modules wm
    WHERE wm.workspace_id=_workspace_id AND wm.module_slug='fleet' AND wm.is_active
  ) THEN
    RAISE EXCEPTION 'Conta, workspace ou módulo Fleet sem acesso' USING ERRCODE='42501';
  END IF;

  SELECT * INTO _source
  FROM public.fleet_sources
  WHERE id=_source_id AND workspace_id=_workspace_id
    AND status='active'
    AND provider IN ('uber_fleet_portal','bolt_fleet_portal')
  FOR SHARE;
  IF NOT FOUND OR _source.report_type IS DISTINCT FROM _provider_report_type THEN
    RAISE EXCEPTION 'Fonte inactiva, incompatível ou inexistente' USING ERRCODE='42501';
  END IF;

  -- Serialize imports per workspace so concurrent submissions cannot both
  -- pass the file/row duplicate checks.
  PERFORM pg_advisory_xact_lock(hashtextextended(_workspace_id::text,0));
  IF EXISTS (
    SELECT 1 FROM public.fleet_import_batches b
    WHERE b.workspace_id=_workspace_id AND b.file_sha256=_file_sha256
  ) THEN
    INSERT INTO public.fleet_import_audit_events(
      workspace_id,batch_id,actor_id,action,file_sha256,metadata
    ) VALUES (
      _workspace_id,NULL,_actor_id,'duplicate_file_rejected',_file_sha256,
      jsonb_build_object('source_id',_source_id,'file_name',_file_name,'file_size_bytes',_file_size_bytes)
    );
    RETURN jsonb_build_object('duplicate_file',true);
  END IF;

  INSERT INTO public.fleet_import_batches(
    workspace_id,source_id,provider_report_type,file_name,file_sha256,file_size_bytes,
    mapping_version,declared_currency,status,total_rows,accepted_rows,rejected_rows,created_by
  ) VALUES (
    _workspace_id,_source_id,_provider_report_type,_file_name,_file_sha256,_file_size_bytes,
    1,_declared_currency,'validating',jsonb_array_length(_rows),0,0,_actor_id
  ) RETURNING id INTO _batch_id;

  _total := jsonb_array_length(_rows);
  FOR _row IN SELECT value FROM jsonb_array_elements(_rows) AS rows(value)
  LOOP
    IF jsonb_typeof(_row)<>'object'
      OR COALESCE(_row->>'source_row_number','') !~ '^[1-9][0-9]*$'
      OR COALESCE(_row->>'row_fingerprint','') !~ '^[a-f0-9]{64}$'
      OR COALESCE(jsonb_typeof(_row->'source_payload'),'')<>'object'
      OR COALESCE(jsonb_typeof(_row->'warnings'),'')<>'array'
      OR COALESCE(_row->>'row_status','') NOT IN ('pending','rejected') THEN
      RAISE EXCEPTION 'Estrutura de linha inválida' USING ERRCODE='22023';
    END IF;
    _line := (_row->>'source_row_number')::integer;
    _fingerprint := _row->>'row_fingerprint';
    _source_payload := _row->'source_payload';
    IF (_source_payload->'mapped_fields') ? 'person_or_item' THEN
      RAISE EXCEPTION 'Dados pessoais de motorista não podem ser persistidos' USING ERRCODE='22023';
    END IF;
    _incoming_status := _row->>'row_status';
    _warnings := _row->'warnings';
    _record_key := NULLIF(left(COALESCE(_row->>'source_record_key',''),240),'');
    IF _incoming_status='rejected' THEN
      _final_status := 'rejected';
      _rejected := _rejected + 1;
    ELSIF EXISTS (
      SELECT 1
      FROM public.fleet_import_rows r
      JOIN public.fleet_import_batches prior_batch
        ON prior_batch.id=r.batch_id AND prior_batch.workspace_id=r.workspace_id
      WHERE r.workspace_id=_workspace_id
        AND prior_batch.source_id=_source_id
        AND r.row_fingerprint=_fingerprint
    ) THEN
      _final_status := 'duplicate';
      _rejected := _rejected + 1;
      _duplicates := _duplicates + 1;
      _warnings := _warnings || jsonb_build_array('Linha repetida num lote anterior ou no próprio relatório.');
    ELSE
      _final_status := 'pending';
    END IF;

    INSERT INTO public.fleet_import_rows(
      workspace_id,batch_id,source_row_number,source_record_key,row_fingerprint,
      source_payload,normalized_payload,mapping_status,row_status,warnings
    ) VALUES (
      _workspace_id,_batch_id,_line,_record_key,_fingerprint,
      _source_payload,'{}'::jsonb,'needs_review',_final_status,_warnings
    );
  END LOOP;

  UPDATE public.fleet_import_batches
  SET status=CASE WHEN _rejected>0 THEN 'partially_rejected' ELSE 'ready_for_review' END,
      accepted_rows=0,rejected_rows=_rejected,
      warnings=CASE WHEN _rejected>0
        THEN jsonb_build_array('Existem linhas rejeitadas ou duplicadas; consultar detalhe do lote.')
        ELSE '[]'::jsonb END
  WHERE id=_batch_id AND workspace_id=_workspace_id;

  INSERT INTO public.fleet_import_audit_events(
    workspace_id,batch_id,actor_id,action,file_sha256,metadata
  ) VALUES (
    _workspace_id,_batch_id,_actor_id,'batch_registered',_file_sha256,
    jsonb_build_object(
      'source_id',_source_id,'provider',_source.provider,'report_type',_provider_report_type,
      'file_name',_file_name,'file_size_bytes',_file_size_bytes,
      'total_rows',_total,'rejected_rows',_rejected,'duplicate_rows',_duplicates,
      'mapping_version',1,'original_file_stored',false
    )
  );

  RETURN jsonb_build_object(
    'duplicate_file',false,'batch_id',_batch_id,'total_rows',_total,
    'rejected_rows',_rejected,'duplicate_rows',_duplicates
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_fleet_register_import_batch(
  uuid,uuid,uuid,text,text,bigint,text,text,jsonb
) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_register_import_batch(
  uuid,uuid,uuid,text,text,bigint,text,text,jsonb
) TO service_role;

COMMENT ON TABLE public.fleet_import_audit_events IS
  'Auditoria append-only do registo de relatórios Fleet; não contém o CSV nem dados de motoristas.';
COMMENT ON FUNCTION public.fkt_fleet_register_import_batch(
  uuid,uuid,uuid,text,text,bigint,text,text,jsonb
) IS
  'Regista lotes e linhas de importação Fleet atomicamente; execução reservada a service_role após validação JWT e capacidades na Edge Function.';

COMMIT;
