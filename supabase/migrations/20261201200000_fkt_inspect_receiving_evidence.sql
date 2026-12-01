-- Extend the shared private evidence service to receipt headers and receipt items.
-- Receipt items are the typed source for delivery temperature/condition evidence.

ALTER TABLE public.inspect_record_evidence
  ADD COLUMN receipt_id uuid NULL,
  ADD COLUMN receipt_item_id uuid NULL,
  DROP CONSTRAINT inspect_record_evidence_record_kind_check,
  ADD CONSTRAINT inspect_record_evidence_record_kind_check
    CHECK(record_kind IN ('monitoring','cleaning','receipt','receipt_item'));

ALTER TABLE public.inspect_record_evidence
  DROP CONSTRAINT inspect_record_evidence_scope_check,
  ADD CONSTRAINT inspect_record_evidence_scope_check CHECK(
    (record_kind='monitoring' AND monitoring_record_id IS NOT NULL AND cleaning_record_id IS NULL AND receipt_id IS NULL AND receipt_item_id IS NULL)
    OR
    (record_kind='cleaning' AND cleaning_record_id IS NOT NULL AND monitoring_record_id IS NULL AND receipt_id IS NULL AND receipt_item_id IS NULL)
    OR
    (record_kind='receipt' AND receipt_id IS NOT NULL AND monitoring_record_id IS NULL AND cleaning_record_id IS NULL AND receipt_item_id IS NULL)
    OR
    (record_kind='receipt_item' AND receipt_item_id IS NOT NULL AND monitoring_record_id IS NULL AND cleaning_record_id IS NULL AND receipt_id IS NULL)
  );

ALTER TABLE public.inspect_record_evidence
  ADD CONSTRAINT inspect_record_evidence_receipt_fk
    FOREIGN KEY(receipt_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_receipts(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
  ADD CONSTRAINT inspect_record_evidence_receipt_item_fk
    FOREIGN KEY(receipt_item_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_receipt_items(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT;

CREATE INDEX inspect_record_evidence_receipt_idx
  ON public.inspect_record_evidence(receipt_id,uploaded_at)
  WHERE receipt_id IS NOT NULL;
CREATE INDEX inspect_record_evidence_receipt_item_idx
  ON public.inspect_record_evidence(receipt_item_id,uploaded_at)
  WHERE receipt_item_id IS NOT NULL;

CREATE OR REPLACE FUNCTION private.inspect_can_access_record_evidence(
  _record_kind text,_record_id uuid
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $function$
DECLARE v_org uuid; v_est uuid; v_actor uuid:=(SELECT auth.uid()); v_author uuid;
BEGIN
  IF v_actor IS NULL OR _record_id IS NULL THEN RETURN false; END IF;
  IF _record_kind='monitoring' THEN
    SELECT inspect_organisation_id,establishment_id,recorded_by INTO v_org,v_est,v_author
    FROM public.inspect_monitoring_records WHERE id=_record_id;
  ELSIF _record_kind='cleaning' THEN
    SELECT inspect_organisation_id,establishment_id,performed_by INTO v_org,v_est,v_author
    FROM public.inspect_cleaning_records WHERE id=_record_id;
  ELSIF _record_kind='receipt' THEN
    SELECT inspect_organisation_id,establishment_id,received_by INTO v_org,v_est,v_author
    FROM public.inspect_receipts WHERE id=_record_id;
  ELSIF _record_kind='receipt_item' THEN
    SELECT inspect_organisation_id,establishment_id,created_by INTO v_org,v_est,v_author
    FROM public.inspect_receipt_items WHERE id=_record_id;
  ELSE
    RETURN false;
  END IF;
  IF v_org IS NULL OR v_est IS NULL THEN RETURN false; END IF;
  RETURN (
    v_author=v_actor
    AND private.inspect_has_active_establishment_role(v_org,v_est,ARRAY['staff','manager','haccp_responsible']::text[])
  ) OR private.inspect_has_active_establishment_role(v_org,v_est,ARRAY['manager','haccp_responsible']::text[]);
END;
$function$;

DROP POLICY IF EXISTS inspect_record_evidence_select ON public.inspect_record_evidence;
CREATE POLICY inspect_record_evidence_select
ON public.inspect_record_evidence FOR SELECT TO authenticated
USING (
  CASE record_kind
    WHEN 'monitoring' THEN private.inspect_can_access_record_evidence('monitoring',monitoring_record_id)
    WHEN 'cleaning' THEN private.inspect_can_access_record_evidence('cleaning',cleaning_record_id)
    WHEN 'receipt' THEN private.inspect_can_access_record_evidence('receipt',receipt_id)
    WHEN 'receipt_item' THEN private.inspect_can_access_record_evidence('receipt_item',receipt_item_id)
    ELSE false
  END
);

DROP POLICY IF EXISTS inspect_evidencias_read_linked ON storage.objects;
CREATE POLICY inspect_evidencias_read_linked
ON storage.objects FOR SELECT TO authenticated
USING(
  bucket_id='inspect-evidencias'
  AND EXISTS(
    SELECT 1 FROM public.inspect_record_evidence e
    WHERE e.storage_path=objects.name
      AND private.inspect_can_access_record_evidence(
        e.record_kind,
        COALESCE(e.monitoring_record_id,e.cleaning_record_id,e.receipt_id,e.receipt_item_id)
      )
  )
);

CREATE OR REPLACE FUNCTION public.inspect_register_record_evidence(
  _record_kind text,
  _record_id uuid,
  _storage_path text,
  _original_name text,
  _mime_type text,
  _size_bytes bigint
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $function$
DECLARE v_actor uuid:=(SELECT auth.uid()); v_org uuid; v_est uuid; v_id uuid; v_folders text[];
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
  IF _record_kind IS NULL OR _record_kind NOT IN ('monitoring','cleaning','receipt','receipt_item') OR _record_id IS NULL THEN
    RAISE EXCEPTION 'Registo de evidência inválido' USING ERRCODE='22023';
  END IF;
  IF NOT private.inspect_can_access_record_evidence(_record_kind,_record_id) THEN
    RAISE EXCEPTION 'Sem permissão para anexar evidência a este registo' USING ERRCODE='42501';
  END IF;
  IF _original_name IS NULL OR length(btrim(_original_name)) NOT BETWEEN 1 AND 255
     OR _mime_type IS NULL OR _mime_type NOT IN ('application/pdf','image/jpeg','image/png')
     OR _size_bytes IS NULL OR _size_bytes NOT BETWEEN 1 AND 10485760 THEN
    RAISE EXCEPTION 'Ficheiro inválido ou acima do limite de 10 MB' USING ERRCODE='22023';
  END IF;
  IF _record_kind='monitoring' THEN
    SELECT inspect_organisation_id,establishment_id INTO v_org,v_est FROM public.inspect_monitoring_records WHERE id=_record_id;
  ELSIF _record_kind='cleaning' THEN
    SELECT inspect_organisation_id,establishment_id INTO v_org,v_est FROM public.inspect_cleaning_records WHERE id=_record_id;
  ELSIF _record_kind='receipt' THEN
    SELECT inspect_organisation_id,establishment_id INTO v_org,v_est FROM public.inspect_receipts WHERE id=_record_id;
  ELSE
    SELECT inspect_organisation_id,establishment_id INTO v_org,v_est FROM public.inspect_receipt_items WHERE id=_record_id;
  END IF;
  IF _storage_path IS NULL OR length(_storage_path)>1024 THEN
    RAISE EXCEPTION 'Caminho de Storage inválido' USING ERRCODE='22023';
  END IF;
  v_folders:=storage.foldername(_storage_path);
  IF cardinality(v_folders)<>5
     OR v_folders[1] IS DISTINCT FROM v_actor::text
     OR v_folders[2] IS DISTINCT FROM v_org::text
     OR v_folders[3] IS DISTINCT FROM v_est::text
     OR v_folders[4] IS DISTINCT FROM _record_kind
     OR v_folders[5] IS DISTINCT FROM _record_id::text THEN
    RAISE EXCEPTION 'Caminho de Storage não corresponde ao registo' USING ERRCODE='22023';
  END IF;
  IF NOT EXISTS(
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id='inspect-evidencias' AND o.name=_storage_path
      AND o.metadata->>'mimetype'=_mime_type
      AND (o.metadata->>'size')::bigint=_size_bytes
  ) THEN
    RAISE EXCEPTION 'O objecto não existe no bucket privado ou os metadados não coincidem' USING ERRCODE='P0002';
  END IF;
  INSERT INTO public.inspect_record_evidence(
    inspect_organisation_id,establishment_id,record_kind,
    monitoring_record_id,cleaning_record_id,receipt_id,receipt_item_id,
    storage_path,original_name,mime_type,size_bytes,uploaded_by
  ) VALUES(
    v_org,v_est,_record_kind,
    CASE WHEN _record_kind='monitoring' THEN _record_id END,
    CASE WHEN _record_kind='cleaning' THEN _record_id END,
    CASE WHEN _record_kind='receipt' THEN _record_id END,
    CASE WHEN _record_kind='receipt_item' THEN _record_id END,
    _storage_path,_original_name,_mime_type,_size_bytes,v_actor
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;
