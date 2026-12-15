BEGIN;

-- Finance documents are a separately delegated capability. Reading ordinary
-- finance records does not automatically grant access to their attachments.
ALTER TABLE private.finance_member_capabilities
  DROP CONSTRAINT finance_member_capabilities_capability_check;
ALTER TABLE private.finance_member_capabilities
  ADD CONSTRAINT finance_member_capabilities_capability_check
  CHECK (capability IN (
    'view_finance','manage_items','manage_transactions',
    'reconcile_transactions','manage_accounts','manage_imports',
    'view_documents','manage_documents'
  ));

CREATE OR REPLACE FUNCTION private.finance_has_capability(_workspace_id uuid,_capability text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.fkt_account_approvals aa
      WHERE aa.user_id=(SELECT auth.uid()) AND aa.status IN ('pending','approved')
    )
    AND _workspace_id IS NOT NULL
    AND _capability IN ('view_finance','manage_items','manage_transactions',
      'reconcile_transactions','manage_accounts','manage_imports',
      'manage_settings','view_documents','manage_documents')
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

CREATE OR REPLACE FUNCTION public.fkt_finance_grant_capability(
  _workspace_id uuid,_user_id uuid,_capability text,_note text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE _grant_id uuid;
BEGIN
  IF NOT private.finance_has_capability(_workspace_id,'manage_settings') THEN
    RAISE EXCEPTION 'Apenas o Owner pode conceder permissões Finance' USING ERRCODE='42501';
  END IF;
  IF _capability IS NULL OR _capability NOT IN (
    'view_finance','manage_items','manage_transactions','reconcile_transactions',
    'manage_accounts','manage_imports','view_documents','manage_documents'
  ) THEN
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

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('fkt-finance-documents','fkt-finance-documents',false,10485760,
  ARRAY['application/pdf','image/jpeg','image/png','image/webp']::text[])
ON CONFLICT(id) DO NOTHING;

DO $$
DECLARE b storage.buckets%ROWTYPE;
BEGIN
  SELECT * INTO b FROM storage.buckets WHERE id='fkt-finance-documents';
  IF NOT FOUND OR b.public IS DISTINCT FROM false
    OR b.file_size_limit IS DISTINCT FROM 10485760
    OR b.allowed_mime_types IS DISTINCT FROM ARRAY['application/pdf','image/jpeg','image/png','image/webp']::text[] THEN
    RAISE EXCEPTION 'O bucket fkt-finance-documents existe com configuração incompatível';
  END IF;
END $$;

CREATE TABLE public.finance_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  item_id uuid,
  transaction_id uuid,
  storage_bucket text NOT NULL DEFAULT 'fkt-finance-documents'
    CHECK (storage_bucket='fkt-finance-documents'),
  storage_path text NOT NULL UNIQUE,
  original_name text NOT NULL CHECK (char_length(btrim(original_name)) BETWEEN 1 AND 180),
  media_type text NOT NULL CHECK (media_type IN ('application/pdf','image/jpeg','image/png','image/webp')),
  file_size bigint NOT NULL CHECK (file_size BETWEEN 1 AND 10485760),
  checksum_sha256 text CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[a-f0-9]{64}$'),
  uploaded_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT finance_documents_exactly_one_parent CHECK (
    (item_id IS NOT NULL AND transaction_id IS NULL)
    OR (item_id IS NULL AND transaction_id IS NOT NULL)
  ),
  CONSTRAINT finance_documents_item_workspace_fk FOREIGN KEY(item_id,workspace_id)
    REFERENCES public.finance_items(id,workspace_id) ON DELETE CASCADE,
  CONSTRAINT finance_documents_transaction_workspace_fk FOREIGN KEY(transaction_id,workspace_id)
    REFERENCES public.finance_transactions(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX finance_documents_workspace_created_idx
  ON public.finance_documents(workspace_id,created_at DESC);
CREATE INDEX finance_documents_item_idx ON public.finance_documents(item_id) WHERE item_id IS NOT NULL;
CREATE INDEX finance_documents_transaction_idx ON public.finance_documents(transaction_id) WHERE transaction_id IS NOT NULL;

ALTER TABLE public.finance_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.finance_documents FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.finance_documents TO authenticated;
CREATE POLICY finance_documents_select ON public.finance_documents
  FOR SELECT TO authenticated
  USING (private.finance_has_capability(workspace_id,'view_documents'));

CREATE OR REPLACE FUNCTION public.fkt_finance_document_permissions(_workspace_id uuid)
RETURNS TABLE(can_view boolean,can_manage boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $function$
  SELECT (private.finance_has_capability(_workspace_id,'view_documents') OR private.finance_has_capability(_workspace_id,'manage_documents')),
         private.finance_has_capability(_workspace_id,'manage_documents');
$function$;
REVOKE ALL ON FUNCTION public.fkt_finance_document_permissions(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_finance_document_permissions(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_finance_register_document(
  _workspace_id uuid,_record_type text,_record_id uuid,_storage_path text,
  _original_name text,_media_type text,_file_size bigint,_checksum_sha256 text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE _document_id uuid; _expected_path text; _object storage.objects%ROWTYPE;
BEGIN
  IF NOT private.finance_has_capability(_workspace_id,'manage_documents') THEN
    RAISE EXCEPTION 'Sem autorização para anexar documentos financeiros' USING ERRCODE='42501';
  END IF;
  IF _record_type NOT IN ('item','transaction')
    OR _original_name IS NULL OR char_length(btrim(_original_name)) NOT BETWEEN 1 AND 180
    OR _media_type NOT IN ('application/pdf','image/jpeg','image/png','image/webp')
    OR _file_size NOT BETWEEN 1 AND 10485760
    OR (_checksum_sha256 IS NOT NULL AND _checksum_sha256 !~ '^[a-f0-9]{64}$') THEN
    RAISE EXCEPTION 'Metadados do documento inválidos' USING ERRCODE='22023';
  END IF;
  _expected_path:=_workspace_id::text||'/'||_record_type||'/'||_record_id::text||'/'||
    split_part(_storage_path,'/',4);
  IF _storage_path IS DISTINCT FROM _expected_path
    OR split_part(_storage_path,'/',4) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    OR split_part(_storage_path,'/',5)<>'' THEN
    RAISE EXCEPTION 'O caminho do documento não corresponde ao registo financeiro' USING ERRCODE='22023';
  END IF;
  IF _record_type='item' AND NOT EXISTS (
    SELECT 1 FROM public.finance_items WHERE id=_record_id AND workspace_id=_workspace_id
  ) THEN
    RAISE EXCEPTION 'Compromisso inexistente neste workspace' USING ERRCODE='23503';
  ELSIF _record_type='transaction' AND NOT EXISTS (
    SELECT 1 FROM public.finance_transactions WHERE id=_record_id AND workspace_id=_workspace_id
  ) THEN
    RAISE EXCEPTION 'Movimento inexistente neste workspace' USING ERRCODE='23503';
  END IF;
  SELECT * INTO _object FROM storage.objects
    WHERE bucket_id='fkt-finance-documents' AND name=_storage_path;
  IF NOT FOUND OR COALESCE((_object.metadata->>'size')::bigint,_file_size)<>_file_size
    OR COALESCE(_object.metadata->>'mimetype',_media_type)<>_media_type THEN
    RAISE EXCEPTION 'O ficheiro não existe ou os metadados não correspondem ao upload' USING ERRCODE='23503';
  END IF;
  INSERT INTO public.finance_documents(
    workspace_id,item_id,transaction_id,storage_path,original_name,media_type,file_size,
    checksum_sha256,uploaded_by
  ) VALUES (
    _workspace_id,CASE WHEN _record_type='item' THEN _record_id END,
    CASE WHEN _record_type='transaction' THEN _record_id END,
    _storage_path,btrim(_original_name),_media_type,_file_size,_checksum_sha256,(SELECT auth.uid())
  ) RETURNING id INTO _document_id;
  RETURN _document_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_finance_register_document(uuid,text,uuid,text,text,text,bigint,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_finance_register_document(uuid,text,uuid,text,text,text,bigint,text) TO authenticated;

DROP POLICY IF EXISTS fkt_finance_documents_upload ON storage.objects;
CREATE POLICY fkt_finance_documents_upload ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id='fkt-finance-documents'
    AND CASE
      WHEN split_part(name,'/',1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND split_part(name,'/',2) IN ('item','transaction')
        AND split_part(name,'/',3) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND split_part(name,'/',4) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND split_part(name,'/',5)=''
      THEN private.finance_has_capability(split_part(name,'/',1)::uuid,'manage_documents')
        AND (
          (split_part(name,'/',2)='item' AND EXISTS (
            SELECT 1 FROM public.finance_items i
            WHERE i.id=split_part(name,'/',3)::uuid AND i.workspace_id=split_part(name,'/',1)::uuid
          ))
          OR
          (split_part(name,'/',2)='transaction' AND EXISTS (
            SELECT 1 FROM public.finance_transactions t
            WHERE t.id=split_part(name,'/',3)::uuid AND t.workspace_id=split_part(name,'/',1)::uuid
          ))
        )
      ELSE false
    END
  );

DROP POLICY IF EXISTS fkt_finance_documents_read ON storage.objects;
CREATE POLICY fkt_finance_documents_read ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id='fkt-finance-documents'
    AND EXISTS (
      SELECT 1 FROM public.finance_documents d
      WHERE d.workspace_id=split_part(name,'/',1)::uuid
        AND d.storage_bucket=bucket_id AND d.storage_path=name
        AND (private.finance_has_capability(d.workspace_id,'view_documents') OR private.finance_has_capability(d.workspace_id,'manage_documents'))
    )
  );

DROP POLICY IF EXISTS fkt_finance_documents_cleanup ON storage.objects;
CREATE POLICY fkt_finance_documents_cleanup ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id='fkt-finance-documents'
    AND split_part(name,'/',1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
CREATE TRIGGER finance_documents_audit
AFTER INSERT OR UPDATE OR DELETE ON public.finance_documents
FOR EACH ROW EXECUTE FUNCTION private.finance_write_audit_event();

COMMENT ON TABLE public.finance_documents IS
  'Metadados de anexos financeiros privados. O conteúdo é armazenado no bucket privado fkt-finance-documents e só é acessível com capacidade documental explícita.';
COMMENT ON FUNCTION public.fkt_finance_register_document(uuid,text,uuid,text,text,text,bigint,text) IS
  'Regista metadados após upload privado, validando autorização, registo pai, caminho, tipo, tamanho e objecto Storage.';

COMMIT;

    AND private.finance_has_capability(split_part(name,'/',1)::uuid,'manage_documents')
    AND NOT EXISTS (
      SELECT 1 FROM public.finance_documents d
      WHERE d.storage_bucket=bucket_id AND d.storage_path=name
    )
  );

CREATE TRIGGER finance_documents_audit
AFTER INSERT OR UPDATE OR DELETE ON public.finance_documents
FOR EACH ROW EXECUTE FUNCTION private.finance_write_audit_event();

COMMENT ON TABLE public.finance_documents IS
  'Metadados de anexos financeiros privados. O conteúdo é armazenado no bucket privado fkt-finance-documents e só é acessível com capacidade documental explícita.';
COMMENT ON FUNCTION public.fkt_finance_register_document(uuid,text,uuid,text,text,text,bigint,text) IS
  'Regista metadados após upload privado, validando autorização, registo pai, caminho, tipo, tamanho e objecto Storage.';

COMMIT;
