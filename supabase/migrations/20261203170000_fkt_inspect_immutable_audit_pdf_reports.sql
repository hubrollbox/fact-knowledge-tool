-- FKT Inspect: immutable PDF artefacts tied to exact audit submissions.
-- Local/CI only. Do not apply remotely without explicit approval.

INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES ('inspect-relatorios','inspect-relatorios',false,20971520,ARRAY['application/pdf']::text[])
ON CONFLICT (id) DO UPDATE SET
  public=false,
  file_size_limit=EXCLUDED.file_size_limit,
  allowed_mime_types=EXCLUDED.allowed_mime_types;

CREATE TABLE public.inspect_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  audit_id uuid NOT NULL,
  submission_id uuid NOT NULL,
  bucket_id text NOT NULL DEFAULT 'inspect-relatorios'
    CHECK (bucket_id='inspect-relatorios'),
  storage_path text NOT NULL,
  file_sha256 text NOT NULL CHECK (file_sha256 ~ '^[0-9a-f]{64}$'),
  mime_type text NOT NULL DEFAULT 'application/pdf'
    CHECK (mime_type='application/pdf'),
  size_bytes bigint NOT NULL CHECK (size_bytes BETWEEN 1 AND 20971520),
  generator_version text NOT NULL CHECK (length(btrim(generator_version)) BETWEEN 1 AND 80),
  generated_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  generated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_reports_submission_scope_fk
    FOREIGN KEY (submission_id,audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audit_submissions(id,audit_id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_reports_submission_version_unique
    UNIQUE (submission_id,generator_version),
  CONSTRAINT inspect_reports_id_scope_unique
    UNIQUE (id,audit_id,inspect_organisation_id)
);

CREATE INDEX inspect_reports_audit_history_idx
  ON public.inspect_reports(audit_id,generated_at DESC,id);

ALTER TABLE public.inspect_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.inspect_reports FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.inspect_reports TO authenticated;

CREATE POLICY inspect_reports_select_internal
  ON public.inspect_reports FOR SELECT TO authenticated
  USING (
    private.inspect_is_audit_workspace_manager(audit_id)
    OR private.inspect_has_active_audit_assignment(
      audit_id,ARRAY['auditor','reviewer','observer']
    )
  );

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_report_immutable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'Relatórios emitidos são imutáveis; uma nova versão do gerador cria outro artefacto'
    USING ERRCODE='check_violation';
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_audit_report_immutable()
  FROM PUBLIC,anon,authenticated;

CREATE TRIGGER inspect_reports_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_reports
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_report_immutable();

CREATE OR REPLACE FUNCTION private.inspect_get_audit_submission_report_payload(
  _submission_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _submission public.inspect_audit_submissions%ROWTYPE;
  _audit_status text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
  END IF;

  SELECT s.* INTO _submission
  FROM public.inspect_audit_submissions s
  WHERE s.id=_submission_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submissão inexistente' USING ERRCODE='P0002';
  END IF;
  SELECT a.status INTO _audit_status
  FROM public.inspect_audits a
  WHERE a.id=_submission.audit_id;
  IF private.inspect_is_audit_workspace_manager(_submission.audit_id) IS NOT TRUE
    AND private.inspect_has_active_audit_assignment(
      _submission.audit_id,ARRAY['auditor','reviewer','observer']
    ) IS NOT TRUE THEN
    RAISE EXCEPTION 'Sem permissão para gerar relatório desta submissão'
      USING ERRCODE='42501';
  END IF;
  IF _audit_status NOT IN ('submitted','closed') THEN
    RAISE EXCEPTION 'Só é possível gerar relatório de auditoria submetida ou fechada'
      USING ERRCODE='check_violation';
  END IF;
  IF encode(extensions.digest(convert_to(_submission.snapshot::text,'UTF8'),'sha256'),'hex')
    IS DISTINCT FROM _submission.snapshot_hash THEN
    RAISE EXCEPTION 'O hash do snapshot não corresponde ao conteúdo persistido'
      USING ERRCODE='integrity_constraint_violation';
  END IF;

  RETURN jsonb_build_object(
    'submission_id',_submission.id,
    'audit_id',_submission.audit_id,
    'inspect_organisation_id',_submission.inspect_organisation_id,
    'establishment_id',_submission.establishment_id,
    'submission_number',_submission.submission_number,
    'submission_kind',_submission.submission_kind,
    'previous_submission_id',_submission.previous_submission_id,
    'amendment_reason',_submission.amendment_reason,
    'snapshot_schema_version',_submission.snapshot_schema_version,
    'snapshot_hash',_submission.snapshot_hash,
    'submitted_at',_submission.submitted_at,
    'submitted_by',_submission.submitted_by,
    'snapshot',_submission.snapshot
  );
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_get_audit_submission_report_payload(uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_get_audit_submission_report_payload(uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_get_audit_submission_report_payload(
  _submission_id uuid
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_get_audit_submission_report_payload(_submission_id);
$function$;
REVOKE ALL ON FUNCTION public.inspect_get_audit_submission_report_payload(uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_get_audit_submission_report_payload(uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION private.inspect_register_audit_report(
  _submission_id uuid,
  _storage_path text,
  _file_sha256 text,
  _size_bytes bigint,
  _generator_version text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _submission public.inspect_audit_submissions%ROWTYPE;
  _audit_status text;
  _report_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
  END IF;
  SELECT s.* INTO _submission
  FROM public.inspect_audit_submissions s
  WHERE s.id=_submission_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submissão inexistente' USING ERRCODE='P0002';
  END IF;
  SELECT a.status INTO _audit_status
  FROM public.inspect_audits a
  WHERE a.id=_submission.audit_id;
  IF private.inspect_is_audit_workspace_manager(_submission.audit_id) IS NOT TRUE
    AND private.inspect_has_active_audit_assignment(
      _submission.audit_id,ARRAY['auditor','reviewer','observer']
    ) IS NOT TRUE THEN
    RAISE EXCEPTION 'Sem permissão para registar relatório desta submissão'
      USING ERRCODE='42501';
  END IF;
  IF _audit_status NOT IN ('submitted','closed') THEN
    RAISE EXCEPTION 'A auditoria não está submetida nem fechada'
      USING ERRCODE='check_violation';
  END IF;
  IF _storage_path IS NULL OR _storage_path !~ (
    '^'||_submission.inspect_organisation_id::text||'/'||
    _submission.audit_id::text||'/'||_submission.id::text||
    '/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.pdf$'
  ) THEN
    RAISE EXCEPTION 'Caminho Storage inválido' USING ERRCODE='22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id='inspect-relatorios'
      AND o.name=_storage_path
  ) THEN
    RAISE EXCEPTION 'O objecto PDF não existe no bucket privado'
      USING ERRCODE='foreign_key_violation';
  END IF;
  IF _file_sha256 IS NULL OR _file_sha256 !~ '^[0-9a-f]{64}$'
    OR _size_bytes IS NULL OR _size_bytes NOT BETWEEN 1 AND 20971520
    OR _generator_version IS DISTINCT FROM 'inspect-audit-pdf-v1' THEN
    RAISE EXCEPTION 'Metadados do relatório inválidos' USING ERRCODE='22023';
  END IF;
  IF encode(extensions.digest(convert_to(_submission.snapshot::text,'UTF8'),'sha256'),'hex')
    IS DISTINCT FROM _submission.snapshot_hash THEN
    RAISE EXCEPTION 'O hash do snapshot não corresponde ao conteúdo persistido'
      USING ERRCODE='integrity_constraint_violation';
  END IF;

  INSERT INTO public.inspect_reports(
    inspect_organisation_id,establishment_id,audit_id,submission_id,
    bucket_id,storage_path,file_sha256,mime_type,size_bytes,
    generator_version,generated_by
  ) VALUES (
    _submission.inspect_organisation_id,_submission.establishment_id,
    _submission.audit_id,_submission.id,'inspect-relatorios',_storage_path,
    _file_sha256,'application/pdf',_size_bytes,_generator_version,auth.uid()
  ) RETURNING id INTO _report_id;
  RETURN _report_id;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_register_audit_report(uuid,text,text,bigint,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_register_audit_report(uuid,text,text,bigint,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_register_audit_report(
  _submission_id uuid,
  _storage_path text,
  _file_sha256 text,
  _size_bytes bigint,
  _generator_version text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_register_audit_report(
    _submission_id,_storage_path,_file_sha256,_size_bytes,_generator_version
  );
$function$;
REVOKE ALL ON FUNCTION public.inspect_register_audit_report(uuid,text,text,bigint,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_register_audit_report(uuid,text,text,bigint,text)
  TO authenticated;

COMMENT ON TABLE public.inspect_reports IS
  'Artefactos PDF privados e imutáveis, cada um ligado a uma submissão concreta da auditoria.';
COMMENT ON FUNCTION public.inspect_get_audit_submission_report_payload(uuid) IS
  'Devolve o snapshot imutável para geração do PDF após autorização e verificação SHA-256 no servidor.';
COMMENT ON FUNCTION public.inspect_register_audit_report(uuid,text,text,bigint,text) IS
  'Regista metadados de PDF no Storage privado, com autorização, integridade e versão do gerador.';

    OR _size_bytes IS NULL OR _size_bytes NOT BETWEEN 1 AND 20971520
    OR _generator_version IS DISTINCT FROM 'inspect-audit-pdf-v1' THEN
    RAISE EXCEPTION 'Metadados do relatório inválidos' USING ERRCODE='22023';
  END IF;
  IF encode(extensions.digest(convert_to(_submission.snapshot::text,'UTF8'),'sha256'),'hex')
    IS DISTINCT FROM _submission.snapshot_hash THEN
    RAISE EXCEPTION 'O hash do snapshot não corresponde ao conteúdo persistido'
      USING ERRCODE='integrity_constraint_violation';
  END IF;

  INSERT INTO public.inspect_reports(
    inspect_organisation_id,establishment_id,audit_id,submission_id,
    bucket_id,storage_path,file_sha256,mime_type,size_bytes,
    generator_version,generated_by
  ) VALUES (
    _submission.inspect_organisation_id,_submission.establishment_id,
    _submission.audit_id,_submission.id,'inspect-relatorios',_storage_path,
    _file_sha256,'application/pdf',_size_bytes,_generator_version,auth.uid()
  ) RETURNING id INTO _report_id;
  RETURN _report_id;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_register_audit_report(uuid,text,text,bigint,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_register_audit_report(uuid,text,text,bigint,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_register_audit_report(
  _submission_id uuid,
  _storage_path text,
  _file_sha256 text,
  _size_bytes bigint,
  _generator_version text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_register_audit_report(
    _submission_id,_storage_path,_file_sha256,_size_bytes,_generator_version
  );
$function$;
REVOKE ALL ON FUNCTION public.inspect_register_audit_report(uuid,text,text,bigint,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_register_audit_report(uuid,text,text,bigint,text)
  TO authenticated;

COMMENT ON TABLE public.inspect_reports IS
  'Artefactos PDF privados e imutáveis, cada um ligado a uma submissão concreta da auditoria.';
COMMENT ON FUNCTION public.inspect_get_audit_submission_report_payload(uuid) IS
  'Devolve o snapshot imutável para geração do PDF após autorização e verificação SHA-256 no servidor.';
COMMENT ON FUNCTION public.inspect_register_audit_report(uuid,text,text,bigint,text) IS
  'Regista metadados de PDF no Storage privado, com autorização, integridade e versão do gerador.';

    OR _size_bytes IS NULL OR _size_bytes NOT BETWEEN 1 AND 20971520
    OR _generator_version IS DISTINCT FROM 'inspect-audit-pdf-v1' THEN
    RAISE EXCEPTION 'Metadados do relatório inválidos' USING ERRCODE='22023';
  END IF;
  IF encode(extensions.digest(convert_to(_submission.snapshot::text,'UTF8'),'sha256'),'hex')
    IS DISTINCT FROM _submission.snapshot_hash THEN
    RAISE EXCEPTION 'O hash do snapshot não corresponde ao conteúdo persistido'
      USING ERRCODE='integrity_constraint_violation';
  END IF;

  INSERT INTO public.inspect_reports(
    inspect_organisation_id,establishment_id,audit_id,submission_id,
    bucket_id,storage_path,file_sha256,mime_type,size_bytes,
    generator_version,generated_by
  ) VALUES (
    _submission.inspect_organisation_id,_submission.establishment_id,
    _submission.audit_id,_submission.id,'inspect-relatorios',_storage_path,
    _file_sha256,'application/pdf',_size_bytes,_generator_version,auth.uid()
  ) RETURNING id INTO _report_id;
  RETURN _report_id;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_register_audit_report(uuid,text,text,bigint,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_register_audit_report(uuid,text,text,bigint,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_register_audit_report(
  _submission_id uuid,
  _storage_path text,
  _file_sha256 text,
  _size_bytes bigint,
  _generator_version text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_register_audit_report(
    _submission_id,_storage_path,_file_sha256,_size_bytes,_generator_version
  );
$function$;
REVOKE ALL ON FUNCTION public.inspect_register_audit_report(uuid,text,text,bigint,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_register_audit_report(uuid,text,text,bigint,text)
  TO authenticated;

COMMENT ON TABLE public.inspect_reports IS
  'Artefactos PDF privados e imutáveis, cada um ligado a uma submissão concreta da auditoria.';
COMMENT ON FUNCTION public.inspect_get_audit_submission_report_payload(uuid) IS
  'Devolve o snapshot imutável para geração do PDF após autorização e verificação SHA-256 no servidor.';
COMMENT ON FUNCTION public.inspect_register_audit_report(uuid,text,text,bigint,text) IS
  'Regista metadados de PDF no Storage privado, com autorização, integridade e versão do gerador.';

    OR _size_bytes IS NULL OR _size_bytes NOT BETWEEN 1 AND 20971520
    OR _generator_version IS DISTINCT FROM 'inspect-audit-pdf-v1' THEN
    RAISE EXCEPTION 'Metadados do relatório inválidos' USING ERRCODE='22023';
  END IF;
  IF encode(extensions.digest(convert_to(_submission.snapshot::text,'UTF8'),'sha256'),'hex')
    IS DISTINCT FROM _submission.snapshot_hash THEN
    RAISE EXCEPTION 'O hash do snapshot não corresponde ao conteúdo persistido'
      USING ERRCODE='integrity_constraint_violation';
  END IF;

  INSERT INTO public.inspect_reports(
    inspect_organisation_id,establishment_id,audit_id,submission_id,
    bucket_id,storage_path,file_sha256,mime_type,size_bytes,
    generator_version,generated_by
  ) VALUES (
    _submission.inspect_organisation_id,_submission.establishment_id,
    _submission.audit_id,_submission.id,'inspect-relatorios',_storage_path,
    _file_sha256,'application/pdf',_size_bytes,_generator_version,auth.uid()
  ) RETURNING id INTO _report_id;
  RETURN _report_id;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_register_audit_report(uuid,text,text,bigint,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_register_audit_report(uuid,text,text,bigint,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_register_audit_report(
  _submission_id uuid,
  _storage_path text,
  _file_sha256 text,
  _size_bytes bigint,
  _generator_version text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_register_audit_report(
    _submission_id,_storage_path,_file_sha256,_size_bytes,_generator_version
  );
$function$;
REVOKE ALL ON FUNCTION public.inspect_register_audit_report(uuid,text,text,bigint,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_register_audit_report(uuid,text,text,bigint,text)
  TO authenticated;

COMMENT ON TABLE public.inspect_reports IS
  'Artefactos PDF privados e imutáveis, cada um ligado a uma submissão concreta da auditoria.';
COMMENT ON FUNCTION public.inspect_get_audit_submission_report_payload(uuid) IS
  'Devolve o snapshot imutável para geração do PDF após autorização e verificação SHA-256 no servidor.';
COMMENT ON FUNCTION public.inspect_register_audit_report(uuid,text,text,bigint,text) IS
  'Regista metadados de PDF no Storage privado, com autorização, integridade e versão do gerador.';
