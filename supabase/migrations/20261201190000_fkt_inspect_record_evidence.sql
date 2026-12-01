-- Shared private evidence attachments for immutable Inspect monitoring and cleaning records.
-- Uploads are user-scoped in Storage; metadata is registered only through an authenticated RPC.

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES(
  'inspect-evidencias','inspect-evidencias',false,10485760,
  ARRAY['application/pdf','image/jpeg','image/png']
)
ON CONFLICT(id) DO UPDATE SET
  name=EXCLUDED.name,
  public=false,
  file_size_limit=EXCLUDED.file_size_limit,
  allowed_mime_types=EXCLUDED.allowed_mime_types;

CREATE TABLE public.inspect_record_evidence(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  record_kind text NOT NULL CHECK(record_kind IN ('monitoring','cleaning')),
  monitoring_record_id uuid NULL,
  cleaning_record_id uuid NULL,
  storage_path text NOT NULL UNIQUE,
  original_name text NOT NULL CHECK(length(btrim(original_name)) BETWEEN 1 AND 255),
  mime_type text NOT NULL CHECK(mime_type IN ('application/pdf','image/jpeg','image/png')),
  size_bytes bigint NOT NULL CHECK(size_bytes BETWEEN 1 AND 10485760),
  uploaded_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  uploaded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_record_evidence_scope_check CHECK(
    (record_kind='monitoring' AND monitoring_record_id IS NOT NULL AND cleaning_record_id IS NULL)
    OR
    (record_kind='cleaning' AND cleaning_record_id IS NOT NULL AND monitoring_record_id IS NULL)
  ),
  CONSTRAINT inspect_record_evidence_monitoring_fk
    FOREIGN KEY(monitoring_record_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_monitoring_records(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_record_evidence_cleaning_fk
    FOREIGN KEY(cleaning_record_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_cleaning_records(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT
);
CREATE INDEX inspect_record_evidence_monitoring_idx
  ON public.inspect_record_evidence(monitoring_record_id,uploaded_at)
  WHERE monitoring_record_id IS NOT NULL;
CREATE INDEX inspect_record_evidence_cleaning_idx
  ON public.inspect_record_evidence(cleaning_record_id,uploaded_at)
  WHERE cleaning_record_id IS NOT NULL;

CREATE OR REPLACE FUNCTION private.inspect_can_access_record_evidence(
  _record_kind text,_record_id uuid
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $function$
DECLARE v_org uuid; v_est uuid; v_actor uuid:=(SELECT auth.uid()); v_author uuid;
BEGIN
  IF v_actor IS NULL THEN RETURN false; END IF;
  IF _record_kind='monitoring' THEN
    SELECT inspect_organisation_id,establishment_id,recorded_by
      INTO v_org,v_est,v_author
    FROM public.inspect_monitoring_records WHERE id=_record_id;
  ELSIF _record_kind='cleaning' THEN
    SELECT inspect_organisation_id,establishment_id,performed_by
      INTO v_org,v_est,v_author
    FROM public.inspect_cleaning_records WHERE id=_record_id;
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
REVOKE ALL ON FUNCTION private.inspect_can_access_record_evidence(text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_can_access_record_evidence(text,uuid) TO authenticated;

ALTER TABLE public.inspect_record_evidence ENABLE ROW LEVEL SECURITY;
CREATE POLICY inspect_record_evidence_select
ON public.inspect_record_evidence FOR SELECT TO authenticated
USING (
  CASE record_kind
    WHEN 'monitoring' THEN private.inspect_can_access_record_evidence('monitoring',monitoring_record_id)
    WHEN 'cleaning' THEN private.inspect_can_access_record_evidence('cleaning',cleaning_record_id)
    ELSE false
  END
);
REVOKE ALL ON TABLE public.inspect_record_evidence FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.inspect_record_evidence TO authenticated;
GRANT SELECT,INSERT ON TABLE public.inspect_record_evidence TO service_role;

CREATE POLICY inspect_evidencias_upload
ON storage.objects FOR INSERT TO authenticated
WITH CHECK(
  bucket_id='inspect-evidencias'
  AND cardinality(storage.foldername(name))=5
  AND (storage.foldername(name))[1]=(SELECT auth.uid())::text
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}
  AND (storage.foldername(name))[3] ~* '^[0-9a-f-]{36}$'
  AND (storage.foldername(name))[4] IN ('monitoring','cleaning')
  AND (storage.foldername(name))[5] ~* '^[0-9a-f-]{36}$'
  AND (
    ((storage.foldername(name))[4]='monitoring'
      AND private.inspect_can_access_record_evidence('monitoring',((storage.foldername(name))[5])::uuid))
    OR
    ((storage.foldername(name))[4]='cleaning'
      AND private.inspect_can_access_record_evidence('cleaning',((storage.foldername(name))[5])::uuid))
  )
);

CREATE POLICY inspect_evidencias_read_linked
ON storage.objects FOR SELECT TO authenticated
USING(
  bucket_id='inspect-evidencias'
  AND EXISTS(
    SELECT 1 FROM public.inspect_record_evidence e
    WHERE e.storage_path=objects.name
      AND (
        (e.record_kind='monitoring' AND private.inspect_can_access_record_evidence('monitoring',e.monitoring_record_id))
        OR
        (e.record_kind='cleaning' AND private.inspect_can_access_record_evidence('cleaning',e.cleaning_record_id))
      )
  )
);

CREATE POLICY inspect_evidencias_delete_unlinked_own
ON storage.objects FOR DELETE TO authenticated
USING(
  bucket_id='inspect-evidencias'
  AND cardinality(storage.foldername(name))=5
  AND (storage.foldername(name))[1]=(SELECT auth.uid())::text
  AND NOT EXISTS(SELECT 1 FROM public.inspect_record_evidence e WHERE e.storage_path=objects.name)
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
  IF _record_kind NOT IN ('monitoring','cleaning') OR _record_id IS NULL THEN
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
    SELECT inspect_organisation_id,establishment_id INTO v_org,v_est
    FROM public.inspect_monitoring_records WHERE id=_record_id;
  ELSE
    SELECT inspect_organisation_id,establishment_id INTO v_org,v_est
    FROM public.inspect_cleaning_records WHERE id=_record_id;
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
    inspect_organisation_id,establishment_id,record_kind,monitoring_record_id,cleaning_record_id,
    storage_path,original_name,mime_type,size_bytes,uploaded_by
  ) VALUES(
    v_org,v_est,_record_kind,
    CASE WHEN _record_kind='monitoring' THEN _record_id END,
    CASE WHEN _record_kind='cleaning' THEN _record_id END,
    _storage_path,_original_name,_mime_type,_size_bytes,v_actor
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.inspect_register_record_evidence(text,uuid,text,text,text,bigint) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_register_record_evidence(text,uuid,text,text,text,bigint) TO authenticated;

COMMENT ON TABLE public.inspect_record_evidence IS
  'Anexos privados ligados a execuções imutáveis de monitorização ou higienização Inspect; metadados registados por RPC autenticada.';

  AND (storage.foldername(name))[3] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}
  AND (storage.foldername(name))[4] IN ('monitoring','cleaning')
  AND (storage.foldername(name))[5] ~* '^[0-9a-f-]{36}$'
  AND (
    ((storage.foldername(name))[4]='monitoring'
      AND private.inspect_can_access_record_evidence('monitoring',((storage.foldername(name))[5])::uuid))
    OR
    ((storage.foldername(name))[4]='cleaning'
      AND private.inspect_can_access_record_evidence('cleaning',((storage.foldername(name))[5])::uuid))
  )
);

CREATE POLICY inspect_evidencias_read_linked
ON storage.objects FOR SELECT TO authenticated
USING(
  bucket_id='inspect-evidencias'
  AND EXISTS(
    SELECT 1 FROM public.inspect_record_evidence e
    WHERE e.storage_path=objects.name
      AND (
        (e.record_kind='monitoring' AND private.inspect_can_access_record_evidence('monitoring',e.monitoring_record_id))
        OR
        (e.record_kind='cleaning' AND private.inspect_can_access_record_evidence('cleaning',e.cleaning_record_id))
      )
  )
);

CREATE POLICY inspect_evidencias_delete_unlinked_own
ON storage.objects FOR DELETE TO authenticated
USING(
  bucket_id='inspect-evidencias'
  AND cardinality(storage.foldername(name))=5
  AND (storage.foldername(name))[1]=(SELECT auth.uid())::text
  AND NOT EXISTS(SELECT 1 FROM public.inspect_record_evidence e WHERE e.storage_path=objects.name)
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
  IF _record_kind NOT IN ('monitoring','cleaning') OR _record_id IS NULL THEN
    RAISE EXCEPTION 'Registo de evidência inválido' USING ERRCODE='22023';
  END IF;
  IF NOT private.inspect_can_access_record_evidence(_record_kind,_record_id) THEN
    RAISE EXCEPTION 'Sem permissão para anexar evidência a este registo' USING ERRCODE='42501';
  END IF;
  IF _original_name IS NULL OR length(btrim(_original_name)) NOT BETWEEN 1 AND 255
     OR _mime_type NOT IN ('application/pdf','image/jpeg','image/png')
     OR _size_bytes NOT BETWEEN 1 AND 10485760 THEN
    RAISE EXCEPTION 'Ficheiro inválido ou acima do limite de 10 MB' USING ERRCODE='22023';
  END IF;
  IF _record_kind='monitoring' THEN
    SELECT inspect_organisation_id,establishment_id INTO v_org,v_est
    FROM public.inspect_monitoring_records WHERE id=_record_id;
  ELSE
    SELECT inspect_organisation_id,establishment_id INTO v_org,v_est
    FROM public.inspect_cleaning_records WHERE id=_record_id;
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
    inspect_organisation_id,establishment_id,record_kind,monitoring_record_id,cleaning_record_id,
    storage_path,original_name,mime_type,size_bytes,uploaded_by
  ) VALUES(
    v_org,v_est,_record_kind,
    CASE WHEN _record_kind='monitoring' THEN _record_id END,
    CASE WHEN _record_kind='cleaning' THEN _record_id END,
    _storage_path,_original_name,_mime_type,_size_bytes,v_actor
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.inspect_register_record_evidence(text,uuid,text,text,text,bigint) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_register_record_evidence(text,uuid,text,text,text,bigint) TO authenticated;

COMMENT ON TABLE public.inspect_record_evidence IS
  'Anexos privados ligados a execuções imutáveis de monitorização ou higienização Inspect; metadados registados por RPC autenticada.';

  AND (storage.foldername(name))[4] IN ('monitoring','cleaning')
  AND (storage.foldername(name))[5] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}
  AND (
    ((storage.foldername(name))[4]='monitoring'
      AND private.inspect_can_access_record_evidence('monitoring',((storage.foldername(name))[5])::uuid))
    OR
    ((storage.foldername(name))[4]='cleaning'
      AND private.inspect_can_access_record_evidence('cleaning',((storage.foldername(name))[5])::uuid))
  )
);

CREATE POLICY inspect_evidencias_read_linked
ON storage.objects FOR SELECT TO authenticated
USING(
  bucket_id='inspect-evidencias'
  AND EXISTS(
    SELECT 1 FROM public.inspect_record_evidence e
    WHERE e.storage_path=objects.name
      AND (
        (e.record_kind='monitoring' AND private.inspect_can_access_record_evidence('monitoring',e.monitoring_record_id))
        OR
        (e.record_kind='cleaning' AND private.inspect_can_access_record_evidence('cleaning',e.cleaning_record_id))
      )
  )
);

CREATE POLICY inspect_evidencias_delete_unlinked_own
ON storage.objects FOR DELETE TO authenticated
USING(
  bucket_id='inspect-evidencias'
  AND cardinality(storage.foldername(name))=5
  AND (storage.foldername(name))[1]=(SELECT auth.uid())::text
  AND NOT EXISTS(SELECT 1 FROM public.inspect_record_evidence e WHERE e.storage_path=objects.name)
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
  IF _record_kind NOT IN ('monitoring','cleaning') OR _record_id IS NULL THEN
    RAISE EXCEPTION 'Registo de evidência inválido' USING ERRCODE='22023';
  END IF;
  IF NOT private.inspect_can_access_record_evidence(_record_kind,_record_id) THEN
    RAISE EXCEPTION 'Sem permissão para anexar evidência a este registo' USING ERRCODE='42501';
  END IF;
  IF _original_name IS NULL OR length(btrim(_original_name)) NOT BETWEEN 1 AND 255
     OR _mime_type NOT IN ('application/pdf','image/jpeg','image/png')
     OR _size_bytes NOT BETWEEN 1 AND 10485760 THEN
    RAISE EXCEPTION 'Ficheiro inválido ou acima do limite de 10 MB' USING ERRCODE='22023';
  END IF;
  IF _record_kind='monitoring' THEN
    SELECT inspect_organisation_id,establishment_id INTO v_org,v_est
    FROM public.inspect_monitoring_records WHERE id=_record_id;
  ELSE
    SELECT inspect_organisation_id,establishment_id INTO v_org,v_est
    FROM public.inspect_cleaning_records WHERE id=_record_id;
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
    inspect_organisation_id,establishment_id,record_kind,monitoring_record_id,cleaning_record_id,
    storage_path,original_name,mime_type,size_bytes,uploaded_by
  ) VALUES(
    v_org,v_est,_record_kind,
    CASE WHEN _record_kind='monitoring' THEN _record_id END,
    CASE WHEN _record_kind='cleaning' THEN _record_id END,
    _storage_path,_original_name,_mime_type,_size_bytes,v_actor
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.inspect_register_record_evidence(text,uuid,text,text,text,bigint) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_register_record_evidence(text,uuid,text,text,text,bigint) TO authenticated;

COMMENT ON TABLE public.inspect_record_evidence IS
  'Anexos privados ligados a execuções imutáveis de monitorização ou higienização Inspect; metadados registados por RPC autenticada.';

  AND (
    ((storage.foldername(name))[4]='monitoring'
      AND private.inspect_can_access_record_evidence('monitoring',((storage.foldername(name))[5])::uuid))
    OR
    ((storage.foldername(name))[4]='cleaning'
      AND private.inspect_can_access_record_evidence('cleaning',((storage.foldername(name))[5])::uuid))
  )
);

CREATE POLICY inspect_evidencias_read_linked
ON storage.objects FOR SELECT TO authenticated
USING(
  bucket_id='inspect-evidencias'
  AND EXISTS(
    SELECT 1 FROM public.inspect_record_evidence e
    WHERE e.storage_path=objects.name
      AND (
        (e.record_kind='monitoring' AND private.inspect_can_access_record_evidence('monitoring',e.monitoring_record_id))
        OR
        (e.record_kind='cleaning' AND private.inspect_can_access_record_evidence('cleaning',e.cleaning_record_id))
      )
  )
);

CREATE POLICY inspect_evidencias_delete_unlinked_own
ON storage.objects FOR DELETE TO authenticated
USING(
  bucket_id='inspect-evidencias'
  AND cardinality(storage.foldername(name))=5
  AND (storage.foldername(name))[1]=(SELECT auth.uid())::text
  AND NOT EXISTS(SELECT 1 FROM public.inspect_record_evidence e WHERE e.storage_path=objects.name)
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
  IF _record_kind NOT IN ('monitoring','cleaning') OR _record_id IS NULL THEN
    RAISE EXCEPTION 'Registo de evidência inválido' USING ERRCODE='22023';
  END IF;
  IF NOT private.inspect_can_access_record_evidence(_record_kind,_record_id) THEN
    RAISE EXCEPTION 'Sem permissão para anexar evidência a este registo' USING ERRCODE='42501';
  END IF;
  IF _original_name IS NULL OR length(btrim(_original_name)) NOT BETWEEN 1 AND 255
     OR _mime_type NOT IN ('application/pdf','image/jpeg','image/png')
     OR _size_bytes NOT BETWEEN 1 AND 10485760 THEN
    RAISE EXCEPTION 'Ficheiro inválido ou acima do limite de 10 MB' USING ERRCODE='22023';
  END IF;
  IF _record_kind='monitoring' THEN
    SELECT inspect_organisation_id,establishment_id INTO v_org,v_est
    FROM public.inspect_monitoring_records WHERE id=_record_id;
  ELSE
    SELECT inspect_organisation_id,establishment_id INTO v_org,v_est
    FROM public.inspect_cleaning_records WHERE id=_record_id;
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
    inspect_organisation_id,establishment_id,record_kind,monitoring_record_id,cleaning_record_id,
    storage_path,original_name,mime_type,size_bytes,uploaded_by
  ) VALUES(
    v_org,v_est,_record_kind,
    CASE WHEN _record_kind='monitoring' THEN _record_id END,
    CASE WHEN _record_kind='cleaning' THEN _record_id END,
    _storage_path,_original_name,_mime_type,_size_bytes,v_actor
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.inspect_register_record_evidence(text,uuid,text,text,text,bigint) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_register_record_evidence(text,uuid,text,text,text,bigint) TO authenticated;

COMMENT ON TABLE public.inspect_record_evidence IS
  'Anexos privados ligados a execuções imutáveis de monitorização ou higienização Inspect; metadados registados por RPC autenticada.';
