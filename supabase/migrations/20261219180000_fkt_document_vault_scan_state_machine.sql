BEGIN;

-- Keep the digest returned by the scanner distinct from the upload digest.
ALTER TABLE private.fkt_document_versions
  ADD COLUMN scan_sha256 text
    CHECK (scan_sha256 IS NULL OR scan_sha256 ~ '^[0-9a-f]{64}$');

-- Enforce the scanner lifecycle centrally. This is a database guard only:
-- it does not upload, scan, promote, or expose Storage objects.
CREATE OR REPLACE FUNCTION private.fkt_document_versions_enforce_scan_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_event_type text;
BEGIN
  IF NEW.security_status IS NOT DISTINCT FROM OLD.security_status THEN
    IF NEW.scan_sha256 IS DISTINCT FROM OLD.scan_sha256
       OR NEW.scan_engine IS DISTINCT FROM OLD.scan_engine
       OR NEW.scan_signature_version IS DISTINCT FROM OLD.scan_signature_version
       OR NEW.scan_started_at IS DISTINCT FROM OLD.scan_started_at
       OR NEW.scan_finished_at IS DISTINCT FROM OLD.scan_finished_at
       OR NEW.detected_mime_type IS DISTINCT FROM OLD.detected_mime_type THEN
      RAISE EXCEPTION 'Scanner metadata can only change during a valid scan transition'
        USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.security_status IN ('pending', 'error')
     AND NEW.security_status = 'scanning' THEN
    NEW.scan_started_at := clock_timestamp();
    NEW.scan_finished_at := NULL;
    NEW.scan_sha256 := NULL;
    NEW.scan_engine := NULL;
    NEW.scan_signature_version := NULL;
    NEW.detected_mime_type := NULL;
    v_event_type := 'scan_started';

  ELSIF OLD.security_status = 'scanning'
        AND NEW.security_status = 'clean' THEN
    IF NEW.checksum_sha256 IS NULL
       OR NEW.scan_sha256 IS NULL
       OR NEW.scan_sha256 IS DISTINCT FROM NEW.checksum_sha256
       OR NEW.detected_mime_type IS NULL
       OR NULLIF(btrim(NEW.scan_engine), '') IS NULL
       OR NULLIF(btrim(NEW.scan_signature_version), '') IS NULL THEN
      RAISE EXCEPTION 'A clean result requires matching upload/scanner hashes, detected MIME, engine and signature version'
        USING ERRCODE = '23514';
    END IF;
    NEW.scan_finished_at := clock_timestamp();
    v_event_type := 'scan_completed_clean';

  ELSIF OLD.security_status = 'scanning'
        AND NEW.security_status = 'infected' THEN
    NEW.scan_finished_at := clock_timestamp();
    v_event_type := 'scan_completed_infected';

  ELSIF OLD.security_status = 'scanning'
        AND NEW.security_status = 'unsupported' THEN
    NEW.scan_finished_at := clock_timestamp();
    v_event_type := 'scan_completed_unsupported';

  ELSIF OLD.security_status = 'scanning'
        AND NEW.security_status = 'error' THEN
    NEW.scan_finished_at := clock_timestamp();
    v_event_type := 'scan_failed';

  ELSE
    RAISE EXCEPTION 'Invalid FKT document scan transition: % -> %',
      OLD.security_status, NEW.security_status
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO private.fkt_document_events (
    workspace_id,
    document_id,
    version_id,
    actor_id,
    event_type,
    event_data
  ) VALUES (
    NEW.workspace_id,
    NEW.document_id,
    NEW.id,
    auth.uid(),
    v_event_type,
    jsonb_strip_nulls(jsonb_build_object(
      'from_status', OLD.security_status,
      'to_status', NEW.security_status,
      'engine', NEW.scan_engine,
      'signature_version', NEW.scan_signature_version
    ))
  );

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.fkt_document_versions_enforce_scan_transition()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER fkt_document_versions_scan_transition
  BEFORE UPDATE ON private.fkt_document_versions
  FOR EACH ROW
  EXECUTE FUNCTION private.fkt_document_versions_enforce_scan_transition();

COMMENT ON FUNCTION private.fkt_document_versions_enforce_scan_transition() IS
  'FKT Cofre: valida transições antimalware, impede alteração isolada de metadados de análise, exige igualdade dos hashes e regista cada transição no histórico append-only. Não promove objectos Storage.';

COMMIT;
