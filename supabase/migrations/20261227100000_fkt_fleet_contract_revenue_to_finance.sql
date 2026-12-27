BEGIN;

-- Composite version reference keeps contract/version/workspace aligned.
ALTER TABLE public.fleet_contract_versions
  ADD CONSTRAINT fleet_contract_versions_id_workspace_unique UNIQUE(id,workspace_id);

-- Narrow authenticated capability probe for the Fleet UI; the underlying
-- Finance capability helper remains private and performs the real check.
CREATE OR REPLACE FUNCTION public.fkt_finance_can(_workspace_id uuid,_capability text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $function$
  SELECT private.finance_has_capability(_workspace_id,_capability);
$function$;
REVOKE ALL ON FUNCTION public.fkt_finance_can(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_finance_can(uuid,text) TO authenticated;

-- Contractual receivables are separate Fleet records. Each agreed instalment
-- produces exactly one Core Finance receivable, never a cash movement.
CREATE TABLE public.fleet_contract_revenue_commitments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  contract_id uuid NOT NULL,
  contract_version_id uuid NOT NULL,
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 240),
  amount numeric(38,8) NOT NULL CHECK (amount > 0),
  asset_code text NOT NULL REFERENCES public.finance_assets(code) ON DELETE RESTRICT,
  due_date date,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_contract_revenue_commitments_contract_fk
    FOREIGN KEY(contract_id,workspace_id)
    REFERENCES public.fleet_contracts(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_contract_revenue_commitments_version_fk
    FOREIGN KEY(contract_version_id,workspace_id)
    REFERENCES public.fleet_contract_versions(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_contract_revenue_commitments_id_workspace_unique UNIQUE(id,workspace_id)
);

CREATE INDEX fleet_contract_revenue_commitments_contract_idx
  ON public.fleet_contract_revenue_commitments(workspace_id,contract_id,created_at DESC);

ALTER TABLE public.fleet_contract_revenue_commitments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fleet_contract_revenue_commitments FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.fleet_contract_revenue_commitments TO authenticated;
GRANT INSERT (id,workspace_id,contract_id,contract_version_id,description,amount,asset_code,due_date)
  ON public.fleet_contract_revenue_commitments TO authenticated;

CREATE POLICY fleet_contract_revenue_commitments_select
  ON public.fleet_contract_revenue_commitments FOR SELECT TO authenticated
  USING (private.fleet_has_capability(workspace_id,'view_fleet')
    AND private.fleet_has_capability(workspace_id,'view_economics')
    AND private.finance_has_capability(workspace_id,'view_finance'));
CREATE POLICY fleet_contract_revenue_commitments_insert
  ON public.fleet_contract_revenue_commitments FOR INSERT TO authenticated
  WITH CHECK (
    private.fleet_has_capability(workspace_id,'manage_fleet')
    AND private.fleet_has_capability(workspace_id,'view_economics')
    AND private.finance_has_capability(workspace_id,'manage_items')
    AND created_by=(SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.fleet_contracts c
      WHERE c.id=fleet_contract_revenue_commitments.contract_id
        AND c.workspace_id=fleet_contract_revenue_commitments.workspace_id
        AND c.status='active'
    )
    AND EXISTS (
      SELECT 1 FROM public.fleet_contract_versions v
      WHERE v.id=fleet_contract_revenue_commitments.contract_version_id
        AND v.contract_id=fleet_contract_revenue_commitments.contract_id
        AND v.workspace_id=fleet_contract_revenue_commitments.workspace_id
    )
  );

CREATE OR REPLACE FUNCTION private.fleet_contract_revenue_create_finance_item()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _counterparty uuid;
  _reference text;
  _version_number integer;
BEGIN
  IF NOT private.finance_has_capability(NEW.workspace_id,'manage_items') THEN
    RAISE EXCEPTION 'É necessária permissão de gestão de compromissos na Tesouraria'
      USING ERRCODE='42501';
  END IF;

  SELECT c.counterparty_entity_id,c.reference,v.version_number
    INTO _counterparty,_reference,_version_number
  FROM public.fleet_contracts c
  JOIN public.fleet_contract_versions v
    ON v.contract_id=c.id AND v.workspace_id=c.workspace_id
  WHERE c.id=NEW.contract_id AND c.workspace_id=NEW.workspace_id
    AND v.id=NEW.contract_version_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contrato ou versão contratual não encontrados neste workspace'
      USING ERRCODE='23503';
  END IF;

  INSERT INTO public.finance_items (
    workspace_id,item_type,description,entity_id,asset_code,amount,
    issue_date,due_date,document_reference,status,notes,created_by,
    source_module,source_record_id
  ) VALUES (
    NEW.workspace_id,'receivable',NEW.description,_counterparty,NEW.asset_code,
    NEW.amount,clock_timestamp()::date,NEW.due_date,
    CASE WHEN _reference IS NULL THEN 'Fleet contract ' || NEW.contract_id::text
      ELSE _reference END,
    'open',
    'Compromisso gerado a partir do contrato Fleet ' || NEW.contract_id::text
      || ', versão ' || _version_number::text || '. Não representa recebimento.',
    NEW.created_by,'fleet',NEW.id
  )
  ON CONFLICT (workspace_id,source_module,source_record_id)
    WHERE source_module IS NOT NULL
    DO NOTHING;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.fleet_contract_revenue_create_finance_item()
  FROM PUBLIC,anon,authenticated,service_role;

CREATE TRIGGER fleet_contract_revenue_create_finance_item
AFTER INSERT ON public.fleet_contract_revenue_commitments
FOR EACH ROW
EXECUTE FUNCTION private.fleet_contract_revenue_create_finance_item();

COMMENT ON TABLE public.fleet_contract_revenue_commitments IS
  'Valores a receber acordados por contrato e versão; cada registo cria um compromisso na Tesouraria Core, nunca um recebimento.';

COMMIT;
