BEGIN;

-- Canonical document metadata. The private schema keeps this foundation
-- unavailable to browser clients until audited server-side operations exist.
CREATE TABLE private.fkt_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 240),
  category text NOT NULL CHECK (char_length(btrim(category)) BETWEEN 1 AND 80),
  description text,
  source_module_slug text,
  source_entity_type text,
  source_entity_id uuid,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  archived_at timestamptz,
  CONSTRAINT fkt_documents_id_workspace_unique UNIQUE (id, workspace_id),
  CONSTRAINT fkt_documents_description_length CHECK (description IS NULL OR char_length(description) <= 4000),
  CONSTRAINT fkt_documents_source_complete CHECK (
    (source_module_slug IS NULL AND source_entity_type IS NULL AND source_entity_id IS NULL)
    OR
    (source_module_slug IS NOT NULL AND source_entity_type IS NOT NULL AND source_entity_id IS NOT NULL)
  ),
  CONSTRAINT fkt_documents_source_module_length CHECK (
    source_module_slug IS NULL OR char_length(btrim(source_module_slug)) BETWEEN 1 AND 80
  ),
  CONSTRAINT fkt_documents_source_type_length CHECK (
    source_entity_type IS NULL OR char_length(btrim(source_entity_type)) BETWEEN 1 AND 100
  ),
  CONSTRAINT fkt_documents_archive_timestamp CHECK (archived_at IS NULL OR archived_at >= created_at)
);

CREATE INDEX fkt_documents_workspace_updated_idx
  ON private.fkt_documents (workspace_id, updated_at DESC)
  WHERE archived_at IS NULL;

-- Each upload is a new immutable version. Storage remains private and may
-- continue to use existing private buckets during the migration period.
CREATE TABLE private.fkt_document_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  version_number integer NOT NULL CHECK (version_number > 0),
  storage_bucket text NOT NULL CHECK (char_length(btrim(storage_bucket)) BETWEEN 1 AND 100),
  storage_path text NOT NULL CHECK (
    char_length(btrim(storage_path)) BETWEEN 1 AND 1024
    AND left(storage_path, 1) <> '/'
    AND position('..' in storage_path) = 0
  ),
  original_name text NOT NULL CHECK (char_length(btrim(original_name)) BETWEEN 1 AND 255),
  detected_mime_type text,
  byte_size bigint NOT NULL CHECK (byte_size > 0 AND byte_size <= 26214400),
  checksum_sha256 text CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[0-9a-f]{64}$'),
  security_status text NOT NULL DEFAULT 'pending'
    CHECK (security_status IN ('pending','scanning','clean','infected','unsupported','error')),
  scan_engine text,
  scan_signature_version text,
  scan_started_at timestamptz,
  scan_finished_at timestamptz,
  uploaded_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  uploaded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  note text,
  CONSTRAINT fkt_document_versions_document_workspace_fk
    FOREIGN KEY (document_id, workspace_id)
    REFERENCES private.fkt_documents(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fkt_document_versions_id_workspace_unique UNIQUE (id, workspace_id),
  CONSTRAINT fkt_document_versions_number_unique UNIQUE (document_id, version_number),
  CONSTRAINT fkt_document_versions_storage_object_unique UNIQUE (storage_bucket, storage_path),
  CONSTRAINT fkt_document_versions_scan_timestamps CHECK (
    (security_status IN ('pending','scanning') AND scan_finished_at IS NULL)
    OR
    (security_status IN ('clean','infected','unsupported','error') AND scan_finished_at IS NOT NULL)
  ),
  CONSTRAINT fkt_document_versions_scan_order CHECK (
    scan_finished_at IS NULL OR (scan_started_at IS NOT NULL AND scan_finished_at >= scan_started_at)
  ),
  CONSTRAINT fkt_document_versions_note_length CHECK (note IS NULL OR char_length(note) <= 2000)
);

CREATE INDEX fkt_document_versions_document_idx
  ON private.fkt_document_versions (document_id, version_number DESC);
CREATE INDEX fkt_document_versions_pending_scan_idx
  ON private.fkt_document_versions (uploaded_at)
  WHERE security_status IN ('pending','scanning');

-- Append-only audit history. Events reference a canonical document and,
-- where applicable, a version in the same workspace.
CREATE TABLE private.fkt_document_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  document_id uuid NOT NULL,
  version_id uuid,
  actor_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN (
    'document_created','metadata_updated','version_uploaded','scan_started',
    'scan_completed_clean','scan_completed_infected','scan_completed_unsupported',
    'scan_failed','document_linked','document_unlinked','document_viewed',
    'document_downloaded','document_archived','document_restored','document_deleted'
  )),
  event_data jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(event_data) = 'object'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fkt_document_events_document_workspace_fk
    FOREIGN KEY (document_id, workspace_id)
    REFERENCES private.fkt_documents(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fkt_document_events_version_workspace_fk
    FOREIGN KEY (version_id, workspace_id)
    REFERENCES private.fkt_document_versions(id, workspace_id) ON DELETE RESTRICT
);

CREATE INDEX fkt_document_events_document_created_idx
  ON private.fkt_document_events (document_id, created_at DESC);
CREATE INDEX fkt_document_events_workspace_created_idx
  ON private.fkt_document_events (workspace_id, created_at DESC);

CREATE OR REPLACE FUNCTION private.fkt_document_events_reject_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'FKT document events are append-only'
    USING ERRCODE = '55000';
END;
$function$;

REVOKE ALL ON FUNCTION private.fkt_document_events_reject_mutation()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER fkt_document_events_append_only
  BEFORE UPDATE OR DELETE ON private.fkt_document_events
  FOR EACH ROW EXECUTE FUNCTION private.fkt_document_events_reject_mutation();

-- No client or service-role access is granted at this stage. Future access
-- must be exposed through reviewed SECURITY DEFINER operations that enforce
-- workspace, role, entitlement, target-domain and antimalware checks.
ALTER TABLE private.fkt_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.fkt_document_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.fkt_document_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  private.fkt_documents,
  private.fkt_document_versions,
  private.fkt_document_events
FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON TABLE private.fkt_documents IS
  'FKT Cofre: identidade documental canónica por workspace. Acesso apenas por operações server-side auditadas.';
COMMENT ON TABLE private.fkt_document_versions IS
  'FKT Cofre: versões e referências a objectos Storage privados. security_status pending/scanning/terminal; sem leitura directa.';
COMMENT ON TABLE private.fkt_document_events IS
  'FKT Cofre: histórico append-only de operações documentais; não contém bytes nem URLs assinados.';

COMMIT;
