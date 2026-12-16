BEGIN;

-- A settlement links one effective cash movement to one receivable/payable.
-- Multiple settlements per item are allowed; one transaction belongs to one allocation.
CREATE TABLE public.finance_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  item_id uuid NOT NULL,
  transaction_id uuid NOT NULL,
  amount numeric(38,8) NOT NULL CHECK (amount > 0),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT finance_allocations_item_workspace_fk
    FOREIGN KEY(item_id,workspace_id)
    REFERENCES public.finance_items(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT finance_allocations_transaction_workspace_fk
    FOREIGN KEY(transaction_id,workspace_id)
    REFERENCES public.finance_transactions(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT finance_allocations_transaction_unique UNIQUE(transaction_id),
  CONSTRAINT finance_allocations_id_workspace_unique UNIQUE(id,workspace_id)
);

CREATE INDEX finance_allocations_item_idx
  ON public.finance_allocations(workspace_id,item_id);

ALTER TABLE public.finance_allocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.finance_allocations FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.finance_allocations TO authenticated;
CREATE POLICY finance_allocations_select ON public.finance_allocations
  FOR SELECT TO authenticated
  USING (private.finance_has_capability(workspace_id,'view_finance'));

CREATE TRIGGER finance_allocations_audit
AFTER INSERT OR UPDATE OR DELETE ON public.finance_allocations
FOR EACH ROW EXECUTE FUNCTION private.finance_write_audit_event();

CREATE OR REPLACE FUNCTION public.fkt_finance_settle_item(
  _workspace_id uuid,
  _item_id uuid,
  _account_id uuid,
  _amount numeric,
  _transaction_date date,
  _description text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE
  _item public.finance_items%ROWTYPE;
  _account public.finance_accounts%ROWTYPE;
  _allocated numeric(38,8);
  _transaction_id uuid;
  _movement_type text;
BEGIN
  IF NOT private.finance_has_capability(_workspace_id,'manage_transactions')
    OR NOT private.finance_has_capability(_workspace_id,'manage_items') THEN
    RAISE EXCEPTION 'Sem autorização para liquidar compromissos neste workspace'
      USING ERRCODE='42501';
  END IF;
  IF _amount IS NULL OR _amount <= 0 OR _transaction_date IS NULL THEN
    RAISE EXCEPTION 'Montante e data de liquidação inválidos' USING ERRCODE='22023';
  END IF;

  SELECT * INTO _item
  FROM public.finance_items
  WHERE id=_item_id AND workspace_id=_workspace_id
  FOR UPDATE;
  IF NOT FOUND OR _item.status <> 'open' THEN
    RAISE EXCEPTION 'Compromisso inexistente, cancelado ou indisponível'
      USING ERRCODE='22023';
  END IF;

  SELECT * INTO _account
  FROM public.finance_accounts
  WHERE id=_account_id AND workspace_id=_workspace_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A conta selecionada não existe, não está ativa ou não pertence ao workspace'
      USING ERRCODE='22023';
  END IF;
  IF _account.asset_code <> _item.asset_code THEN
    RAISE EXCEPTION 'A conta e o compromisso têm de usar o mesmo ativo'
      USING ERRCODE='22023';
  END IF;

  SELECT COALESCE(sum(amount),0) INTO _allocated
  FROM public.finance_allocations
  WHERE workspace_id=_workspace_id AND item_id=_item_id;
  IF _allocated + _amount > _item.amount THEN
    RAISE EXCEPTION 'A liquidação excede o valor ainda em aberto (%).', (_item.amount-_allocated)
      USING ERRCODE='22023';
  END IF;

  _movement_type := CASE WHEN _item.item_type='receivable' THEN 'income' ELSE 'expense' END;
  _transaction_id := gen_random_uuid();

  INSERT INTO public.finance_transactions(
    id,workspace_id,account_id,item_id,transaction_type,description,
    transaction_date,asset_code,amount,created_by
  ) VALUES (
    _transaction_id,_workspace_id,_account_id,_item_id,_movement_type,
    COALESCE(NULLIF(btrim(_description),''),_item.description),
    _transaction_date,_item.asset_code,_amount,(SELECT auth.uid())
  );

  INSERT INTO public.finance_allocations(
    workspace_id,item_id,transaction_id,amount,created_by
  ) VALUES (
    _workspace_id,_item_id,_transaction_id,_amount,(SELECT auth.uid())
  );

  RETURN _transaction_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_finance_settle_item(uuid,uuid,uuid,numeric,date,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_finance_settle_item(uuid,uuid,uuid,numeric,date,text)
  TO authenticated;

COMMENT ON TABLE public.finance_allocations IS
  'Aloca liquidações parciais ou totais de compromissos a movimentos efetivos de tesouraria.';
COMMENT ON FUNCTION public.fkt_finance_settle_item(uuid,uuid,uuid,numeric,date,text) IS
  'Regista atomicamente um recebimento/pagamento e a sua alocação a um compromisso, sem permitir sobreliquidação.';

COMMIT;
