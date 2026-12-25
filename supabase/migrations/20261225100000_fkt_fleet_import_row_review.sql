BEGIN;

ALTER TABLE public.fleet_import_audit_events
  DROP CONSTRAINT fleet_import_audit_events_action_check;
ALTER TABLE public.fleet_import_audit_events
  ADD CONSTRAINT fleet_import_audit_events_action_check
  CHECK (action IN (
    'batch_registered',
    'duplicate_file_rejected',
    'row_accepted',
    'row_rejected'
  ));

CREATE OR REPLACE FUNCTION public.fkt_fleet_review_import_row(
  _workspace_id uuid,
  _batch_id uuid,
  _row_id uuid,
  _decision text,
  _reason text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor_id uuid := auth.uid();
  _batch public.fleet_import_batches%ROWTYPE;
  _row public.fleet_import_rows%ROWTYPE;
  _accepted integer;
  _rejected integer;
  _pending integer;
  _status text;
  _clean_reason text := NULLIF(btrim(_reason), '');
BEGIN
  IF _actor_id IS NULL THEN
    RAISE EXCEPTION 'Sessão inválida' USING ERRCODE='42501';
  END IF;
  IF _workspace_id IS NULL OR _batch_id IS NULL OR _row_id IS NULL
    OR _decision IS NULL OR _decision NOT IN ('accept','reject') THEN
    RAISE EXCEPTION 'Decisão ou identificadores inválidos' USING ERRCODE='22023';
  END IF;
  IF NOT private.fleet_has_capability(_workspace_id,'manage_fleet')
    OR NOT private.fleet_has_capability(_workspace_id,'view_economics') THEN
    RAISE EXCEPTION 'Sem permissões para rever importações financeiras Fleet' USING ERRCODE='42501';
  END IF;
  IF _decision='reject' AND (_clean_reason IS NULL OR char_length(_clean_reason)>1000) THEN
    RAISE EXCEPTION 'A rejeição exige um motivo com até 1.000 caracteres' USING ERRCODE='22023';
  END IF;
  IF _decision='accept' AND _clean_reason IS NOT NULL AND char_length(_clean_reason)>1000 THEN
    RAISE EXCEPTION 'A nota excede 1.000 caracteres' USING ERRCODE='22023';
  END IF;

  SELECT * INTO _batch
  FROM public.fleet_import_batches
  WHERE id=_batch_id AND workspace_id=_workspace_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lote não encontrado neste workspace' USING ERRCODE='P0002';
  END IF;

  SELECT * INTO _row
  FROM public.fleet_import_rows
  WHERE id=_row_id AND batch_id=_batch_id AND workspace_id=_workspace_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Linha não encontrada neste lote' USING ERRCODE='P0002';
  END IF;
  IF _row.row_status <> 'pending' THEN
    RAISE EXCEPTION 'A linha já foi decidida ou não está disponível para revisão' USING ERRCODE='55000';
  END IF;

  UPDATE public.fleet_import_rows
  SET row_status=CASE WHEN _decision='accept' THEN 'accepted' ELSE 'rejected' END,
      warnings=CASE
        WHEN _decision='reject' THEN warnings || jsonb_build_array('Rejeitada pelo utilizador: ' || _clean_reason)
        WHEN _clean_reason IS NOT NULL THEN warnings || jsonb_build_array('Nota de revisão: ' || _clean_reason)
        ELSE warnings
      END
  WHERE id=_row_id AND batch_id=_batch_id AND workspace_id=_workspace_id;

  SELECT
    count(*) FILTER (WHERE row_status='accepted')::integer,
    count(*) FILTER (WHERE row_status IN ('rejected','duplicate'))::integer,
    count(*) FILTER (WHERE row_status='pending')::integer
  INTO _accepted,_rejected,_pending
  FROM public.fleet_import_rows
  WHERE batch_id=_batch_id AND workspace_id=_workspace_id;

  _status := CASE
    WHEN _pending>0 AND _rejected>0 THEN 'partially_rejected'
    WHEN _pending>0 THEN 'ready_for_review'
    WHEN _accepted>0 THEN 'confirmed'
    ELSE 'rejected'
  END;

  UPDATE public.fleet_import_batches
  SET accepted_rows=_accepted,rejected_rows=_rejected,status=_status
  WHERE id=_batch_id AND workspace_id=_workspace_id;

  INSERT INTO public.fleet_import_audit_events(
    workspace_id,batch_id,actor_id,action,file_sha256,metadata
  ) VALUES (
    _workspace_id,_batch_id,_actor_id,
    CASE WHEN _decision='accept' THEN 'row_accepted' ELSE 'row_rejected' END,
    _batch.file_sha256,
    jsonb_build_object(
      'row_id',_row_id,
      'source_row_number',_row.source_row_number,
      'decision',_decision,
      'reason',_clean_reason,
      'previous_status',_row.row_status,
      'new_status',CASE WHEN _decision='accept' THEN 'accepted' ELSE 'rejected' END
    )
  );

  RETURN jsonb_build_object(
    'row_id',_row_id,
    'decision',_decision,
    'accepted_rows',_accepted,
    'rejected_rows',_rejected,
    'pending_rows',_pending,
    'batch_status',_status
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_fleet_review_import_row(uuid,uuid,uuid,text,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_review_import_row(uuid,uuid,uuid,text,text)
  TO authenticated;

COMMENT ON FUNCTION public.fkt_fleet_review_import_row(uuid,uuid,uuid,text,text) IS
  'Regista uma decisão humana única sobre uma linha de importação Fleet, actualiza o lote e acrescenta auditoria na mesma transacção. Não cria movimentos de Tesouraria.';

COMMIT;
