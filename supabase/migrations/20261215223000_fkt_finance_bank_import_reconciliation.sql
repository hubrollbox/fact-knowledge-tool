BEGIN;

CREATE TABLE public.finance_import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  account_id uuid NOT NULL,
  source_file_name text NOT NULL CHECK (char_length(btrim(source_file_name)) BETWEEN 1 AND 180),
  status text NOT NULL DEFAULT 'staged' CHECK (status IN ('staged','confirmed','cancelled')),
  total_rows integer NOT NULL CHECK (total_rows BETWEEN 1 AND 1000),
  invalid_rows integer NOT NULL DEFAULT 0 CHECK (invalid_rows BETWEEN 0 AND 1000),
  imported_rows integer NOT NULL DEFAULT 0 CHECK (imported_rows BETWEEN 0 AND 1000),
  duplicate_rows integer NOT NULL DEFAULT 0 CHECK (duplicate_rows BETWEEN 0 AND 1000),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  confirmed_at timestamptz,
  CONSTRAINT finance_import_batches_account_workspace_fk
    FOREIGN KEY(account_id,workspace_id) REFERENCES public.finance_accounts(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT finance_import_batches_id_workspace_unique UNIQUE(id,workspace_id)
);
CREATE INDEX finance_import_batches_workspace_created_idx
  ON public.finance_import_batches(workspace_id,created_at DESC);

CREATE TABLE public.finance_import_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  batch_id uuid NOT NULL,
  account_id uuid NOT NULL,
  row_number integer NOT NULL CHECK (row_number > 0),
  transaction_date date NOT NULL,
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 240),
  transaction_type text NOT NULL CHECK (transaction_type IN ('income','expense')),
  amount numeric(38,8) NOT NULL CHECK (amount > 0),
  external_reference text CHECK (external_reference IS NULL OR char_length(external_reference) <= 180),
  fingerprint text NOT NULL CHECK (fingerprint ~ '^[a-f0-9]{32}$'),
  status text NOT NULL DEFAULT 'ready' CHECK (status IN ('ready','duplicate','imported','ignored')),
  transaction_id uuid,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT finance_import_rows_batch_workspace_fk
    FOREIGN KEY(batch_id,workspace_id) REFERENCES public.finance_import_batches(id,workspace_id) ON DELETE CASCADE,
  CONSTRAINT finance_import_rows_account_workspace_fk
    FOREIGN KEY(account_id,workspace_id) REFERENCES public.finance_accounts(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT finance_import_rows_transaction_workspace_fk
    FOREIGN KEY(transaction_id,workspace_id) REFERENCES public.finance_transactions(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT finance_import_rows_batch_line_unique UNIQUE(batch_id,row_number),
  CONSTRAINT finance_import_rows_id_workspace_unique UNIQUE(id,workspace_id),
  CONSTRAINT finance_import_rows_imported_transaction_unique UNIQUE(transaction_id)
);
CREATE INDEX finance_import_rows_batch_status_idx
  ON public.finance_import_rows(batch_id,status,row_number);
CREATE UNIQUE INDEX finance_import_rows_imported_fingerprint_unique
  ON public.finance_import_rows(workspace_id,account_id,fingerprint)
  WHERE status='imported' AND external_reference IS NOT NULL;

ALTER TABLE public.finance_import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_import_rows ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.finance_import_batches,public.finance_import_rows FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.finance_import_batches,public.finance_import_rows TO authenticated;
CREATE POLICY finance_import_batches_select ON public.finance_import_batches
  FOR SELECT TO authenticated USING (private.finance_has_capability(workspace_id,'view_finance'));
CREATE POLICY finance_import_rows_select ON public.finance_import_rows
  FOR SELECT TO authenticated USING (private.finance_has_capability(workspace_id,'view_finance'));

CREATE TRIGGER finance_import_batches_audit
AFTER INSERT OR UPDATE OR DELETE ON public.finance_import_batches
FOR EACH ROW EXECUTE FUNCTION private.finance_write_audit_event();
CREATE TRIGGER finance_import_rows_audit
AFTER INSERT OR UPDATE OR DELETE ON public.finance_import_rows
FOR EACH ROW EXECUTE FUNCTION private.finance_write_audit_event();

CREATE OR REPLACE FUNCTION public.fkt_finance_bank_permissions(_workspace_id uuid)
RETURNS TABLE(can_import boolean,can_reconcile boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $function$
  SELECT private.finance_has_capability(_workspace_id,'manage_imports')
           AND private.finance_has_capability(_workspace_id,'view_finance'),
         private.finance_has_capability(_workspace_id,'reconcile_transactions')
           AND private.finance_has_capability(_workspace_id,'view_finance');
$function$;
REVOKE ALL ON FUNCTION public.fkt_finance_bank_permissions(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_finance_bank_permissions(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_finance_stage_import(
  _workspace_id uuid,
  _account_id uuid,
  _source_file_name text,
  _rows jsonb,
  _invalid_rows integer DEFAULT 0
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE
  _batch_id uuid;
  _row jsonb;
  _row_number integer;
  _date date;
  _description text;
  _type text;
  _amount numeric;
  _reference text;
  _fingerprint text;
  _status text;
  _count integer;
  _asset text;
  _places integer;
BEGIN
  IF NOT private.finance_has_capability(_workspace_id,'manage_imports')
    OR NOT private.finance_has_capability(_workspace_id,'view_finance') THEN
    RAISE EXCEPTION 'Sem autorização para consultar Finance e importar extratos neste workspace' USING ERRCODE='42501';
  END IF;
  IF _source_file_name IS NULL OR char_length(btrim(_source_file_name)) NOT BETWEEN 1 AND 180
    OR _rows IS NULL OR jsonb_typeof(_rows)<>'array'
    OR jsonb_array_length(_rows) NOT BETWEEN 1 AND 1000
    OR COALESCE(_invalid_rows,0) NOT BETWEEN 0 AND 1000
    OR jsonb_array_length(_rows)+COALESCE(_invalid_rows,0)>1000 THEN
    RAISE EXCEPTION 'Lote de importação inválido ou fora dos limites (1 a 1000 linhas válidas)' USING ERRCODE='22023';
  END IF;
  SELECT a.asset_code,fa.decimal_places INTO _asset,_places
  FROM public.finance_accounts a JOIN public.finance_assets fa ON fa.code=a.asset_code
  WHERE a.id=_account_id AND a.workspace_id=_workspace_id AND a.is_active AND fa.is_active;
  IF _asset IS NULL THEN
    RAISE EXCEPTION 'A conta seleccionada não existe, não está activa ou não pertence ao workspace' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.finance_import_batches(
    workspace_id,account_id,source_file_name,total_rows,invalid_rows,created_by
  ) VALUES (
    _workspace_id,_account_id,btrim(_source_file_name),
    jsonb_array_length(_rows)+COALESCE(_invalid_rows,0),COALESCE(_invalid_rows,0),(SELECT auth.uid())
  ) RETURNING id INTO _batch_id;

  FOR _row IN SELECT value FROM jsonb_array_elements(_rows)
  LOOP
    BEGIN
      _row_number:=(_row->>'row_number')::integer;
      _date:=(_row->>'transaction_date')::date;
      _description:=btrim(_row->>'description');
      _type:=_row->>'transaction_type';
      _amount:=(_row->>'amount')::numeric;
      _reference:=NULLIF(btrim(_row->>'external_reference'),'');
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'Linha de importação com campos inválidos' USING ERRCODE='22023';
    END;
    IF _row_number IS NULL OR _row_number<1 OR _date IS NULL
      OR _description IS NULL OR char_length(_description) NOT BETWEEN 1 AND 240
      OR _type IS NULL OR _type NOT IN ('income','expense') OR _amount IS NULL OR _amount<=0
      OR _amount<>trunc(_amount,_places)
      OR (_reference IS NOT NULL AND char_length(_reference)>180) THEN
      RAISE EXCEPTION 'Uma linha de importação contém data, descrição, tipo, valor ou referência inválidos' USING ERRCODE='22023';
    END IF;
    _fingerprint:=md5(jsonb_build_array(_account_id::text,_date::text,_type,
      to_char(_amount,'FM99999999999999999999999999999999999990.00000000'),
      lower(_description),COALESCE(lower(_reference),''))::text);
    _status:=CASE WHEN _reference IS NOT NULL AND (EXISTS (
      SELECT 1 FROM public.finance_import_rows ir
      WHERE ir.workspace_id=_workspace_id AND ir.account_id=_account_id
        AND ir.fingerprint=_fingerprint AND ir.status='imported' AND ir.external_reference IS NOT NULL
    ) OR EXISTS (
      SELECT 1 FROM public.finance_import_rows ir
      WHERE ir.batch_id=_batch_id AND ir.fingerprint=_fingerprint AND ir.external_reference IS NOT NULL
    )) THEN 'duplicate' ELSE 'ready' END;
    INSERT INTO public.finance_import_rows(
      workspace_id,batch_id,account_id,row_number,transaction_date,description,
      transaction_type,amount,external_reference,fingerprint,status
    ) VALUES (
      _workspace_id,_batch_id,_account_id,_row_number,_date,_description,
      _type,_amount,_reference,_fingerprint,_status
    );
  END LOOP;

  UPDATE public.finance_import_batches b
  SET duplicate_rows=(SELECT count(*)::integer FROM public.finance_import_rows r
    WHERE r.batch_id=_batch_id AND r.status='duplicate')
  WHERE b.id=_batch_id;
  RETURN _batch_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_finance_stage_import(uuid,uuid,text,jsonb,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_finance_stage_import(uuid,uuid,text,jsonb,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_finance_confirm_import(_workspace_id uuid,_batch_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE
  _batch public.finance_import_batches%ROWTYPE;
  _row public.finance_import_rows%ROWTYPE;
  _transaction_id uuid;
  _imported integer:=0;
  _duplicates integer:=0;
  _asset text;
BEGIN
  IF NOT private.finance_has_capability(_workspace_id,'manage_imports')
    OR NOT private.finance_has_capability(_workspace_id,'view_finance') THEN
    RAISE EXCEPTION 'Sem autorização para consultar Finance e confirmar importações neste workspace' USING ERRCODE='42501';
  END IF;
  SELECT * INTO _batch FROM public.finance_import_batches
  WHERE id=_batch_id AND workspace_id=_workspace_id FOR UPDATE;
  IF NOT FOUND OR _batch.status<>'staged' THEN
    RAISE EXCEPTION 'Lote inexistente ou já processado' USING ERRCODE='22023';
  END IF;
  SELECT asset_code INTO _asset FROM public.finance_accounts
    WHERE id=_batch.account_id AND workspace_id=_workspace_id AND is_active FOR SHARE;
  IF _asset IS NULL THEN
    RAISE EXCEPTION 'A conta do lote já não existe ou está inactiva' USING ERRCODE='22023';
  END IF;

  FOR _row IN SELECT * FROM public.finance_import_rows
    WHERE batch_id=_batch_id AND workspace_id=_workspace_id AND status='ready'
    ORDER BY row_number FOR UPDATE
  LOOP
    IF EXISTS (
      SELECT 1 FROM public.finance_import_rows prior
      WHERE prior.workspace_id=_workspace_id AND prior.account_id=_batch.account_id
        AND prior.fingerprint=_row.fingerprint AND prior.status='imported' AND prior.external_reference IS NOT NULL
        AND _row.external_reference IS NOT NULL
    ) THEN
      UPDATE public.finance_import_rows SET status='duplicate' WHERE id=_row.id;
      _duplicates:=_duplicates+1;
    ELSE
      BEGIN
        _transaction_id:=gen_random_uuid();
        INSERT INTO public.finance_transactions(
          id,workspace_id,account_id,transaction_type,description,transaction_date,
          asset_code,amount,external_reference,created_by
        ) VALUES (
          _transaction_id,_workspace_id,_batch.account_id,_row.transaction_type,_row.description,
          _row.transaction_date,_asset,
          _row.amount,_row.external_reference,(SELECT auth.uid())
        );
        UPDATE public.finance_import_rows
        SET status='imported',transaction_id=_transaction_id
        WHERE id=_row.id;
        _imported:=_imported+1;
      EXCEPTION WHEN unique_violation THEN
        UPDATE public.finance_import_rows SET status='duplicate' WHERE id=_row.id;
        _duplicates:=_duplicates+1;
      END;
    END IF;
  END LOOP;

  UPDATE public.finance_import_batches SET status='confirmed',confirmed_at=clock_timestamp(),
    imported_rows=_imported,duplicate_rows=duplicate_rows+_duplicates
  WHERE id=_batch_id;
  RETURN jsonb_build_object('imported',_imported,'duplicates',_batch.duplicate_rows+_duplicates,
    'invalid',_batch.invalid_rows,'batch_id',_batch_id);
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_finance_confirm_import(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_finance_confirm_import(uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_finance_cancel_import(_workspace_id uuid,_batch_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE _batch public.finance_import_batches%ROWTYPE;
BEGIN
  IF NOT private.finance_has_capability(_workspace_id,'manage_imports')
    OR NOT private.finance_has_capability(_workspace_id,'view_finance') THEN
    RAISE EXCEPTION 'Sem autorização para consultar Finance e cancelar importações neste workspace' USING ERRCODE='42501';
  END IF;
  SELECT * INTO _batch FROM public.finance_import_batches
  WHERE id=_batch_id AND workspace_id=_workspace_id FOR UPDATE;
  IF NOT FOUND OR _batch.status<>'staged' THEN
    RAISE EXCEPTION 'Lote inexistente ou já processado' USING ERRCODE='22023';
  END IF;
  UPDATE public.finance_import_rows SET status='ignored'
  WHERE batch_id=_batch_id AND workspace_id=_workspace_id AND status IN ('ready','duplicate');
  UPDATE public.finance_import_batches SET status='cancelled'
  WHERE id=_batch_id AND workspace_id=_workspace_id;
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_finance_cancel_import(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_finance_cancel_import(uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_finance_reconcile_transaction(
  _workspace_id uuid,_transaction_id uuid,_item_id uuid,_amount numeric
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE
  _transaction public.finance_transactions%ROWTYPE;
  _item public.finance_items%ROWTYPE;
  _allocated numeric;
  _allocation_id uuid;
  _places integer;
BEGIN
  IF NOT private.finance_has_capability(_workspace_id,'reconcile_transactions')
    OR NOT private.finance_has_capability(_workspace_id,'view_finance') THEN
    RAISE EXCEPTION 'Sem autorização para consultar Finance e reconciliar movimentos neste workspace' USING ERRCODE='42501';
  END IF;
  IF _amount IS NULL OR _amount<=0 THEN
    RAISE EXCEPTION 'O montante de reconciliação tem de ser positivo' USING ERRCODE='22023';
  END IF;
  SELECT * INTO _transaction FROM public.finance_transactions
  WHERE id=_transaction_id AND workspace_id=_workspace_id FOR UPDATE;
  IF NOT FOUND OR _transaction.transaction_type NOT IN ('income','expense') THEN
    RAISE EXCEPTION 'Movimento inexistente ou não reconciliável' USING ERRCODE='22023';
  END IF;
  IF _transaction.item_id IS NOT NULL OR EXISTS (
    SELECT 1 FROM public.finance_allocations WHERE transaction_id=_transaction_id
  ) THEN
    RAISE EXCEPTION 'O movimento já está associado a um compromisso' USING ERRCODE='23505';
  END IF;
  SELECT * INTO _item FROM public.finance_items
  WHERE id=_item_id AND workspace_id=_workspace_id FOR UPDATE;
  IF NOT FOUND OR _item.status<>'open' THEN
    RAISE EXCEPTION 'Compromisso inexistente, cancelado ou indisponível' USING ERRCODE='22023';
  END IF;
  IF _transaction.asset_code<>_item.asset_code
    OR (_transaction.transaction_type='income' AND _item.item_type<>'receivable')
    OR (_transaction.transaction_type='expense' AND _item.item_type<>'payable') THEN
    RAISE EXCEPTION 'O tipo de movimento e o activo têm de corresponder ao compromisso' USING ERRCODE='22023';
  END IF;
  SELECT decimal_places INTO _places FROM public.finance_assets
  WHERE code=_transaction.asset_code AND is_active;
  IF _places IS NULL OR _amount<>trunc(_amount,_places) THEN
    RAISE EXCEPTION 'A reconciliação excede a precisão permitida para o activo' USING ERRCODE='22023';
  END IF;
  IF _amount>_transaction.amount THEN
    RAISE EXCEPTION 'A reconciliação não pode exceder o montante do movimento' USING ERRCODE='22023';
  END IF;
  SELECT COALESCE(sum(amount),0) INTO _allocated FROM public.finance_allocations
  WHERE workspace_id=_workspace_id AND item_id=_item_id;
  IF _allocated+_amount>_item.amount THEN
    RAISE EXCEPTION 'A reconciliação excede o saldo em aberto do compromisso' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.finance_allocations(workspace_id,item_id,transaction_id,amount,created_by)
  VALUES (_workspace_id,_item_id,_transaction_id,_amount,(SELECT auth.uid()))
  RETURNING id INTO _allocation_id;
  UPDATE public.finance_transactions SET item_id=_item_id WHERE id=_transaction_id;
  RETURN _allocation_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_finance_reconcile_transaction(uuid,uuid,uuid,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_finance_reconcile_transaction(uuid,uuid,uuid,numeric) TO authenticated;

COMMENT ON TABLE public.finance_import_batches IS
  'Lotes de importação manual de extratos; guarda metadados e contagens, não o ficheiro original.';
COMMENT ON TABLE public.finance_import_rows IS
  'Linhas normalizadas de extratos com fingerprint de deduplicação e estado de confirmação.';
COMMENT ON FUNCTION public.fkt_finance_stage_import(uuid,uuid,text,jsonb,integer) IS
  'Valida e guarda linhas normalizadas de um CSV para revisão antes de criar movimentos.';
COMMENT ON FUNCTION public.fkt_finance_confirm_import(uuid,uuid) IS
  'Confirma um lote staged de forma idempotente, cria movimentos e ignora fingerprints já importados.';
COMMENT ON FUNCTION public.fkt_finance_reconcile_transaction(uuid,uuid,uuid,numeric) IS
  'Liga um movimento bancário existente a um compromisso após confirmação humana e validação de limites.';

COMMIT;
