BEGIN;

-- Fleet operational costs create a Finance payable automatically. The source
-- link is stored on the Finance item itself so retries cannot duplicate it.
ALTER TABLE public.finance_items
  ADD COLUMN source_module text,
  ADD COLUMN source_record_id uuid,
  ADD CONSTRAINT finance_items_source_pair_check CHECK (
    (source_module IS NULL AND source_record_id IS NULL)
    OR (source_module='fleet' AND source_record_id IS NOT NULL)
  );

CREATE UNIQUE INDEX finance_items_source_unique
  ON public.finance_items(workspace_id,source_module,source_record_id)
  WHERE source_module IS NOT NULL;

COMMENT ON COLUMN public.finance_items.source_module IS
  'Module that originated the commitment; currently Fleet for automatically generated operational costs.';
COMMENT ON COLUMN public.finance_items.source_record_id IS
  'Identifier of the originating record in source_module.';

CREATE OR REPLACE FUNCTION private.fleet_event_create_finance_item()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _asset_name text;
BEGIN
  -- A zero or absent amount is not a financial commitment.
  IF NEW.amount IS NULL OR NEW.amount <= 0 THEN
    RETURN NEW;
  END IF;

  SELECT a.display_name
    INTO _asset_name
  FROM public.fleet_assets a
  WHERE a.id=NEW.asset_id
    AND a.workspace_id=NEW.workspace_id;

  IF _asset_name IS NULL THEN
    RAISE EXCEPTION 'Não foi possível identificar o activo do evento Fleet'
      USING ERRCODE='23503';
  END IF;

  INSERT INTO public.finance_items (
    workspace_id,item_type,description,asset_code,amount,issue_date,
    document_reference,status,notes,created_by,source_module,source_record_id
  ) VALUES (
    NEW.workspace_id,
    'payable',
    left('FKT Frotas · ' || NEW.title || ' · ' || _asset_name,240),
    NEW.currency::text,
    NEW.amount,
    NEW.occurred_at::date,
    'Fleet event ' || NEW.id::text,
    'open',
    'Gerado automaticamente a partir do evento Fleet. A criação do compromisso não representa pagamento nem liquidação.',
    NEW.created_by,
    'fleet',
    NEW.id
  )
  ON CONFLICT (workspace_id,source_module,source_record_id)
    WHERE source_module IS NOT NULL
    DO NOTHING;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.fleet_event_create_finance_item()
  FROM PUBLIC,anon,authenticated,service_role;

CREATE TRIGGER fleet_events_create_finance_item
AFTER INSERT ON public.fleet_events
FOR EACH ROW
EXECUTE FUNCTION private.fleet_event_create_finance_item();

COMMENT ON FUNCTION private.fleet_event_create_finance_item() IS
  'Creates exactly one payable in the same workspace Tesouraria for each Fleet event with a positive cost. Does not create a cash movement or settlement.';

COMMIT;
