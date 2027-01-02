BEGIN;

-- Legal commitments are domain records; Finance remains the only ledger.
ALTER TABLE public.finance_items
  DROP CONSTRAINT finance_items_source_pair_check,
  ADD CONSTRAINT finance_items_source_pair_check CHECK (
    (source_module IS NULL AND source_record_id IS NULL)
    OR (source_module IN ('fleet','juridico') AND source_record_id IS NOT NULL)
  );

COMMENT ON COLUMN public.finance_items.source_module IS
  'Module that originated the commitment; currently Fleet or Jurídico.';
COMMENT ON COLUMN public.finance_items.source_record_id IS
  'Identifier of the originating record in source_module.';

CREATE TABLE public.juridico_finance_commitments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  processo_id uuid NOT NULL,
  entity_id uuid,
  commitment_type text NOT NULL CHECK (commitment_type IN ('honorario','avenca','despesa')),
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 240),
  amount numeric(38,8) NOT NULL CHECK (amount > 0),
  asset_code text NOT NULL REFERENCES public.finance_assets(code) ON DELETE RESTRICT,
  due_date date,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT juridico_finance_commitments_process_fk
    FOREIGN KEY(processo_id,workspace_id)
    REFERENCES public.juridico_processos(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT juridico_finance_commitments_entity_fk
    FOREIGN KEY(entity_id,workspace_id)
    REFERENCES public.core_entities(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT juridico_finance_commitments_id_workspace_unique UNIQUE(id,workspace_id)
);

CREATE INDEX juridico_finance_commitments_process_idx
  ON public.juridico_finance_commitments(workspace_id,processo_id,created_at DESC);

ALTER TABLE public.juridico_finance_commitments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.juridico_finance_commitments FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.juridico_finance_commitments TO authenticated;
GRANT INSERT (id,workspace_id,processo_id,entity_id,commitment_type,description,amount,asset_code,due_date)
  ON public.juridico_finance_commitments TO authenticated;

CREATE POLICY juridico_finance_commitments_select
  ON public.juridico_finance_commitments FOR SELECT TO authenticated
  USING (
    private.workspace_can_read(workspace_id)
    AND private.workspace_module_is_active(workspace_id,'juridico')
    AND private.finance_has_capability(workspace_id,'view_finance')
  );

CREATE POLICY juridico_finance_commitments_insert
  ON public.juridico_finance_commitments FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id,'juridico')
    AND private.finance_has_capability(workspace_id,'manage_items')
    AND created_by=(SELECT auth.uid())
  );

CREATE OR REPLACE FUNCTION private.juridico_commitment_create_finance_item()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _item_type text;
  _process_title text;
BEGIN
  IF auth.uid() IS NULL OR NEW.created_by<>(SELECT auth.uid())
    OR NOT private.workspace_can_write(NEW.workspace_id)
    OR NOT private.workspace_module_is_active(NEW.workspace_id,'juridico')
    OR NOT private.finance_has_capability(NEW.workspace_id,'manage_items') THEN
    RAISE EXCEPTION 'É necessário ter permissões no Jurídico e gerir compromissos na Tesouraria'
      USING ERRCODE='42501';
  END IF;

  IF NEW.entity_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.juridico_partes p
    WHERE p.processo_id=NEW.processo_id
      AND p.workspace_id=NEW.workspace_id
      AND p.core_entity_id=NEW.entity_id
  ) THEN
    RAISE EXCEPTION 'A entidade financeira tem de ser uma parte associada ao dossier'
      USING ERRCODE='23514';
  END IF;

  SELECT p.titulo INTO _process_title
  FROM public.juridico_processos p
  WHERE p.id=NEW.processo_id AND p.workspace_id=NEW.workspace_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Dossier jurídico não encontrado neste workspace'
      USING ERRCODE='23503';
  END IF;

  _item_type:=CASE WHEN NEW.commitment_type='despesa' THEN 'payable' ELSE 'receivable' END;

  INSERT INTO public.finance_items (
    workspace_id,item_type,description,entity_id,asset_code,amount,
    issue_date,due_date,status,notes,created_by,source_module,source_record_id
  ) VALUES (
    NEW.workspace_id,_item_type,NEW.description,NEW.entity_id,NEW.asset_code,
    NEW.amount,clock_timestamp()::date,NEW.due_date,'open',
    'Compromisso jurídico (' || NEW.commitment_type || ') associado ao dossier '
      || _process_title || '. Não representa pagamento, recebimento nem documento fiscal.',
    NEW.created_by,'juridico',NEW.id
  );

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.juridico_commitment_create_finance_item()
  FROM PUBLIC,anon,authenticated,service_role;

CREATE TRIGGER juridico_commitment_create_finance_item
AFTER INSERT ON public.juridico_finance_commitments
FOR EACH ROW EXECUTE FUNCTION private.juridico_commitment_create_finance_item();

COMMENT ON TABLE public.juridico_finance_commitments IS
  'Honorários, prestações de avença e despesas acordados por dossier. Cada registo cria um compromisso na Tesouraria Core, nunca um movimento ou documento fiscal.';

COMMIT;
