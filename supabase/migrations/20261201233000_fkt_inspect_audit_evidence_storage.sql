-- FKT Inspect: private audit evidence metadata and object-level Storage authorization.
-- Reuses the existing private inspect-evidencias bucket; no second bucket is created.

ALTER TABLE public.inspect_audits
  ADD CONSTRAINT inspect_audits_id_org_establishment_unique
  UNIQUE (id,inspect_organisation_id,establishment_id);

CREATE TABLE public.inspect_audit_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  audit_id uuid NOT NULL,
  evidence_kind text NOT NULL CHECK (evidence_kind IN ('photo','document')),
  storage_path text NOT NULL UNIQUE,
  original_name text NOT NULL CHECK (length(btrim(original_name)) BETWEEN 1 AND 255),
  mime_type text NOT NULL CHECK (mime_type IN ('application/pdf','image/jpeg','image/png')),
  size_bytes bigint NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
  uploaded_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  uploaded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_audit_evidence_audit_scope_fk
    FOREIGN KEY (audit_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_audits(id,inspect_organisation_id,establishment_id)
    ON DELETE RESTRICT
);

CREATE INDEX inspect_audit_evidence_audit_uploaded_idx
  ON public.inspect_audit_evidence(audit_id,uploaded_at DESC);
CREATE INDEX inspect_audit_evidence_org_establishment_idx
  ON public.inspect_audit_evidence(inspect_organisation_id,establishment_id,uploaded_at DESC);

ALTER TABLE public.inspect_audit_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.inspect_audit_evidence FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.inspect_audit_evidence TO authenticated;

CREATE OR REPLACE FUNCTION private.inspect_can_upload_audit_evidence(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.inspect_has_active_audit_assignment(_audit_id,ARRAY['auditor'])
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audits a
      JOIN public.inspect_organisations io ON io.id=a.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id=a.establishment_id AND e.inspect_organisation_id=a.inspect_organisation_id
      WHERE a.id=_audit_id
        AND a.status IN ('in_progress','changes_requested')
        AND io.status='active'
        AND e.status='active'
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_access_audit_evidence(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.inspect_has_active_audit_assignment(
    _audit_id,ARRAY['auditor','reviewer','observer']
  );
$function$;

REVOKE ALL ON FUNCTION private.inspect_can_upload_audit_evidence(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.inspect_can_access_audit_evidence(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_can_upload_audit_evidence(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_access_audit_evidence(uuid) TO authenticated;

CREATE POLICY inspect_audit_evidence_select
  ON public.inspect_audit_evidence FOR SELECT TO authenticated
  USING (
    private.inspect_is_audit_workspace_manager(audit_id)
    OR private.inspect_can_access_audit_evidence(audit_id)
  );

CREATE OR REPLACE FUNCTION public.inspect_can_upload_audit_evidence(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_can_upload_audit_evidence(_audit_id);
$function$;
REVOKE ALL ON FUNCTION public.inspect_can_upload_audit_evidence(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_can_upload_audit_evidence(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_register_audit_evidence(
  _audit_id uuid,
  _storage_path text,
  _original_name text,
  _mime_type text,
  _size_bytes bigint
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _org_id uuid;
  _establishment_id uuid;
  _folders text[];
  _id uuid;
  _kind text;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
  END IF;
  IF NOT private.inspect_can_upload_audit_evidence(_audit_id) THEN
    RAISE EXCEPTION 'Sem permissão para anexar evidência a esta auditoria'
      USING ERRCODE='42501';
  END IF;
  IF _original_name IS NULL OR length(btrim(_original_name)) NOT BETWEEN 1 AND 255
    OR _mime_type IS NULL OR _mime_type NOT IN ('application/pdf','image/jpeg','image/png')
    OR _size_bytes IS NULL OR _size_bytes NOT BETWEEN 1 AND 10485760 THEN
    RAISE EXCEPTION 'Ficheiro inválido ou acima do limite de 10 MB' USING ERRCODE='22023';
  END IF;

  SELECT a.inspect_organisation_id,a.establishment_id
    INTO _org_id,_establishment_id
  FROM public.inspect_audits a
  WHERE a.id=_audit_id;

  IF _storage_path IS NULL OR length(_storage_path)>1024 THEN
    RAISE EXCEPTION 'Caminho de Storage inválido' USING ERRCODE='22023';
  END IF;
  _folders:=storage.foldername(_storage_path);
  IF cardinality(_folders)<>5
    OR _folders[1] IS DISTINCT FROM _actor::text
    OR _folders[2] IS DISTINCT FROM _org_id::text
    OR _folders[3] IS DISTINCT FROM _establishment_id::text
    OR _folders[4] IS DISTINCT FROM 'audit'
    OR _folders[5] IS DISTINCT FROM _audit_id::text THEN
    RAISE EXCEPTION 'Caminho de Storage não corresponde à auditoria' USING ERRCODE='22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id='inspect-evidencias'
      AND o.name=_storage_path
      AND o.metadata->>'mimetype'=_mime_type
      AND (o.metadata->>'size')::bigint=_size_bytes
  ) THEN
    RAISE EXCEPTION 'O objecto não existe no bucket privado ou os metadados não coincidem'
      USING ERRCODE='P0002';
  END IF;

  _kind:=CASE WHEN _mime_type='application/pdf' THEN 'document' ELSE 'photo' END;
  INSERT INTO public.inspect_audit_evidence(
    inspect_organisation_id,establishment_id,audit_id,evidence_kind,
    storage_path,original_name,mime_type,size_bytes,uploaded_by
  ) VALUES (
    _org_id,_establishment_id,_audit_id,_kind,
    _storage_path,_original_name,_mime_type,_size_bytes,_actor
  ) RETURNING id INTO _id;

  RETURN _id;
END;
$function$;

REVOKE ALL ON FUNCTION public.inspect_register_audit_evidence(uuid,text,text,text,bigint)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_register_audit_evidence(uuid,text,text,text,bigint)
  TO authenticated;

-- Keep the existing operational evidence path and add a separate audit-evidence
-- branch. Managers can inspect metadata, but Storage bytes require an active assignment.
DROP POLICY IF EXISTS inspect_evidencias_read_linked ON storage.objects;
CREATE POLICY inspect_evidencias_read_linked
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id='inspect-evidencias'
  AND (
    EXISTS (
      SELECT 1 FROM public.inspect_record_evidence e
      WHERE e.storage_path=objects.name
        AND (
          (e.record_kind='monitoring' AND private.inspect_can_access_record_evidence('monitoring',e.monitoring_record_id))
          OR
          (e.record_kind='cleaning' AND private.inspect_can_access_record_evidence('cleaning',e.cleaning_record_id))
          OR
          (e.record_kind='receipt' AND private.inspect_can_access_record_evidence('receipt',e.receipt_id))
          OR
          (e.record_kind='receipt_item' AND private.inspect_can_access_record_evidence('receipt_item',e.receipt_item_id))
        )
    )
    OR
    EXISTS (
      SELECT 1 FROM public.inspect_audit_evidence ae
      WHERE ae.storage_path=objects.name
        AND private.inspect_can_access_audit_evidence(ae.audit_id)
    )
  )
);

COMMENT ON TABLE public.inspect_audit_evidence IS
  'Metadados de evidências privadas de auditorias; os bytes só são legíveis por utilizadores com atribuição interna activa.';
