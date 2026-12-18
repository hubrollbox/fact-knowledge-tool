BEGIN;

-- Import batches retain provenance and processing state. The original file is
-- not stored by this table; Storage/quarantine integration is a separate gate.
CREATE TABLE public.fleet_import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  source_id uuid NOT NULL,
  provider_report_type text NOT NULL CHECK (char_length(btrim(provider_report_type)) BETWEEN 1 AND 100),
  period_start date,
  period_end date,
  declared_currency text CHECK (declared_currency IS NULL OR declared_currency ~ '^[A-Z]{3}$'),
  declared_timezone text,
  file_name text NOT NULL CHECK (char_length(btrim(file_name)) BETWEEN 1 AND 255),
  file_sha256 text NOT NULL CHECK (file_sha256 ~ '^[a-f0-9]{64}$'),
  file_size_bytes bigint NOT NULL CHECK (file_size_bytes > 0),
  adapter_key text,
  mapping_version integer CHECK (mapping_version IS NULL OR mapping_version > 0),
  status text NOT NULL DEFAULT 'received'
    CHECK (status IN ('received','validating','ready_for_review','partially_rejected','rejected','confirmed','superseded')),
  total_rows integer NOT NULL DEFAULT 0 CHECK (total_rows >= 0),
  accepted_rows integer NOT NULL DEFAULT 0 CHECK (accepted_rows >= 0),
  rejected_rows integer NOT NULL DEFAULT 0 CHECK (rejected_rows >= 0),
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(warnings)='array'),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_import_batches_id_workspace_unique UNIQUE(id,workspace_id),
  CONSTRAINT fleet_import_batches_source_workspace_fk
    FOREIGN KEY(source_id,workspace_id) REFERENCES public.fleet_sources(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_import_batches_period_check
    CHECK (period_end IS NULL OR period_start IS NULL OR period_end >= period_start),
  CONSTRAINT fleet_import_batches_counts_check
    CHECK (accepted_rows + rejected_rows <= total_rows)
);

CREATE INDEX fleet_import_batches_workspace_status_idx
  ON public.fleet_import_batches(workspace_id,status,created_at DESC);
CREATE INDEX fleet_import_batches_source_period_idx
  ON public.fleet_import_batches(workspace_id,source_id,period_start,period_end);

CREATE TABLE public.fleet_import_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  batch_id uuid NOT NULL,
  source_row_number integer NOT NULL CHECK (source_row_number > 0),
  source_record_key text,
  row_fingerprint text NOT NULL CHECK (row_fingerprint ~ '^[a-f0-9]{64}$'),
  source_payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(source_payload)='object'),
  normalized_payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(normalized_payload)='object'),
  mapping_status text NOT NULL DEFAULT 'unmatched'
    CHECK (mapping_status IN ('unmatched','matched','ambiguous','needs_review','excluded')),
  row_status text NOT NULL DEFAULT 'pending'
    CHECK (row_status IN ('pending','accepted','rejected','duplicate','superseded')),
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(warnings)='array'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_import_rows_batch_workspace_fk
    FOREIGN KEY(batch_id,workspace_id) REFERENCES public.fleet_import_batches(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_import_rows_source_line_unique UNIQUE(batch_id,source_row_number),
  CONSTRAINT fleet_import_rows_id_workspace_unique UNIQUE(id,workspace_id)
);

CREATE INDEX fleet_import_rows_workspace_batch_status_idx
  ON public.fleet_import_rows(workspace_id,batch_id,row_status,mapping_status);
CREATE INDEX fleet_import_rows_fingerprint_idx
  ON public.fleet_import_rows(workspace_id,row_fingerprint);

CREATE TRIGGER fleet_import_batches_set_updated_at
  BEFORE UPDATE ON public.fleet_import_batches
  FOR EACH ROW EXECUTE FUNCTION private.fleet_set_updated_at();

ALTER TABLE public.fleet_import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fleet_import_rows ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.fleet_import_batches,public.fleet_import_rows FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.fleet_import_batches TO authenticated;
GRANT SELECT,INSERT,UPDATE ON public.fleet_import_rows TO authenticated;

CREATE POLICY fleet_import_batches_select ON public.fleet_import_batches
  FOR SELECT TO authenticated
  USING (private.fleet_has_capability(workspace_id,'view_fleet')
    OR private.fleet_has_capability(workspace_id,'manage_fleet'));
CREATE POLICY fleet_import_batches_insert ON public.fleet_import_batches
  FOR INSERT TO authenticated
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet')
    AND created_by=(SELECT auth.uid()));
CREATE POLICY fleet_import_batches_update ON public.fleet_import_batches
  FOR UPDATE TO authenticated
  USING (private.fleet_has_capability(workspace_id,'manage_fleet'))
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet'));

CREATE POLICY fleet_import_rows_select ON public.fleet_import_rows
  FOR SELECT TO authenticated
  USING (private.fleet_has_capability(workspace_id,'view_fleet')
    OR private.fleet_has_capability(workspace_id,'manage_fleet'));
CREATE POLICY fleet_import_rows_insert ON public.fleet_import_rows
  FOR INSERT TO authenticated
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet'));
CREATE POLICY fleet_import_rows_update ON public.fleet_import_rows
  FOR UPDATE TO authenticated
  USING (private.fleet_has_capability(workspace_id,'manage_fleet'))
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet'));

COMMENT ON TABLE public.fleet_import_batches IS
  'Lotes de importação Fleet com proveniência, hash e estado. Não guarda o ficheiro original.';
COMMENT ON TABLE public.fleet_import_rows IS
  'Linhas de origem minimizadas e resultado de mapeamento. Payload deve excluir dados pessoais desnecessários.';

COMMIT;
