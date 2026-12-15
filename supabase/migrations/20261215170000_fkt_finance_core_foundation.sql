BEGIN;

-- Finance capabilities are deliberately independent from generic workspace
-- roles and from the Global Admin bypass used by some platform helpers.
CREATE TABLE private.finance_member_capabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL,
  capability text NOT NULL CHECK (capability IN (
    'view_finance','manage_items','manage_transactions',
    'reconcile_transactions','manage_accounts','manage_imports'
  )),
  granted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoked_at timestamptz,
  note text,
  CONSTRAINT finance_member_capabilities_membership_fkey
    FOREIGN KEY (workspace_id,user_id)
    REFERENCES public.workspace_members(workspace_id,user_id) ON DELETE CASCADE,
  CONSTRAINT finance_member_capabilities_revocation_pair_check
    CHECK ((revoked_at IS NULL AND revoked_by IS NULL) OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL)),
  CONSTRAINT finance_member_capabilities_note_length_check
    CHECK (note IS NULL OR char_length(note) <= 1000)
);
CREATE UNIQUE INDEX finance_member_capabilities_active_unique
  ON private.finance_member_capabilities(workspace_id,user_id,capability)
  WHERE revoked_at IS NULL;
CREATE INDEX finance_member_capabilities_workspace_user_idx
  ON private.finance_member_capabilities(workspace_id,user_id);
ALTER TABLE private.finance_member_capabilities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.finance_member_capabilities FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.finance_has_capability(_workspace_id uuid,_capability text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.fkt_account_approvals aa
      WHERE aa.user_id=(SELECT auth.uid()) AND aa.status='approved'
    )
    AND _workspace_id IS NOT NULL
    AND _capability IN ('view_finance','manage_items','manage_transactions',
      'reconcile_transactions','manage_accounts','manage_imports','manage_settings')
    AND (
      private.workspace_is_owner(_workspace_id)
      OR (
        _capability <> 'manage_settings'
        AND EXISTS (
          SELECT 1 FROM public.workspace_members wm
          JOIN private.finance_member_capabilities fc
            ON fc.workspace_id=wm.workspace_id AND fc.user_id=wm.user_id
          WHERE wm.workspace_id=_workspace_id AND wm.user_id=(SELECT auth.uid())
            AND fc.capability=_capability AND fc.revoked_at IS NULL
        )
      )
    );
$function$;
REVOKE ALL ON FUNCTION private.finance_has_capability(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.finance_has_capability(uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_finance_grant_capability(
  _workspace_id uuid,_user_id uuid,_capability text,_note text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE _grant_id uuid;
BEGIN
  IF (SELECT auth.uid()) IS NULL
    OR NOT EXISTS (SELECT 1 FROM public.fkt_account_approvals aa
      WHERE aa.user_id=(SELECT auth.uid()) AND aa.status='approved')
    OR NOT private.workspace_is_owner(_workspace_id) THEN
    RAISE EXCEPTION 'Apenas o Owner pode conceder permissões Finance' USING ERRCODE='42501';
  END IF;
  IF _capability IS NULL OR _capability NOT IN ('view_finance','manage_items',
    'manage_transactions','reconcile_transactions','manage_accounts','manage_imports') THEN
    RAISE EXCEPTION 'Capacidade Finance inválida ou reservada ao Owner' USING ERRCODE='22023';
  END IF;
  IF _note IS NOT NULL AND char_length(_note)>1000 THEN
    RAISE EXCEPTION 'A nota não pode exceder 1000 caracteres' USING ERRCODE='22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id=_workspace_id AND wm.user_id=_user_id) THEN
    RAISE EXCEPTION 'O utilizador tem de ser membro do workspace' USING ERRCODE='23503';
  END IF;
  IF EXISTS (SELECT 1 FROM private.finance_member_capabilities fc
    WHERE fc.workspace_id=_workspace_id AND fc.user_id=_user_id
      AND fc.capability=_capability AND fc.revoked_at IS NULL) THEN
    RAISE EXCEPTION 'A capacidade já está concedida' USING ERRCODE='23505';
  END IF;
  INSERT INTO private.finance_member_capabilities(workspace_id,user_id,capability,granted_by,note)
  VALUES (_workspace_id,_user_id,_capability,(SELECT auth.uid()),NULLIF(btrim(_note),''))
  RETURNING id INTO _grant_id;
  RETURN _grant_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_finance_revoke_capability(
  _workspace_id uuid,_user_id uuid,_capability text
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE _affected integer;
BEGIN
  IF (SELECT auth.uid()) IS NULL
    OR NOT EXISTS (SELECT 1 FROM public.fkt_account_approvals aa
      WHERE aa.user_id=(SELECT auth.uid()) AND aa.status='approved')
    OR NOT private.workspace_is_owner(_workspace_id) THEN
    RAISE EXCEPTION 'Apenas o Owner pode revogar permissões Finance' USING ERRCODE='42501';
  END IF;
  UPDATE private.finance_member_capabilities
  SET revoked_at=clock_timestamp(),revoked_by=(SELECT auth.uid())
  WHERE workspace_id=_workspace_id AND user_id=_user_id
    AND capability=_capability AND revoked_at IS NULL;
  GET DIAGNOSTICS _affected=ROW_COUNT;
  RETURN _affected=1;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_finance_grant_capability(uuid,uuid,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fkt_finance_revoke_capability(uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_finance_grant_capability(uuid,uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_finance_revoke_capability(uuid,uuid,text) TO authenticated;

-- V1 asset catalogue: common ISO 4217 fiat currencies and Bitcoin only.
CREATE TABLE public.finance_assets (
  code text PRIMARY KEY CHECK (code ~ '^[A-Z]{3}$' OR code='BTC'),
  asset_type text NOT NULL CHECK (asset_type IN ('fiat','crypto')),
  decimal_places smallint NOT NULL CHECK (decimal_places BETWEEN 0 AND 8),
  is_active boolean NOT NULL DEFAULT true,
  CONSTRAINT finance_assets_btc_type_check CHECK ((code='BTC' AND asset_type='crypto' AND decimal_places=8)
    OR (code<>'BTC' AND asset_type='fiat'))
);
INSERT INTO public.finance_assets(code,asset_type,decimal_places) VALUES
 ('EUR','fiat',2),('USD','fiat',2),('GBP','fiat',2),('CHF','fiat',2),
 ('CAD','fiat',2),('AUD','fiat',2),('JPY','fiat',0),('BTC','crypto',8);
ALTER TABLE public.finance_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.finance_assets FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.finance_assets TO authenticated;
CREATE POLICY finance_assets_read_active ON public.finance_assets
  FOR SELECT TO authenticated USING (is_active);

CREATE TABLE public.finance_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  account_type text NOT NULL CHECK (account_type IN ('bank','cash','other')),
  asset_code text NOT NULL REFERENCES public.finance_assets(code) ON DELETE RESTRICT,
  opening_balance numeric(38,8) NOT NULL DEFAULT 0,
  opening_balance_date date NOT NULL DEFAULT CURRENT_DATE,
  bank_name text,
  account_reference_masked text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_accounts_id_workspace_unique UNIQUE(id,workspace_id)
);

CREATE TABLE public.finance_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('receivable','payable')),
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 240),
  entity_id uuid,
  project_id uuid,
  asset_code text NOT NULL REFERENCES public.finance_assets(code) ON DELETE RESTRICT,
  amount numeric(38,8) NOT NULL CHECK (amount>0),
  issue_date date,
  due_date date,
  document_reference text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','cancelled')),
  notes text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_items_id_workspace_unique UNIQUE(id,workspace_id),
  CONSTRAINT finance_items_entity_workspace_fk FOREIGN KEY(entity_id,workspace_id)
    REFERENCES public.core_entities(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT finance_items_project_workspace_fk FOREIGN KEY(project_id,workspace_id)
    REFERENCES public.core_projects(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT finance_items_dates_check CHECK (issue_date IS NULL OR due_date IS NULL OR due_date>=issue_date)
);

CREATE TABLE public.finance_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  account_id uuid NOT NULL,
  item_id uuid,
  transaction_type text NOT NULL CHECK (transaction_type IN ('income','expense','transfer_in','transfer_out','adjustment')),
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 240),
  transaction_date date NOT NULL,
  asset_code text NOT NULL REFERENCES public.finance_assets(code) ON DELETE RESTRICT,
  amount numeric(38,8) NOT NULL CHECK (amount>0),
  external_reference text,
  notes text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_transactions_id_workspace_unique UNIQUE(id,workspace_id),
  CONSTRAINT finance_transactions_account_workspace_fk FOREIGN KEY(account_id,workspace_id)
    REFERENCES public.finance_accounts(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT finance_transactions_item_workspace_fk FOREIGN KEY(item_id,workspace_id)
    REFERENCES public.finance_items(id,workspace_id) ON DELETE RESTRICT
);

CREATE OR REPLACE FUNCTION private.finance_validate_asset_record()
RETURNS trigger LANGUAGE plpgsql SET search_path=''
AS $function$
DECLARE
  _asset text;
  _places integer;
  _amount numeric;
  _account_asset text;
  _item_asset text;
  _item_type text;
BEGIN
  _asset:=to_jsonb(NEW)->>'asset_code';
  IF TG_TABLE_NAME='finance_accounts' THEN
    _amount:=(to_jsonb(NEW)->>'opening_balance')::numeric;
  ELSE
    _amount:=(to_jsonb(NEW)->>'amount')::numeric;
  END IF;
  SELECT decimal_places INTO _places FROM public.finance_assets
    WHERE code=_asset AND is_active;
  IF _places IS NULL THEN
    RAISE EXCEPTION 'Ativo financeiro inexistente ou inativo: %',_asset USING ERRCODE='23503';
  END IF;
  IF _amount<>trunc(_amount,_places) THEN
    RAISE EXCEPTION 'Precisão superior à permitida para o ativo %',_asset USING ERRCODE='22023';
  END IF;

  IF TG_TABLE_NAME='finance_transactions' THEN
    SELECT asset_code INTO _account_asset FROM public.finance_accounts
      WHERE id=NEW.account_id AND workspace_id=NEW.workspace_id AND is_active;
    IF _account_asset IS DISTINCT FROM _asset THEN
      RAISE EXCEPTION 'O ativo do movimento tem de coincidir com o ativo da conta' USING ERRCODE='23514';
    END IF;
    IF NEW.item_id IS NOT NULL THEN
      SELECT asset_code,item_type INTO _item_asset,_item_type FROM public.finance_items
        WHERE id=NEW.item_id AND workspace_id=NEW.workspace_id;
      IF _item_asset IS DISTINCT FROM _asset
        OR (_item_type='receivable' AND NEW.transaction_type<>'income')
        OR (_item_type='payable' AND NEW.transaction_type<>'expense') THEN
        RAISE EXCEPTION 'O movimento não corresponde ao compromisso associado' USING ERRCODE='23514';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.finance_validate_asset_record() FROM PUBLIC,anon,authenticated,service_role;

CREATE TRIGGER finance_accounts_asset_precision
BEFORE INSERT OR UPDATE OF asset_code,opening_balance ON public.finance_accounts
FOR EACH ROW EXECUTE FUNCTION private.finance_validate_asset_record();
CREATE TRIGGER finance_items_asset_precision
BEFORE INSERT OR UPDATE OF asset_code,amount ON public.finance_items
FOR EACH ROW EXECUTE FUNCTION private.finance_validate_asset_record();
CREATE TRIGGER finance_transactions_asset_integrity
BEFORE INSERT OR UPDATE OF account_id,item_id,asset_code,amount,transaction_type ON public.finance_transactions
FOR EACH ROW EXECUTE FUNCTION private.finance_validate_asset_record();

CREATE TABLE public.finance_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  from_account_id uuid NOT NULL,
  to_account_id uuid NOT NULL,
  from_transaction_id uuid NOT NULL,
  to_transaction_id uuid NOT NULL,
  from_amount numeric(38,8) NOT NULL CHECK (from_amount>0),
  to_amount numeric(38,8) NOT NULL CHECK (to_amount>0),
  from_asset_code text NOT NULL REFERENCES public.finance_assets(code) ON DELETE RESTRICT,
  to_asset_code text NOT NULL REFERENCES public.finance_assets(code) ON DELETE RESTRICT,
  exchange_rate numeric(30,12),
  fee_amount numeric(38,8) NOT NULL DEFAULT 0 CHECK (fee_amount>=0),
  fee_asset_code text REFERENCES public.finance_assets(code) ON DELETE RESTRICT,
  transfer_date date NOT NULL,
  description text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_transfers_id_workspace_unique UNIQUE(id,workspace_id),
  CONSTRAINT finance_transfers_accounts_different CHECK (from_account_id<>to_account_id),
  CONSTRAINT finance_transfers_from_account_fk FOREIGN KEY(from_account_id,workspace_id)
    REFERENCES public.finance_accounts(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT finance_transfers_to_account_fk FOREIGN KEY(to_account_id,workspace_id)
    REFERENCES public.finance_accounts(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT finance_transfers_from_tx_fk FOREIGN KEY(from_transaction_id,workspace_id)
    REFERENCES public.finance_transactions(id,workspace_id) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT finance_transfers_to_tx_fk FOREIGN KEY(to_transaction_id,workspace_id)
    REFERENCES public.finance_transactions(id,workspace_id) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT finance_transfers_distinct_legs CHECK (from_transaction_id<>to_transaction_id),
  CONSTRAINT finance_transfers_conversion_check CHECK (
    (from_asset_code=to_asset_code AND exchange_rate IS NULL AND fee_asset_code=from_asset_code
      AND from_amount=to_amount+fee_amount)
    OR
    (from_asset_code<>to_asset_code AND exchange_rate>0 AND fee_asset_code=to_asset_code
      AND abs((from_amount*exchange_rate)-(to_amount+fee_amount))<0.00000001)
  )
);

-- A transfer is created atomically by the RPC below. Direct client inserts of
-- transfer legs are rejected so a half-transfer cannot affect account balances.
CREATE OR REPLACE FUNCTION private.finance_guard_transfer_leg()
RETURNS trigger LANGUAGE plpgsql SET search_path=''
AS $function$
BEGIN
  IF NEW.transaction_type IN ('transfer_in','transfer_out')
    AND current_setting('fkt.finance_transfer_rpc',true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'As pernas de transferência só podem ser criadas pela operação atómica Finance'
      USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.finance_guard_transfer_leg() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER finance_transactions_guard_transfer_leg
BEFORE INSERT ON public.finance_transactions
FOR EACH ROW EXECUTE FUNCTION private.finance_guard_transfer_leg();

CREATE OR REPLACE FUNCTION public.fkt_finance_create_transfer(
  _workspace_id uuid,_from_account_id uuid,_to_account_id uuid,
  _transfer_date date,_from_amount numeric,_to_amount numeric,
  _exchange_rate numeric DEFAULT NULL,_fee_amount numeric DEFAULT 0,
  _fee_asset_code text DEFAULT NULL,_description text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE
  _from_asset text; _to_asset text; _transfer_id uuid;
  _from_tx uuid; _to_tx uuid; _fee_asset text;
BEGIN
  IF NOT private.finance_has_capability(_workspace_id,'manage_transactions') THEN
    RAISE EXCEPTION 'Sem autorização para registar transferências neste workspace' USING ERRCODE='42501';
  END IF;
  IF _from_account_id=_to_account_id OR _from_amount<=0 OR _to_amount<=0 OR COALESCE(_fee_amount,0)<0 THEN
    RAISE EXCEPTION 'Dados de transferência inválidos' USING ERRCODE='22023';
  END IF;
  SELECT asset_code INTO _from_asset FROM public.finance_accounts
    WHERE id=_from_account_id AND workspace_id=_workspace_id AND is_active;
  SELECT asset_code INTO _to_asset FROM public.finance_accounts
    WHERE id=_to_account_id AND workspace_id=_workspace_id AND is_active;
  IF _from_asset IS NULL OR _to_asset IS NULL THEN
    RAISE EXCEPTION 'As duas contas têm de existir, estar ativas e pertencer ao workspace' USING ERRCODE='22023';
  END IF;
  _fee_asset:=COALESCE(_fee_asset_code,_to_asset);
  IF _fee_asset<>_to_asset THEN
    RAISE EXCEPTION 'Na V1, a comissão de conversão tem de ser expressa no ativo de destino' USING ERRCODE='22023';
  END IF;
  IF _from_asset=_to_asset THEN
    IF _exchange_rate IS NOT NULL OR _from_amount<>_to_amount+COALESCE(_fee_amount,0) THEN
      RAISE EXCEPTION 'Transferência no mesmo ativo: montante de saída = entrada + comissão; sem taxa de câmbio' USING ERRCODE='22023';
    END IF;
  ELSE
    IF _exchange_rate IS NULL OR _exchange_rate<=0
      OR abs((_from_amount*_exchange_rate)-(_to_amount+COALESCE(_fee_amount,0)))>=0.00000001 THEN
      RAISE EXCEPTION 'Conversão exige taxa positiva e valores coerentes, incluindo comissão' USING ERRCODE='22023';
    END IF;
  END IF;
  _transfer_id:=gen_random_uuid(); _from_tx:=gen_random_uuid(); _to_tx:=gen_random_uuid();
  PERFORM set_config('fkt.finance_transfer_rpc','on',true);
  INSERT INTO public.finance_transfers(
    id,workspace_id,from_account_id,to_account_id,from_transaction_id,to_transaction_id,
    from_amount,to_amount,from_asset_code,to_asset_code,exchange_rate,fee_amount,
    fee_asset_code,transfer_date,description,created_by
  ) VALUES (
    _transfer_id,_workspace_id,_from_account_id,_to_account_id,_from_tx,_to_tx,
    _from_amount,_to_amount,_from_asset,_to_asset,_exchange_rate,COALESCE(_fee_amount,0),
    _fee_asset,_transfer_date,_description,(SELECT auth.uid())
  );
  INSERT INTO public.finance_transactions(
    id,workspace_id,account_id,transaction_type,description,transaction_date,asset_code,amount,created_by
  ) VALUES
    (_from_tx,_workspace_id,_from_account_id,'transfer_out',COALESCE(_description,'Transferência interna'),
      _transfer_date,_from_asset,_from_amount,(SELECT auth.uid())),
    (_to_tx,_workspace_id,_to_account_id,'transfer_in',COALESCE(_description,'Transferência interna'),
      _transfer_date,_to_asset,_to_amount,(SELECT auth.uid()));
  RETURN _transfer_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_finance_create_transfer(uuid,uuid,uuid,date,numeric,numeric,numeric,numeric,text,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_finance_create_transfer(uuid,uuid,uuid,date,numeric,numeric,numeric,numeric,text,text)
  TO authenticated;

CREATE TABLE public.finance_audit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  table_name text NOT NULL,
  record_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('INSERT','UPDATE','DELETE')),
  before_data jsonb,
  after_data jsonb,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX finance_audit_events_workspace_time_idx
  ON public.finance_audit_events(workspace_id,occurred_at DESC);
ALTER TABLE public.finance_audit_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.finance_audit_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.finance_audit_events TO authenticated;
CREATE POLICY finance_audit_events_read ON public.finance_audit_events
  FOR SELECT TO authenticated USING (private.finance_has_capability(workspace_id,'view_finance'));

CREATE OR REPLACE FUNCTION private.finance_write_audit_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE _row jsonb; _workspace uuid; _id uuid;
BEGIN
  IF TG_OP='DELETE' THEN _row:=to_jsonb(OLD); ELSE _row:=to_jsonb(NEW); END IF;
  _workspace:=(_row->>'workspace_id')::uuid;
  _id:=(_row->>'id')::uuid;
  INSERT INTO public.finance_audit_events(workspace_id,actor_id,table_name,record_id,action,before_data,after_data)
  VALUES (_workspace,(SELECT auth.uid()),TG_TABLE_NAME,_id,TG_OP,
    CASE WHEN TG_OP='INSERT' THEN NULL ELSE to_jsonb(OLD) END,
    CASE WHEN TG_OP='DELETE' THEN NULL ELSE to_jsonb(NEW) END);
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$function$;
REVOKE ALL ON FUNCTION private.finance_write_audit_event() FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.finance_set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path=''
AS $function$
BEGIN NEW.updated_at:=clock_timestamp(); RETURN NEW; END;
$function$;
REVOKE ALL ON FUNCTION private.finance_set_updated_at() FROM PUBLIC,anon,authenticated,service_role;

CREATE TRIGGER finance_accounts_updated_at BEFORE UPDATE ON public.finance_accounts
  FOR EACH ROW EXECUTE FUNCTION private.finance_set_updated_at();
CREATE TRIGGER finance_items_updated_at BEFORE UPDATE ON public.finance_items
  FOR EACH ROW EXECUTE FUNCTION private.finance_set_updated_at();
CREATE TRIGGER finance_transactions_updated_at BEFORE UPDATE ON public.finance_transactions
  FOR EACH ROW EXECUTE FUNCTION private.finance_set_updated_at();

CREATE TRIGGER finance_accounts_audit AFTER INSERT OR UPDATE OR DELETE ON public.finance_accounts
  FOR EACH ROW EXECUTE FUNCTION private.finance_write_audit_event();
CREATE TRIGGER finance_items_audit AFTER INSERT OR UPDATE OR DELETE ON public.finance_items
  FOR EACH ROW EXECUTE FUNCTION private.finance_write_audit_event();
CREATE TRIGGER finance_transactions_audit AFTER INSERT OR UPDATE OR DELETE ON public.finance_transactions
  FOR EACH ROW EXECUTE FUNCTION private.finance_write_audit_event();
CREATE TRIGGER finance_transfers_audit AFTER INSERT OR UPDATE OR DELETE ON public.finance_transfers
  FOR EACH ROW EXECUTE FUNCTION private.finance_write_audit_event();

-- Every Finance table is workspace-scoped. Cross-workspace links are prevented
-- by composite foreign keys, not only by frontend filters.
ALTER TABLE public.finance_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_transfers ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.finance_accounts,public.finance_items,
  public.finance_transactions,public.finance_transfers FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.finance_accounts,public.finance_items,
  public.finance_transactions,public.finance_transfers TO authenticated;
GRANT INSERT(workspace_id,name,account_type,asset_code,opening_balance,opening_balance_date,
  bank_name,account_reference_masked,notes,is_active,created_by)
  ON public.finance_accounts TO authenticated;
GRANT UPDATE(name,account_type,bank_name,account_reference_masked,notes,is_active)
  ON public.finance_accounts TO authenticated;
GRANT DELETE ON public.finance_accounts TO authenticated;
GRANT INSERT(workspace_id,item_type,description,entity_id,project_id,asset_code,amount,
  issue_date,due_date,document_reference,status,notes,created_by)
  ON public.finance_items TO authenticated;
GRANT UPDATE(item_type,description,entity_id,project_id,asset_code,amount,issue_date,
  due_date,document_reference,status,notes) ON public.finance_items TO authenticated;
GRANT DELETE ON public.finance_items TO authenticated;
GRANT INSERT(workspace_id,account_id,item_id,transaction_type,description,transaction_date,
  asset_code,amount,external_reference,notes,created_by)
  ON public.finance_transactions TO authenticated;
GRANT UPDATE(description,transaction_date,external_reference,notes)
  ON public.finance_transactions TO authenticated;
GRANT DELETE ON public.finance_transactions TO authenticated;

CREATE POLICY finance_accounts_select ON public.finance_accounts
  FOR SELECT TO authenticated USING (private.finance_has_capability(workspace_id,'view_finance'));
CREATE POLICY finance_accounts_insert ON public.finance_accounts
  FOR INSERT TO authenticated WITH CHECK (
    private.finance_has_capability(workspace_id,'manage_accounts') AND created_by=(SELECT auth.uid()));
CREATE POLICY finance_accounts_update ON public.finance_accounts
  FOR UPDATE TO authenticated USING (private.finance_has_capability(workspace_id,'manage_accounts'))
  WITH CHECK (private.finance_has_capability(workspace_id,'manage_accounts'));
CREATE POLICY finance_accounts_delete ON public.finance_accounts
  FOR DELETE TO authenticated USING (private.finance_has_capability(workspace_id,'manage_accounts'));

CREATE POLICY finance_items_select ON public.finance_items
  FOR SELECT TO authenticated USING (private.finance_has_capability(workspace_id,'view_finance'));
CREATE POLICY finance_items_insert ON public.finance_items
  FOR INSERT TO authenticated WITH CHECK (
    private.finance_has_capability(workspace_id,'manage_items') AND created_by=(SELECT auth.uid()));
CREATE POLICY finance_items_update ON public.finance_items
  FOR UPDATE TO authenticated USING (private.finance_has_capability(workspace_id,'manage_items'))
  WITH CHECK (private.finance_has_capability(workspace_id,'manage_items'));
CREATE POLICY finance_items_delete ON public.finance_items
  FOR DELETE TO authenticated USING (private.finance_has_capability(workspace_id,'manage_items'));

CREATE POLICY finance_transactions_select ON public.finance_transactions
  FOR SELECT TO authenticated USING (private.finance_has_capability(workspace_id,'view_finance'));
CREATE POLICY finance_transactions_insert ON public.finance_transactions
  FOR INSERT TO authenticated WITH CHECK (
    private.finance_has_capability(workspace_id,'manage_transactions') AND created_by=(SELECT auth.uid())
    AND transaction_type NOT IN ('transfer_in','transfer_out'));
CREATE POLICY finance_transactions_update ON public.finance_transactions
  FOR UPDATE TO authenticated USING (private.finance_has_capability(workspace_id,'manage_transactions'))
  WITH CHECK (private.finance_has_capability(workspace_id,'manage_transactions')
    AND transaction_type NOT IN ('transfer_in','transfer_out'));
CREATE POLICY finance_transactions_delete ON public.finance_transactions
  FOR DELETE TO authenticated USING (private.finance_has_capability(workspace_id,'manage_transactions')
    AND transaction_type NOT IN ('transfer_in','transfer_out'));

CREATE POLICY finance_transfers_select ON public.finance_transfers
  FOR SELECT TO authenticated USING (private.finance_has_capability(workspace_id,'view_finance'));

COMMENT ON TABLE public.finance_accounts IS 'Contas operacionais de banco, caixa ou outros ativos; não guarda credenciais bancárias.';
COMMENT ON TABLE public.finance_items IS 'Compromissos operacionais a receber ou pagar; não são documentos fiscais emitidos pelo FKT.';
COMMENT ON TABLE public.finance_transactions IS 'Movimentos efetivos de tesouraria, separados dos compromissos e documentos.';
COMMENT ON TABLE public.finance_transfers IS 'Transferências internas atómicas com duas pernas ligadas e conversão/comissão explícitas.';
COMMENT ON TABLE public.finance_audit_events IS 'Histórico de alterações financeiras registado automaticamente por triggers.';

COMMIT;
