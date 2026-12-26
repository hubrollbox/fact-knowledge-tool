-- FKT Inspect: audit identity, client/operator snapshots and tenant-safe FKs.
-- Run with: supabase test db --local. All fixtures are rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;

BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('c5200000-0000-4000-8000-000000000001','authenticated','authenticated','audit-owner-a@example.test','{}'::jsonb,now(),now()),
 ('c5200000-0000-4000-8000-000000000002','authenticated','authenticated','audit-admin-a@example.test','{}'::jsonb,now(),now()),
 ('c5200000-0000-4000-8000-000000000003','authenticated','authenticated','audit-editor-a@example.test','{}'::jsonb,now(),now()),
 ('c5200000-0000-4000-8000-000000000004','authenticated','authenticated','audit-viewer-a@example.test','{}'::jsonb,now(),now()),
 ('c5200000-0000-4000-8000-000000000005','authenticated','authenticated','audit-owner-b@example.test','{}'::jsonb,now(),now()),
 ('c5200000-0000-4000-8000-000000000006','authenticated','authenticated','external-no-workspace@example.test','{}'::jsonb,now(),now()),
 ('c5200000-0000-4000-8000-000000000007','authenticated','authenticated','external-unverified@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

UPDATE auth.users SET email_confirmed_at=now()
WHERE id IN ('c5200000-0000-4000-8000-000000000005','c5200000-0000-4000-8000-000000000006');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('c5300000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000001','obras','Audit A'),
 ('c5300000-0000-4000-8000-000000000002','c5200000-0000-4000-8000-000000000005','obras','Audit B');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('c5300000-0000-4000-8000-000000000001','inspect',true,'c5200000-0000-4000-8000-000000000001'),
 ('c5300000-0000-4000-8000-000000000002','inspect',true,'c5200000-0000-4000-8000-000000000005');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('c5300000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000002','editor'),
 ('c5300000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000003','editor'),
 ('c5300000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000004','viewer');

SELECT plan(189);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_audits'::regclass),
  'RLS activa em inspect_audits'
);
SELECT ok(
  NOT has_table_privilege('anon','public.inspect_audits','SELECT')
  AND NOT has_table_privilege('anon','public.inspect_audits','INSERT'),
  'anon não tem acesso a auditorias'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.inspect_audits','DELETE')
  AND NOT has_column_privilege('authenticated','public.inspect_audits','status','UPDATE')
  AND NOT has_column_privilege('authenticated','public.inspect_audits','inspect_organisation_id','UPDATE'),
  'Não há DELETE nem alteração directa de estado/tenant'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint
          WHERE conrelid='public.inspect_client_establishments'::regclass
            AND conname='inspect_client_establishments_audit_scope_unique'),
  'Relação cliente/estabelecimento tem chave composta para auditoria'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_organisations(workspace_id,organisation_type,display_name)
    VALUES ('c5300000-0000-4000-8000-000000000001','consultant','Audit Org A')$q$,
 'Owner cria organização A'
);
RESET ROLE;
SELECT set_config('test.audit_org_a',
 (SELECT id::text FROM public.inspect_organisations WHERE display_name='Audit Org A'),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000005',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_organisations(workspace_id,organisation_type,display_name)
    VALUES ('c5300000-0000-4000-8000-000000000002','consultant','Audit Org B')$q$,
 'Owner cria organização B'
);
RESET ROLE;
SELECT set_config('test.audit_org_b',
 (SELECT id::text FROM public.inspect_organisations WHERE display_name='Audit Org B'),true);

-- Seed organisation-scoped parties, clients, establishments and portfolio links.
SET LOCAL ROLE postgres;
INSERT INTO public.inspect_parties(
 id,inspect_organisation_id,party_type,display_name,legal_name,tax_country_code,tax_identifier,
 status,created_by,updated_by
) VALUES
 ('c5400000-0000-4000-8000-000000000001',current_setting('test.audit_org_a')::uuid,'legal_entity',
  'Operador A','Operador A Lda','PT','501000001','active',
  'c5200000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000001'),
 ('c5400000-0000-4000-8000-000000000002',current_setting('test.audit_org_b')::uuid,'legal_entity',
  'Operador B','Operador B Lda','PT','501000002','active',
  'c5200000-0000-4000-8000-000000000005','c5200000-0000-4000-8000-000000000005');

INSERT INTO public.inspect_clients(
 id,inspect_organisation_id,display_name,party_id,status,created_by,updated_by
) VALUES
 ('c5500000-0000-4000-8000-000000000001',current_setting('test.audit_org_a')::uuid,
  'Cliente A1','c5400000-0000-4000-8000-000000000001','active',
  'c5200000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000001'),
 ('c5500000-0000-4000-8000-000000000002',current_setting('test.audit_org_a')::uuid,
  'Cliente A2',NULL,'active',
  'c5200000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000001'),
 ('c5500000-0000-4000-8000-000000000003',current_setting('test.audit_org_b')::uuid,
  'Cliente B1','c5400000-0000-4000-8000-000000000002','active',
  'c5200000-0000-4000-8000-000000000005','c5200000-0000-4000-8000-000000000005');

INSERT INTO public.inspect_establishments(
 id,inspect_organisation_id,display_name,status,country_code,operator_party_id,
 operator_identification_status,operator_verified_at,operator_verified_by,created_by,updated_by
) VALUES
 ('c5600000-0000-4000-8000-000000000001',current_setting('test.audit_org_a')::uuid,
  'Estabelecimento A','active','PT','c5400000-0000-4000-8000-000000000001',
  'identified',now(),'c5200000-0000-4000-8000-000000000001',
  'c5200000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000001'),
 ('c5600000-0000-4000-8000-000000000002',current_setting('test.audit_org_b')::uuid,
  'Estabelecimento B','active','PT','c5400000-0000-4000-8000-000000000002',
  'identified',now(),'c5200000-0000-4000-8000-000000000005',
  'c5200000-0000-4000-8000-000000000005','c5200000-0000-4000-8000-000000000005'),
 ('c5600000-0000-4000-8000-000000000003',current_setting('test.audit_org_a')::uuid,
  'Estabelecimento A2','active','PT','c5400000-0000-4000-8000-000000000001',
  'identified',now(),'c5200000-0000-4000-8000-000000000001',
  'c5200000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000001');

INSERT INTO public.inspect_client_establishments(
 id,inspect_organisation_id,client_id,establishment_id,valid_from,created_by,updated_by
) VALUES
 ('c5700000-0000-4000-8000-000000000001',current_setting('test.audit_org_a')::uuid,
  'c5500000-0000-4000-8000-000000000001','c5600000-0000-4000-8000-000000000001',
  now()-interval '1 day','c5200000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000001'),
 ('c5700000-0000-4000-8000-000000000002',current_setting('test.audit_org_b')::uuid,
  'c5500000-0000-4000-8000-000000000003','c5600000-0000-4000-8000-000000000002',
  now()-interval '1 day','c5200000-0000-4000-8000-000000000005','c5200000-0000-4000-8000-000000000005'),
 ('c5700000-0000-4000-8000-000000000003',current_setting('test.audit_org_a')::uuid,
  'c5500000-0000-4000-8000-000000000002','c5600000-0000-4000-8000-000000000003',
  now()-interval '1 day','c5200000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000001');
RESET ROLE;

-- Publish a template version in organisation A for the audit FK.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name)
    VALUES (current_setting('test.audit_org_a')::uuid,'AUDIT-BASE','Modelo base')$q$,
 'Owner cria modelo de auditoria'
);
RESET ROLE;
SELECT set_config('test.audit_template',
 (SELECT id::text FROM public.inspect_audit_templates WHERE code='AUDIT-BASE'),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_template_versions(template_id)
    VALUES (current_setting('test.audit_template')::uuid)$q$,
 'Owner cria versão do modelo'
);
RESET ROLE;
SELECT set_config('test.audit_version',
 (SELECT id::text FROM public.inspect_audit_template_versions
  WHERE template_id=current_setting('test.audit_template')::uuid),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_sections(inspect_organisation_id,template_version_id,code,title)
    VALUES (current_setting('test.audit_org_a')::uuid,current_setting('test.audit_version')::uuid,'SEC','Secção')$q$,
 'Owner cria secção do modelo'
);
RESET ROLE;
SELECT set_config('test.audit_section',
 (SELECT id::text FROM public.inspect_audit_sections WHERE template_version_id=current_setting('test.audit_version')::uuid),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_criteria(inspect_organisation_id,template_version_id,section_id,code,title,response_type)
    VALUES (current_setting('test.audit_org_a')::uuid,current_setting('test.audit_version')::uuid,
            current_setting('test.audit_section')::uuid,'C1','Critério base','binary')$q$,
 'Owner cria critério do modelo'
);
SELECT lives_ok(
 $q$SELECT public.inspect_submit_audit_template_version(current_setting('test.audit_version')::uuid)$q$,
 'Owner submete versão do modelo'
);
SELECT lives_ok(
 $q$SELECT public.inspect_publish_audit_template_version(current_setting('test.audit_version')::uuid)$q$,
 'Owner publica versão do modelo'
);
RESET ROLE;

-- Audit metadata is accessible only to owner/admin and is tied to one published version.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audits(
      inspect_organisation_id,establishment_id,contract_client_id,client_establishment_id,
      operator_party_id,template_version_id,title
    ) VALUES (
      current_setting('test.audit_org_a')::uuid,'c5600000-0000-4000-8000-000000000001',
      'c5500000-0000-4000-8000-000000000001','c5700000-0000-4000-8000-000000000001',
      'c5400000-0000-4000-8000-000000000001',current_setting('test.audit_version')::uuid,
      'Auditoria A1'
    )$q$,
 'Owner cria auditoria ligada a cliente, estabelecimento e versão'
);
RESET ROLE;
SELECT set_config('test.audit_a',
 (SELECT id::text FROM public.inspect_audits WHERE title='Auditoria A1'),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audits(
      inspect_organisation_id,establishment_id,contract_client_id,client_establishment_id,
      operator_party_id,template_version_id,title
    ) VALUES (
      current_setting('test.audit_org_a')::uuid,'c5600000-0000-4000-8000-000000000003',
      'c5500000-0000-4000-8000-000000000002','c5700000-0000-4000-8000-000000000003',
      'c5400000-0000-4000-8000-000000000001',current_setting('test.audit_version')::uuid,
      'Auditoria Cliente A2'
    )$q$,
 'Owner cria auditoria separada para o segundo cliente da mesma consultora'
);
RESET ROLE;
SELECT set_config('test.audit_a2',
 (SELECT id::text FROM public.inspect_audits WHERE title='Auditoria Cliente A2'),true);

SELECT ok(
 (SELECT operator_name_snapshot='Operador A'
        AND operator_tax_identifier_snapshot='PT:501000001'
        AND status='draft'
  FROM public.inspect_audits WHERE id=current_setting('test.audit_a')::uuid),
 'Snapshot do operador é preenchido pelo servidor e auditoria começa em draft'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audits(
      inspect_organisation_id,establishment_id,operator_identity_pending_reason,
      template_version_id,title
    ) VALUES (
      current_setting('test.audit_org_a')::uuid,'c5600000-0000-4000-8000-000000000001',
      'Operador ainda não identificado',current_setting('test.audit_version')::uuid,
      'Auditoria interna do operador'
    )$q$,
 'Auditoria interna sem cliente contratual é permitida com motivo do operador pendente'
);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audits(
      inspect_organisation_id,establishment_id,template_version_id,title
    ) VALUES (
      current_setting('test.audit_org_a')::uuid,'c5600000-0000-4000-8000-000000000001',
      current_setting('test.audit_version')::uuid,'Sem operador identificado'
    )$q$,
 '22023',NULL,'Operador não identificado exige justificação'
);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audits(
      inspect_organisation_id,establishment_id,contract_client_id,template_version_id,title,
      operator_party_id
    ) VALUES (
      current_setting('test.audit_org_a')::uuid,'c5600000-0000-4000-8000-000000000001',
      'c5500000-0000-4000-8000-000000000001',current_setting('test.audit_version')::uuid,
      'Relação em falta','c5400000-0000-4000-8000-000000000001'
    )$q$,
 '23514',NULL,'Cliente contratual exige relação cliente/estabelecimento concreta'
);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audits(
      inspect_organisation_id,establishment_id,contract_client_id,client_establishment_id,
      operator_party_id,template_version_id,title
    ) VALUES (
      current_setting('test.audit_org_a')::uuid,'c5600000-0000-4000-8000-000000000001',
      'c5500000-0000-4000-8000-000000000002','c5700000-0000-4000-8000-000000000001',
      'c5400000-0000-4000-8000-000000000001',current_setting('test.audit_version')::uuid,
      'Cliente A2 sem associação'
    )$q$,
 '23503',NULL,'FK composta rejeita cliente A2 associado indevidamente ao estabelecimento A1'
);
RESET ROLE;

-- Cross-organisation references are rejected by composite FKs even for privileged SQL.
SET LOCAL ROLE postgres;
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audits(
      inspect_organisation_id,establishment_id,operator_party_id,operator_identity_pending_reason,
      template_version_id,title,created_by
    ) VALUES (
      current_setting('test.audit_org_a')::uuid,'c5600000-0000-4000-8000-000000000002',
      NULL,'Operador pendente',current_setting('test.audit_version')::uuid,
      'Estabelecimento de outra organização','c5200000-0000-4000-8000-000000000001'
    )$q$,
 '23503',NULL,'FK composta rejeita estabelecimento de outra organização'
);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audits(
      inspect_organisation_id,establishment_id,operator_party_id,operator_identity_pending_reason,
      template_version_id,title,created_by
    ) VALUES (
      current_setting('test.audit_org_b')::uuid,'c5600000-0000-4000-8000-000000000002',
      'c5400000-0000-4000-8000-000000000002',NULL,current_setting('test.audit_version')::uuid,
      'Versão de outra organização','c5200000-0000-4000-8000-000000000005'
    )$q$,
 '23503',NULL,'FK composta rejeita versão de modelo de outra organização'
);
RESET ROLE;

-- Core role boundaries: editor cannot create, viewer cannot read, outsider cannot read.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audits(
      inspect_organisation_id,establishment_id,operator_identity_pending_reason,
      template_version_id,title
    ) VALUES (
      current_setting('test.audit_org_a')::uuid,'c5600000-0000-4000-8000-000000000001',
      'Operador pendente',current_setting('test.audit_version')::uuid,'Editor sem atribuição'
    )$q$,
 '42501',NULL,'Editor não cria auditorias sem fluxo/atribuição próprio'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000004',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audits
  WHERE id=current_setting('test.audit_a')::uuid),
 0,'Viewer não consulta metadados de auditoria sem atribuição'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000005',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audits
  WHERE id=current_setting('test.audit_a')::uuid),
 0,'Outra organização não consulta auditoria A por ID conhecido'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audits(
      inspect_organisation_id,establishment_id,operator_identity_pending_reason,
      template_version_id,title
    ) VALUES (
      current_setting('test.audit_org_a')::uuid,'c5600000-0000-4000-8000-000000000001',
      'Operador pendente',current_setting('test.audit_version')::uuid,'Auditoria criada pelo Owner'
    )$q$,
 'Owner também pode criar metadados de auditoria'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audits
  WHERE inspect_organisation_id=current_setting('test.audit_org_a')::uuid),
 4,'Owner consulta metadados das auditorias da sua organização'
);
SELECT throws_ok(
 $q$UPDATE public.inspect_audits SET status='in_progress'
    WHERE id=current_setting('test.audit_a')::uuid$q$,
 '42501',NULL,'Estado não pode ser alterado directamente'
);
SELECT lives_ok(
 $q$UPDATE public.inspect_audits SET title='Auditoria A1 revista'
    WHERE id=current_setting('test.audit_a')::uuid$q$,
 'Owner pode corrigir metadados enquanto draft'
);
SELECT throws_ok(
 $q$DELETE FROM public.inspect_audits WHERE id=current_setting('test.audit_a')::uuid$q$,
 '42501',NULL,'Auditorias não podem ser eliminadas fisicamente'
);
RESET ROLE;

-- Inactive establishment and suspended organisation block new audit creation.
SET LOCAL ROLE postgres;
UPDATE public.inspect_establishments
SET status='inactive'
WHERE id='c5600000-0000-4000-8000-000000000001';
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audits(
      inspect_organisation_id,establishment_id,operator_identity_pending_reason,
      template_version_id,title
    ) VALUES (
      current_setting('test.audit_org_a')::uuid,'c5600000-0000-4000-8000-000000000001',
      'Operador pendente',current_setting('test.audit_version')::uuid,'Estabelecimento inactivo'
    )$q$,
 '42501',NULL,'Estabelecimento inactivo bloqueia nova auditoria'
);
RESET ROLE;

SET LOCAL ROLE postgres;
UPDATE public.inspect_establishments
SET status='active'
WHERE id='c5600000-0000-4000-8000-000000000001';
UPDATE public.inspect_organisations
SET status='suspended'
WHERE id=current_setting('test.audit_org_a')::uuid;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audits(
      inspect_organisation_id,establishment_id,operator_identity_pending_reason,
      template_version_id,title
    ) VALUES (
      current_setting('test.audit_org_a')::uuid,'c5600000-0000-4000-8000-000000000001',
      'Operador pendente',current_setting('test.audit_version')::uuid,'Organização suspensa'
    )$q$,
 '42501',NULL,'Organização suspensa bloqueia nova auditoria'
);
RESET ROLE;

-- Internal assignments are the sole route for editor/viewer access to audit records.
SET LOCAL ROLE postgres;
UPDATE public.inspect_organisations
SET status='active'
WHERE id=current_setting('test.audit_org_a')::uuid;
RESET ROLE;

SELECT ok(to_regclass('public.inspect_audit_evidence') IS NOT NULL,'Tabela de evidências de auditoria existe');
SELECT ok(
 (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_audit_evidence'::regclass),
 'RLS activa em evidências de auditoria'
);
SELECT ok(
 NOT has_table_privilege('authenticated','public.inspect_audit_evidence','INSERT')
 AND NOT has_table_privilege('authenticated','public.inspect_audit_evidence','UPDATE')
 AND NOT has_table_privilege('authenticated','public.inspect_audit_evidence','DELETE'),
 'Metadados de evidência não admitem escrita directa'
);
SELECT ok(
 EXISTS(SELECT 1 FROM storage.buckets WHERE id='inspect-evidencias' AND public=false AND file_size_limit=10485760),
 'Evidências de auditoria reutilizam o bucket privado existente de 10 MB'
);
SELECT ok(
 EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
        AND policyname='inspect_evidencias_read_linked' AND cmd='SELECT'),
 'Storage tem política de leitura por evidência ligada'
);
SELECT ok(
 NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
            AND cmd='INSERT' AND policyname LIKE 'inspect_evidencias%'),
 'Não existe upload directo autenticado para o bucket Inspect'
);
SELECT ok(
 has_function_privilege('authenticated','public.inspect_register_audit_evidence(uuid,text,text,text,bigint)','EXECUTE')
 AND has_function_privilege('authenticated','public.inspect_can_upload_audit_evidence(uuid)','EXECUTE'),
 'RPCs autenticadas de preflight/registo de evidência existem'
);
SELECT ok(
 NOT has_function_privilege('anon','public.inspect_register_audit_evidence(uuid,text,text,text,bigint)','EXECUTE'),
 'Anon não pode registar evidências de auditoria'
);

SELECT ok(
 NOT private.inspect_can_access_audit_evidence(current_setting('test.audit_a')::uuid),
 'Owner/admin sem atribuição não pode descarregar evidência'
);

SELECT ok(
  NOT has_table_privilege('authenticated','public.inspect_audit_assignments','INSERT')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_assignments','UPDATE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_assignments','DELETE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_assignment_events','INSERT'),
  'Atribuições e eventos não admitem escrita directa'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT set_config(
      'test.audit_assignment_editor',
      public.inspect_assign_audit_role(
        current_setting('test.audit_a')::uuid,
        'c5200000-0000-4000-8000-000000000003',
        'auditor'
      )::text,
      true
    )$q$,
 'Owner atribui editor como auditor'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000003',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audits
  WHERE id=current_setting('test.audit_a')::uuid),
 1,'Editor consulta auditoria atribuída'
);
SELECT ok(
 private.inspect_can_access_audit_evidence(current_setting('test.audit_a')::uuid),
 'Editor auditor atribuído pode descarregar evidência'
);
SELECT ok(
 NOT public.inspect_can_upload_audit_evidence(current_setting('test.audit_a')::uuid),
 'Upload de evidência fica bloqueado enquanto a auditoria está em draft'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audits
  WHERE title='Auditoria criada pelo Owner'),
 0,'Editor não consulta outra auditoria sem atribuição'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audits
  WHERE id=current_setting('test.audit_a2')::uuid),
 0,'Editor atribuído ao Cliente A1 não consulta auditoria do Cliente A2'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_assignments
  WHERE id=current_setting('test.audit_assignment_editor')::uuid),
 1,'Editor consulta a sua própria atribuição'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
 $q$SELECT public.inspect_assign_audit_role(
      current_setting('test.audit_a')::uuid,
      'c5200000-0000-4000-8000-000000000004',
      'observer',
      now()-interval '2 days',
      now()-interval '1 day',
      NULL
    )$q$,
 '22023',NULL,'Atribuição já expirada é rejeitada'
);
SELECT lives_ok(
 $q$SELECT set_config(
      'test.audit_assignment_viewer',
      public.inspect_assign_audit_role(
        current_setting('test.audit_a')::uuid,
        'c5200000-0000-4000-8000-000000000004',
        'observer'
      )::text,
      true
    )$q$,
 'Owner atribui viewer como observer'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000004',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audits
  WHERE id=current_setting('test.audit_a')::uuid),
 1,'Viewer consulta auditoria atribuída em modo read-only'
);
SELECT ok(
 private.inspect_can_access_audit_evidence(current_setting('test.audit_a')::uuid),
 'Viewer observer atribuído pode descarregar evidência em leitura'
);
WITH changed AS (
 UPDATE public.inspect_audits SET title='Alteração viewer'
 WHERE id=current_setting('test.audit_a')::uuid RETURNING id
)
SELECT is((SELECT count(*)::integer FROM changed),0,'Viewer não altera metadados da auditoria');
SELECT throws_ok(
 $q$SELECT public.inspect_assign_audit_role(
      current_setting('test.audit_a')::uuid,
      'c5200000-0000-4000-8000-000000000003',
      'auditor'
    )$q$,
 '42501',NULL,'Viewer não gere atribuições'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
 $q$SELECT public.inspect_assign_audit_role(
      current_setting('test.audit_a')::uuid,
      'c5200000-0000-4000-8000-000000000004',
      'auditor'
    )$q$,
 '42501',NULL,'Core viewer só pode receber função observer'
);
SELECT throws_ok(
 $q$SELECT public.inspect_assign_audit_role(
      current_setting('test.audit_a')::uuid,
      'c5200000-0000-4000-8000-000000000005',
      'observer'
    )$q$,
 '42501',NULL,'Utilizador externo sem membership Core não pode receber atribuição interna'
);
SELECT lives_ok(
 $q$SELECT public.inspect_revoke_audit_assignment(
      current_setting('test.audit_assignment_editor')::uuid,
      'Fim da participação na auditoria'
    )$q$,
 'Owner revoga atribuição do editor'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000003',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audits
  WHERE id=current_setting('test.audit_a')::uuid),
 0,'Revogação corta imediatamente o acesso do editor'
);
SELECT ok(
 NOT private.inspect_can_access_audit_evidence(current_setting('test.audit_a')::uuid),
 'Revogação corta imediatamente o acesso do editor aos ficheiros'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_assignment_events
  WHERE assignment_id=current_setting('test.audit_assignment_editor')::uuid),
 2,'Editor consulta histórico próprio da atribuição, incluindo revogação'
);
RESET ROLE;

SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_assignment_events
  WHERE audit_id=current_setting('test.audit_a')::uuid),
 3,'Histórico regista atribuição auditor, atribuição observer e revogação'
);

-- A suspension blocks operational access, but management retains history and may revoke.
SET LOCAL ROLE postgres;
UPDATE public.inspect_organisations
SET status='suspended'
WHERE id=current_setting('test.audit_org_a')::uuid;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000004',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audits
  WHERE id=current_setting('test.audit_a')::uuid),
 0,'Viewer perde acesso operacional quando a organização está suspensa'
);
SELECT ok(
 NOT private.inspect_can_access_audit_evidence(current_setting('test.audit_a')::uuid),
 'Suspensão corta também o acesso do viewer aos ficheiros'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audits
  WHERE id=current_setting('test.audit_a')::uuid),
 1,'Owner mantém consulta histórica após suspensão'
);
SELECT lives_ok(
 $q$SELECT public.inspect_revoke_audit_assignment(
      current_setting('test.audit_assignment_viewer')::uuid,
      'Revogação de acesso durante suspensão'
    )$q$,
 'Owner pode revogar/offboard durante suspensão'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000004',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audits
  WHERE id=current_setting('test.audit_a')::uuid),
 0,'Revogação durante suspensão mantém o viewer sem acesso'
);
RESET ROLE;

SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_assignment_events
  WHERE audit_id=current_setting('test.audit_a')::uuid),
 4,'Histórico append-only inclui revogação durante suspensão'
);


-- External invitations/grants are separate from workspace membership and internal assignments.
SET LOCAL ROLE postgres;
UPDATE public.inspect_organisations
SET status='active'
WHERE id=current_setting('test.audit_org_a')::uuid;
ALTER TABLE public.inspect_audits DISABLE TRIGGER inspect_audits_identity_guard;
UPDATE public.inspect_audits
SET status='submitted',submitted_at=now(),closed_at=NULL
WHERE id=current_setting('test.audit_a')::uuid;
ALTER TABLE public.inspect_audits ENABLE TRIGGER inspect_audits_identity_guard;
RESET ROLE;

SELECT ok(
 (SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN (
  'public.inspect_access_invitations'::regclass,
  'public.inspect_access_grants'::regclass,
  'public.inspect_access_grant_permissions'::regclass,
  'public.inspect_access_events'::regclass
 )),
 'RLS activa nas quatro tabelas de convites/concessões'
);
SELECT ok(
 NOT has_table_privilege('authenticated','public.inspect_access_invitations','INSERT')
 AND NOT has_table_privilege('authenticated','public.inspect_access_invitations','UPDATE')
 AND NOT has_table_privilege('authenticated','public.inspect_access_grants','INSERT')
 AND NOT has_table_privilege('authenticated','public.inspect_access_grants','UPDATE')
 AND NOT has_table_privilege('authenticated','public.inspect_access_grant_permissions','INSERT')
 AND NOT has_table_privilege('authenticated','public.inspect_access_events','INSERT'),
 'Convites, concessões, permissões e eventos não admitem escrita directa'
);
SELECT ok(
 NOT has_column_privilege('authenticated','public.inspect_access_invitations','token_hash','SELECT'),
 'Token hash nunca é exposto por SELECT directo'
);
SELECT ok(
 has_function_privilege('authenticated','public.inspect_accept_access_invitation(text)','EXECUTE')
 AND has_function_privilege('authenticated','public.inspect_has_active_access_grant(uuid,text)','EXECUTE')
 AND NOT has_function_privilege('anon','public.inspect_accept_access_invitation(text)','EXECUTE'),
 'Aceitação e verificação de grant exigem sessão autenticada'
);

-- A user with a workspace of their own is still external to this organisation.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT set_config(
      'test.external_invite_old_response',
      public.inspect_create_access_invitation(
        current_setting('test.audit_a')::uuid,
        'audit-owner-b@example.test',
        now()+interval '6 days',
        ARRAY['view_published_summary','view_published_results']::text[]
      )::text,
      true
    )$q$,
 'Owner cria convite para utilizador com workspace próprio'
);
SELECT set_config('test.external_invite_old',
 (current_setting('test.external_invite_old_response')::jsonb->>'invitation_id'),true);
SELECT set_config('test.external_invite_old_token',
 (current_setting('test.external_invite_old_response')::jsonb->>'token'),true);

SELECT lives_ok(
 $q$SELECT set_config(
      'test.external_invite_workspace_response',
      public.inspect_create_access_invitation(
        current_setting('test.audit_a')::uuid,
        ' AUDIT-OWNER-B@EXAMPLE.TEST ',
        now()+interval '6 days',
        ARRAY['view_published_summary','view_published_results']::text[]
      )::text,
      true
    )$q$,
 'Reenvio normaliza email e cria novo convite'
);
SELECT set_config('test.external_invite_workspace',
 (current_setting('test.external_invite_workspace_response')::jsonb->>'invitation_id'),true);
SELECT set_config('test.external_invite_workspace_token',
 (current_setting('test.external_invite_workspace_response')::jsonb->>'token'),true);
RESET ROLE;

SELECT is(
 (SELECT status FROM public.inspect_access_invitations
  WHERE id=current_setting('test.external_invite_old')::uuid),
 'revoked','Reenvio invalida o convite/token anterior'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000005',true);
SELECT throws_ok(
 $q$SELECT public.inspect_accept_access_invitation(current_setting('test.external_invite_old_token'))$q$,
 '42501',NULL,'Token anterior não pode ser usado após reenvio'
);
SELECT lives_ok(
 $q$SELECT set_config(
      'test.external_grant_workspace',
      public.inspect_accept_access_invitation(current_setting('test.external_invite_workspace_token'))::text,
      true
    )$q$,
 'Utilizador com workspace próprio aceita convite sem entrar no workspace concedente'
);
SELECT ok(
 public.inspect_has_active_access_grant(
   current_setting('test.audit_a')::uuid,'view_published_results'
 ),
 'Grant activo é reconhecido sem membership no workspace concedente'
);
RESET ROLE;

-- A user without any workspace can accept the same audit-scoped invitation.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT set_config(
      'test.external_invite_no_workspace_response',
      public.inspect_create_access_invitation(
        current_setting('test.audit_a')::uuid,
        'external-no-workspace@example.test',
        now()+interval '6 days',
        ARRAY['view_published_summary','view_published_results']::text[]
      )::text,
      true
    )$q$,
 'Owner cria convite para conta sem workspace'
);
SELECT set_config('test.external_invite_no_workspace',
 (current_setting('test.external_invite_no_workspace_response')::jsonb->>'invitation_id'),true);
SELECT set_config('test.external_invite_no_workspace_token',
 (current_setting('test.external_invite_no_workspace_response')::jsonb->>'token'),true);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000006',true);
SELECT lives_ok(
 $q$SELECT set_config(
      'test.external_grant_no_workspace',
      public.inspect_accept_access_invitation(current_setting('test.external_invite_no_workspace_token'))::text,
      true
    )$q$,
 'Conta sem workspace próprio aceita convite por email verificado'
);
SELECT ok(
 public.inspect_has_active_access_grant(
   current_setting('test.audit_a')::uuid,'view_published_summary'
 ),
 'Conta sem workspace recebe apenas permissões expressamente concedidas'
);
SELECT ok(
 public.inspect_has_active_access_grant(
   current_setting('test.audit_a')::uuid,'view_published_results'
 ),
 'Permissão de resultados é independente e explicitamente concedida'
);
SELECT is(
 (SELECT count(*)::integer FROM public.workspace_members
  WHERE user_id='c5200000-0000-4000-8000-000000000006'),
 0,'Conta externa continua fora de workspace_members'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audits
  WHERE id=current_setting('test.audit_a')::uuid),
 0,'Grant não abre directamente a tabela interna de auditorias'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_access_grants),
 0,'Utilizador externo não enumera concessões'
);
SELECT is(
 (SELECT count(id)::integer FROM public.inspect_access_invitations),
 0,'Utilizador externo não enumera convites'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_access_events),
 0,'Utilizador externo não consulta eventos de acesso'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_access_grant_permissions),
 0,'Utilizador externo não enumera permissões de outras concessões'
);
SELECT throws_ok(
 $q$SELECT public.inspect_accept_access_invitation(current_setting('test.external_invite_no_workspace_token'))$q$,
 '42501',NULL,'Token aceite não pode ser reutilizado'
);
RESET ROLE;

-- Email verification and exact recipient matching are mandatory.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT set_config(
      'test.external_invite_unverified_response',
      public.inspect_create_access_invitation(
        current_setting('test.audit_a')::uuid,
        'external-unverified@example.test',
        now()+interval '6 days',
        ARRAY['view_published_summary']::text[]
      )::text,
      true
    )$q$,
 'Owner cria convite para conta ainda não verificada'
);
SELECT set_config('test.external_invite_unverified_token',
 (current_setting('test.external_invite_unverified_response')::jsonb->>'token'),true);
SELECT lives_ok(
 $q$SELECT set_config(
      'test.external_invite_mismatch_response',
      public.inspect_create_access_invitation(
        current_setting('test.audit_a')::uuid,
        'different-recipient@example.test',
        now()+interval '6 days',
        ARRAY['view_published_summary']::text[]
      )::text,
      true
    )$q$,
 'Owner cria convite para destinatário específico'
);
SELECT set_config('test.external_invite_mismatch_token',
 (current_setting('test.external_invite_mismatch_response')::jsonb->>'token'),true);
SELECT lives_ok(
 $q$SELECT set_config(
      'test.external_invite_expired_response',
      public.inspect_create_access_invitation(
        current_setting('test.audit_a')::uuid,
        'external-no-workspace@example.test',
        now()+interval '6 days',
        ARRAY['view_published_summary']::text[]
      )::text,
      true
    )$q$,
 'Owner cria convite que será expirado no fixture'
);
SELECT set_config('test.external_invite_expired',
 (current_setting('test.external_invite_expired_response')::jsonb->>'invitation_id'),true);
SELECT set_config('test.external_invite_expired_token',
 (current_setting('test.external_invite_expired_response')::jsonb->>'token'),true);
SELECT lives_ok(
 $q$SELECT set_config(
      'test.external_invite_revoked_response',
      public.inspect_create_access_invitation(
        current_setting('test.audit_a')::uuid,
        'audit-owner-b@example.test',
        now()+interval '6 days',
        ARRAY['view_published_summary']::text[]
      )::text,
      true
    )$q$,
 'Owner cria convite pendente para revogação explícita'
);
SELECT set_config('test.external_invite_revoked',
 (current_setting('test.external_invite_revoked_response')::jsonb->>'invitation_id'),true);
SELECT set_config('test.external_invite_revoked_token',
 (current_setting('test.external_invite_revoked_response')::jsonb->>'token'),true);
SELECT lives_ok(
 $q$SELECT public.inspect_revoke_access_invitation(
      current_setting('test.external_invite_revoked')::uuid,
      'Convite cancelado pelo gestor'
    )$q$,
 'Owner revoga convite pendente explicitamente'
);
RESET ROLE;

SET LOCAL ROLE postgres;
UPDATE public.inspect_access_invitations
SET expires_at=now()-interval '1 minute'
WHERE id=current_setting('test.external_invite_expired')::uuid;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000007',true);
SELECT throws_ok(
 $q$SELECT public.inspect_accept_access_invitation(current_setting('test.external_invite_unverified_token'))$q$,
 '42501',NULL,'Conta sem email confirmado não pode aceitar convite'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000006',true);
SELECT throws_ok(
 $q$SELECT public.inspect_accept_access_invitation(current_setting('test.external_invite_mismatch_token'))$q$,
 '42501',NULL,'Email confirmado diferente do destinatário é recusado'
);
SELECT throws_ok(
 $q$SELECT public.inspect_accept_access_invitation(current_setting('test.external_invite_expired_token'))$q$,
 '42501',NULL,'Convite expirado não pode ser aceite'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000005',true);
SELECT throws_ok(
 $q$SELECT public.inspect_accept_access_invitation(current_setting('test.external_invite_revoked_token'))$q$,
 '42501',NULL,'Convite revogado não pode ser aceite'
);
RESET ROLE;

-- Permission changes are explicit, reasoned and append-only.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT public.inspect_update_access_grant_permissions(
      current_setting('test.external_grant_no_workspace')::uuid,
      ARRAY['view_published_summary']::text[],
      'Reduzir o âmbito partilhado'
    )$q$,
 'Owner reduz permissões da concessão com motivo'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000006',true);
SELECT ok(
 public.inspect_has_active_access_grant(
   current_setting('test.audit_a')::uuid,'view_published_summary'
 ),
 'Permissão mantida continua autorizada'
);
SELECT ok(
 NOT public.inspect_has_active_access_grant(
   current_setting('test.audit_a')::uuid,'view_published_results'
 ),
 'Permissão removida deixa de autorizar'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT public.inspect_revoke_access_grant(
      current_setting('test.external_grant_no_workspace')::uuid,
      'Fim da partilha externa'
    )$q$,
 'Owner revoga concessão externa'
);
SELECT lives_ok(
 $q$SELECT public.inspect_revoke_access_grant(
      current_setting('test.external_grant_workspace')::uuid,
      'Fim da partilha externa'
    )$q$,
 'Owner revoga também a concessão do utilizador com workspace próprio'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_access_events
  WHERE audit_id=current_setting('test.audit_a')::uuid
    AND event_type IN ('invitation_created','invitation_resent','invitation_accepted','invitation_revoked',
                       'grant_created','grant_revoked','permission_added','permission_removed')),
 20,'Eventos append-only registam convites, aceitação, permissões e revogações'
);
RESET ROLE;


-- Criterion-level execution results: assigned auditor writes, reviewer/observer read only.
SELECT ok(
 (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_audit_results'::regclass)
 AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_audit_result_events'::regclass),
 'RLS activa em resultados e histórico'
);
SELECT ok(
 NOT has_table_privilege('anon','public.inspect_audit_results','SELECT')
 AND NOT has_table_privilege('authenticated','public.inspect_audit_results','DELETE')
 AND NOT has_table_privilege('authenticated','public.inspect_audit_result_events','INSERT')
 AND NOT has_table_privilege('authenticated','public.inspect_audit_result_events','UPDATE'),
 'Sem acesso anon, DELETE de resultados ou escrita directa no histórico'
);
SELECT ok(
 EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_audit_results'::regclass
  AND conname='inspect_audit_results_audit_version_org_fk')
 AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_audit_results'::regclass
  AND conname='inspect_audit_results_criterion_version_org_fk'),
 'Resultado liga auditoria e critério à mesma versão e organização'
);
SELECT ok(
 has_function_privilege('authenticated','private.inspect_can_edit_audit_results(uuid)','EXECUTE')
 AND NOT has_function_privilege('anon','private.inspect_can_edit_audit_results(uuid)','EXECUTE'),
 'Helper de edição apenas disponível a sessões autenticadas'
);

SET LOCAL ROLE postgres;
UPDATE public.inspect_organisations SET status='active'
WHERE id=current_setting('test.audit_org_a')::uuid;
UPDATE public.inspect_establishments SET status='active'
WHERE id='c5600000-0000-4000-8000-000000000001';
ALTER TABLE public.inspect_audits DISABLE TRIGGER inspect_audits_identity_guard;
UPDATE public.inspect_audits
SET status='in_progress',started_at=clock_timestamp(),completed_at=NULL,submitted_at=NULL,closed_at=NULL
WHERE id=current_setting('test.audit_a')::uuid;
ALTER TABLE public.inspect_audits ENABLE TRIGGER inspect_audits_identity_guard;
-- The earlier assignment lifecycle tests revoke the original auditor assignment.
-- Reassign the editor after the audit enters execution so this fixture tests an active assignment.
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT set_config(
 'test.audit_assignment_results',
 public.inspect_assign_audit_role(
  current_setting('test.audit_a')::uuid,
  'c5200000-0000-4000-8000-000000000003',
  'auditor',
  now(),
  NULL,
  'Atribuição de ensaio para validar resultados por critério'
 )::text,
 true
);
RESET ROLE;
SELECT set_config('test.audit_criterion',
 (SELECT id::text FROM public.inspect_audit_criteria
  WHERE template_version_id=current_setting('test.audit_version')::uuid AND code='C1'),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000003',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_results(
   inspect_organisation_id,audit_id,template_version_id,criterion_id,result_status,observation
 ) VALUES (
   current_setting('test.audit_org_a')::uuid,current_setting('test.audit_a')::uuid,
   current_setting('test.audit_version')::uuid,current_setting('test.audit_criterion')::uuid,
   'compliant','Observação factual de ensaio'
 )$q$,
 'Auditor atribuído regista resultado do critério'
);
RESET ROLE;
SELECT set_config('test.audit_result',
 (SELECT id::text FROM public.inspect_audit_results
  WHERE audit_id=current_setting('test.audit_a')::uuid),true);
SELECT is(
 (SELECT created_by::text FROM public.inspect_audit_results
  WHERE id=current_setting('test.audit_result')::uuid),
 'c5200000-0000-4000-8000-000000000003',
 'Autoria do resultado é derivada da sessão autenticada'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_results(
   inspect_organisation_id,audit_id,template_version_id,criterion_id,result_status
 ) VALUES (
   current_setting('test.audit_org_a')::uuid,current_setting('test.audit_a')::uuid,
   current_setting('test.audit_version')::uuid,current_setting('test.audit_criterion')::uuid,
   'not_applicable'
 )$q$,
 '23514',NULL,'Não aplicável exige justificação'
);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_results(
   inspect_organisation_id,audit_id,template_version_id,criterion_id,result_status
 ) VALUES (
   current_setting('test.audit_org_a')::uuid,current_setting('test.audit_a')::uuid,
   current_setting('test.audit_version')::uuid,current_setting('test.audit_criterion')::uuid,
   'not_verified'
 )$q$,
 '23514',NULL,'Não verificado exige justificação'
);
SELECT lives_ok(
 $q$UPDATE public.inspect_audit_results
    SET result_status='non_compliant',observation='Desvio observado'
    WHERE id=current_setting('test.audit_result')::uuid$q$,
 'Auditor atribuído pode actualizar resultado durante a execução'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_result_events
  WHERE result_id=current_setting('test.audit_result')::uuid),
 2,'Criação e alteração do resultado geram histórico automático'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_results
  WHERE id=current_setting('test.audit_result')::uuid),
 0,'Owner sem atribuição não lê resultados operacionais'
);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_internal_notes(
   inspect_organisation_id,audit_id,note,classification
 ) VALUES (
   current_setting('test.audit_org_a')::uuid,
   current_setting('test.audit_a')::uuid,
   'Tentativa de nota interna sem atribuição do Owner',
   'negative_test'
 )$q$,
 '42501',NULL,'Owner sem atribuição de auditoria não pode inserir notas internas'
);
RESET ROLE;

-- Earlier lifecycle coverage suspended the organisation and revoked the observer.
-- Restore active operational state and grant a fresh observer assignment for result RLS.
SET LOCAL ROLE postgres;
UPDATE public.inspect_organisations
SET status='active'
WHERE id=current_setting('test.audit_org_a')::uuid;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT public.inspect_assign_audit_role(
      current_setting('test.audit_a')::uuid,
      'c5200000-0000-4000-8000-000000000004',
      'observer',
      now(),
      NULL,
      'Atribuição de ensaio para validar leitura de resultados'
    )$q$,
 'Owner reactiva observer para teste de leitura de resultados'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000004',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_results
  WHERE id=current_setting('test.audit_result')::uuid),
 1,'Observer atribuído pode consultar resultados sem os alterar'
);
RESET ROLE;


-- Measurements and internal notes: distinct data surfaces and role-scoped access.
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_audit_measurements'::regclass)
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_audit_internal_notes'::regclass),
  'RLS activa em medições e notas internas'
);
SELECT ok(
  NOT has_table_privilege('anon','public.inspect_audit_measurements','SELECT')
  AND NOT has_table_privilege('anon','public.inspect_audit_internal_notes','SELECT')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_measurements','DELETE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_internal_notes','UPDATE'),
  'Sem acesso anon, DELETE de medições ou UPDATE de notas'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000003',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_measurements(
   inspect_organisation_id,audit_id,audit_result_id,parameter_name,numeric_value,
   unit_code,measured_at,rule_reference
 ) VALUES (
   current_setting('test.audit_org_a')::uuid,
   current_setting('test.audit_a')::uuid,
   current_setting('test.audit_result')::uuid,
   'Temperatura observada',4.2,'°C',clock_timestamp(),'Procedimento validado do estabelecimento'
 )$q$,
 'Auditor atribuído regista medição com valor e unidade'
);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_internal_notes(
   inspect_organisation_id,audit_id,note,classification
 ) VALUES (
   current_setting('test.audit_org_a')::uuid,
   current_setting('test.audit_a')::uuid,
   'Confirmar calibração do equipamento antes da próxima visita',
   'follow_up'
 )$q$,
 'Auditor atribuído regista nota interna'
);
RESET ROLE;

SELECT set_config('test.audit_measurement',
 (SELECT id::text FROM public.inspect_audit_measurements
  WHERE audit_id=current_setting('test.audit_a')::uuid LIMIT 1),true);
SELECT set_config('test.audit_internal_note',
 (SELECT id::text FROM public.inspect_audit_internal_notes
  WHERE audit_id=current_setting('test.audit_a')::uuid LIMIT 1),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000004',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_measurements
  WHERE id=current_setting('test.audit_measurement')::uuid),
 1,'Observer atribuído pode ler medições'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_internal_notes
  WHERE id=current_setting('test.audit_internal_note')::uuid),
 0,'Observer não pode ler notas internas'
);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_internal_notes(
   inspect_organisation_id,audit_id,note,classification
 ) VALUES (
   current_setting('test.audit_org_a')::uuid,
   current_setting('test.audit_a')::uuid,
   'Tentativa de nota interna por observer',
   'negative_test'
 )$q$,
 '42501',NULL,'Observer não pode inserir notas internas'
);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_measurements(
   inspect_organisation_id,audit_id,audit_result_id,parameter_name,numeric_value,unit_code,measured_at
 ) VALUES (
   current_setting('test.audit_org_a')::uuid,
   current_setting('test.audit_a')::uuid,
   current_setting('test.audit_result')::uuid,
   'Tentativa observer',1,'unidade',clock_timestamp()
 )$q$,
 '42501',NULL,'Observer não pode criar medições'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
 $q$UPDATE public.inspect_audit_measurements
    SET numeric_value=99
    WHERE id=current_setting('test.audit_measurement')::uuid$q$,
 '42501',NULL,'Medição existente não pode ser alterada'
);
SELECT throws_ok(
 $q$UPDATE public.inspect_audit_internal_notes
    SET note='Texto alterado'
    WHERE id=current_setting('test.audit_internal_note')::uuid$q$,
 '42501',NULL,'Nota interna existente não pode ser alterada'
);
RESET ROLE;


-- Controlled state transitions: reviewer approval, reasons and immutable history.
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_audit_state_events'::regclass),
  'RLS activa no histórico de transições'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.inspect_audit_state_events','INSERT')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_state_events','UPDATE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_state_events','DELETE'),
  'Histórico de transições sem escrita directa'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000004',true);
SELECT throws_ok(
 $q$SELECT public.inspect_transition_audit(
   current_setting('test.audit_a')::uuid,'in_review',NULL
 )$q$,
 '42501',NULL,'Observer não pode submeter auditoria para revisão'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000003',true);
SELECT lives_ok(
 $q$SELECT public.inspect_transition_audit(
   current_setting('test.audit_a')::uuid,'in_review',NULL
 )$q$,
 'Auditor atribuído envia auditoria completa para revisão'
);
RESET ROLE;
SELECT is(
 (SELECT status FROM public.inspect_audits WHERE id=current_setting('test.audit_a')::uuid),
 'in_review','Transição para in_review actualiza estado'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_state_events
  WHERE audit_id=current_setting('test.audit_a')::uuid),
 1,'Transição gera evento histórico'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
 $q$SELECT public.inspect_transition_audit(
   current_setting('test.audit_a')::uuid,'approved',NULL
 )$q$,
 '42501',NULL,'Auditor não pode aprovar a própria auditoria'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
 $q$SELECT public.inspect_assign_audit_role(
   current_setting('test.audit_a')::uuid,
   'c5200000-0000-4000-8000-000000000003',
   'reviewer',now(),NULL,'Tentativa de converter o auditor em reviewer depois do início'
 )$q$,
 '23514',NULL,'Owner não pode converter auditor em reviewer depois do início'
);
SELECT lives_ok(
 $q$SELECT public.inspect_assign_audit_role(
   current_setting('test.audit_a')::uuid,
   'c5200000-0000-4000-8000-000000000002',
   'reviewer',now(),NULL,NULL
 )$q$,
 'Owner atribui reviewer distinto antes da decisão'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $q$SELECT public.inspect_transition_audit(
   current_setting('test.audit_a')::uuid,'approved',NULL
 )$q$,
 'Reviewer atribuído aprova auditoria em revisão'
);
RESET ROLE;
SELECT is(
 (SELECT status FROM public.inspect_audits WHERE id=current_setting('test.audit_a')::uuid),
 'approved','Auditoria fica aprovada após decisão do reviewer'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_state_events
  WHERE audit_id=current_setting('test.audit_a')::uuid),
 2,'Histórico contém ambas as transições'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT public.inspect_submit_audit(current_setting('test.audit_a')::uuid)$q$,
 'Owner emite submissão imutável após aprovação'
);
RESET ROLE;
SELECT is(
 (SELECT status FROM public.inspect_audits WHERE id=current_setting('test.audit_a')::uuid),
 'submitted','Emissão da submissão altera o estado para submitted'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_submissions
  WHERE audit_id=current_setting('test.audit_a')::uuid),
 1,'É criada exactamente uma submissão para a auditoria'
);
SELECT set_config('test.audit_submission',
 (SELECT id::text FROM public.inspect_audit_submissions
  WHERE audit_id=current_setting('test.audit_a')::uuid AND submission_number=1),true);
SELECT ok(
 (SELECT snapshot_hash=encode(
    extensions.digest(convert_to(snapshot::text,'UTF8'),'sha256'),'hex')
  FROM public.inspect_audit_submissions
  WHERE audit_id=current_setting('test.audit_a')::uuid),
 'Hash SHA-256 corresponde ao snapshot persistido'
);
SELECT ok(
 (SELECT snapshot #>> '{results,0,result,status}'='non_compliant'
  FROM public.inspect_audit_submissions
  WHERE audit_id=current_setting('test.audit_a')::uuid),
 'Snapshot preserva o resultado aprovado por critério'
);
SELECT ok(
 (SELECT NOT (snapshot ? 'internal_notes')
         AND NOT (snapshot::text ILIKE '%Confirmar calibração%')
         AND NOT (snapshot @? '$.evidence[*].storage_path')
  FROM public.inspect_audit_submissions
  WHERE audit_id=current_setting('test.audit_a')::uuid),
 'Snapshot não expõe notas internas nem paths privados'
);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
 $q$UPDATE public.inspect_audit_submissions SET snapshot='{}'::jsonb
    WHERE audit_id=current_setting('test.audit_a')::uuid$q$,
 '42501',NULL,'Submissão não pode ser alterada directamente'
);
SELECT throws_ok(
 $q$SELECT public.inspect_submit_audit(current_setting('test.audit_a')::uuid)$q$,
 '23514',NULL,'Auditoria já submetida não pode ser novamente submetida'
);
RESET ROLE;

-- Workspace Owner retains management metadata visibility, but not snapshot contents
-- unless they hold an active audit assignment.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_submissions
  WHERE audit_id=current_setting('test.audit_a')::uuid),
 0,'Owner sem atribuição não lê o snapshot integral'
);
SELECT is(
 (SELECT count(*)::integer
  FROM public.inspect_get_audit_submission_metadata(current_setting('test.audit_a')::uuid)),
 1,'Owner sem atribuição consulta apenas os metadados da submissão'
);
SELECT is(
 (SELECT audit_status
  FROM public.inspect_get_audit_submission_metadata(current_setting('test.audit_a')::uuid)),
 'submitted','A projecção de gestão devolve o estado actual da auditoria'
);
SELECT lives_ok(
 $q$SELECT public.inspect_revoke_audit_assignment(
   (SELECT id FROM public.inspect_audit_assignments
    WHERE audit_id=current_setting('test.audit_a')::uuid
      AND user_id='c5200000-0000-4000-8000-000000000002'),
   'Teste de autorização: remover atribuição após aprovação'
 )$q$,
 'Owner pode revogar a atribuição do reviewer após a submissão'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000002',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_submissions
  WHERE audit_id=current_setting('test.audit_a')::uuid),
 0,'Editor sem atribuição não lê o snapshot integral'
);
SELECT throws_ok(
 $q$SELECT * FROM public.inspect_get_audit_submission_metadata(current_setting('test.audit_a')::uuid)$q$,
 '42501','Sem permissão para consultar os metadados desta submissão','Editor sem atribuição não consulta metadados reservados à gestão'
);
SELECT throws_ok(
 $q$SELECT public.inspect_get_audit_submission_report_payload(current_setting('test.audit_submission')::uuid)$q$,
 '42501',NULL,'Auditor com atribuição revogada não consegue voltar a obter o payload do relatório'
);
RESET ROLE;

-- Immutable amendment chain: preserve original submission and create a new effective snapshot.
SELECT ok(
  (SELECT column_name='submission_kind' FROM information_schema.columns
   WHERE table_schema='public' AND table_name='inspect_audit_submissions' AND column_name='submission_kind')
  AND to_regclass('public.inspect_audit_submission_amendment_items') IS NOT NULL
  AND to_regclass('public.inspect_audit_submission_amendment_events') IS NOT NULL
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_audit_submission_amendment_items'::regclass)
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_audit_submission_amendment_events'::regclass),
  'Adendas têm esquema e RLS próprios'
);
SELECT ok(
  has_function_privilege('authenticated','public.inspect_amend_audit_submission(uuid,uuid,text,jsonb)','EXECUTE')
  AND NOT has_function_privilege('anon','public.inspect_amend_audit_submission(uuid,uuid,text,jsonb)','EXECUTE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_submission_amendment_items','INSERT')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_submission_amendment_items','UPDATE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_submission_amendment_events','INSERT'),
  'Apenas a RPC autenticada pode criar adendas'
);

SELECT set_config('test.audit_original_submission',
  (SELECT id::text FROM public.inspect_audit_submissions
   WHERE audit_id=current_setting('test.audit_a')::uuid AND submission_number=1),true);
WITH inserted AS (
  INSERT INTO public.inspect_audit_evidence(
    inspect_organisation_id,establishment_id,audit_id,evidence_kind,storage_path,
    original_name,mime_type,size_bytes,uploaded_by
  )
  SELECT a.inspect_organisation_id,a.establishment_id,a.id,'document',
    'test/'||a.id::text||'/amendment-evidence.pdf',
    'amendment-evidence.pdf','application/pdf',1024,
    'c5200000-0000-4000-8000-000000000001'::uuid
  FROM public.inspect_audits a
  WHERE a.id=current_setting('test.audit_a')::uuid
  RETURNING id
)
SELECT set_config('test.audit_amendment_evidence',(SELECT id::text FROM inserted),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT set_config(
   'test.audit_amendment_submission',
   public.inspect_amend_audit_submission(
     current_setting('test.audit_a')::uuid,
     current_setting('test.audit_original_submission')::uuid,
     'Correcção de classificação após emissão do relatório',
     jsonb_build_array(
       jsonb_build_object(
         'item_kind','result_correction',
         'criterion_id',current_setting('test.audit_criterion'),
         'amended_value',jsonb_build_object(
           'status','compliant',
           'observation','Classificação corrigida após conferência documental',
           'justification',NULL
         ),
         'reason','A classificação anterior resultou de erro de transcrição.'
       ),
       jsonb_build_object(
         'item_kind','clarification',
         'criterion_id',current_setting('test.audit_criterion'),
         'amended_value',jsonb_build_object('text','Esclarecimento sobre a evidência analisada'),
         'reason','Clarificação do fundamento da correcção.'
       ),
       jsonb_build_object(
         'item_kind','additional_evidence',
         'evidence_id',current_setting('test.audit_amendment_evidence'),
         'amended_value','{}'::jsonb,
         'reason','Anexo documental adicional associado à adenda.'
       )
     )
   )::text,true
 )$q$,
 'Owner cria adenda sem alterar a submissão original'
);
RESET ROLE;

SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_submissions
  WHERE audit_id=current_setting('test.audit_a')::uuid),
 2,'A cadeia contém submissão original e adenda'
);
SELECT is(
 (SELECT submission_kind||':'||submission_number::text||':'||amendment_reason
  FROM public.inspect_audit_submissions
  WHERE id=current_setting('test.audit_amendment_submission')::uuid),
 'amendment:2:Correcção de classificação após emissão do relatório',
 'A adenda recebe tipo, número sequencial e motivo'
);
SELECT is(
 (SELECT previous_submission_id FROM public.inspect_audit_submissions
  WHERE id=current_setting('test.audit_amendment_submission')::uuid),
 current_setting('test.audit_original_submission')::uuid,
 'A adenda aponta para a submissão imediatamente anterior'
);
SELECT ok(
 (SELECT snapshot_hash=encode(
    extensions.digest(convert_to(snapshot::text,'UTF8'),'sha256'),'hex')
  FROM public.inspect_audit_submissions
  WHERE id=current_setting('test.audit_amendment_submission')::uuid),
 'Hash SHA-256 corresponde ao snapshot da adenda'
);
SELECT is(
 (SELECT snapshot #>> '{effective_snapshot,results,0,result,status}'
  FROM public.inspect_audit_submissions
  WHERE id=current_setting('test.audit_amendment_submission')::uuid),
 'compliant','Snapshot efectivo reflecte a correcção do resultado'
);
SELECT is(
 (SELECT snapshot #>> '{results,0,result,status}'
  FROM public.inspect_audit_submissions
  WHERE id=current_setting('test.audit_original_submission')::uuid),
 'non_compliant','Snapshot original permanece inalterado'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_submission_amendment_items
  WHERE submission_id=current_setting('test.audit_amendment_submission')::uuid),
 3,'A adenda regista os três tipos de item suportados'
);
SELECT is(
 (SELECT (previous_value->>'status')||'>'||(amended_value->>'status')
  FROM public.inspect_audit_submission_amendment_items
  WHERE submission_id=current_setting('test.audit_amendment_submission')::uuid
    AND item_kind='result_correction'),
 'non_compliant>compliant','O item preserva o valor anterior e o corrigido'
);
SELECT ok(
 (SELECT amended_value->>'updated_by'='c5200000-0000-4000-8000-000000000001'
         AND amended_value->>'updated_at' IS NOT NULL
  FROM public.inspect_audit_submission_amendment_items
  WHERE submission_id=current_setting('test.audit_amendment_submission')::uuid
    AND item_kind='result_correction'),
 'Snapshot corrigido identifica actor e instante da correcção'
);
SELECT is(
 (SELECT snapshot #>> '{effective_snapshot,clarifications,0,text}'
  FROM public.inspect_audit_submissions
  WHERE id=current_setting('test.audit_amendment_submission')::uuid),
 'Esclarecimento sobre a evidência analisada',
 'Snapshot efectivo inclui esclarecimento associado ao critério'
);
SELECT ok(
 (SELECT snapshot->'effective_snapshot'->'evidence' @>
    jsonb_build_array(jsonb_build_object('id',current_setting('test.audit_amendment_evidence')))
    AND NOT (snapshot::text ILIKE '%test/%amendment-evidence.pdf%')
  FROM public.inspect_audit_submissions
  WHERE id=current_setting('test.audit_amendment_submission')::uuid),
 'Snapshot efectivo inclui metadados de evidência sem caminho Storage'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_submission_amendment_events
  WHERE new_submission_id=current_setting('test.audit_amendment_submission')::uuid),
 1,'A adenda cria um evento append-only'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
 $q$SELECT public.inspect_amend_audit_submission(
   current_setting('test.audit_a')::uuid,
   current_setting('test.audit_original_submission')::uuid,
   'Tentativa concorrente desactualizada',
   jsonb_build_array(jsonb_build_object(
     'item_kind','clarification','amended_value',jsonb_build_object('text','Esclarecimento adicional'),
     'reason','Teste de predecessor desactualizado'
   ))
 )$q$,
 '40001',NULL,'Predecessor desactualizado é rejeitado'
);
RESET ROLE;
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_submissions
  WHERE audit_id=current_setting('test.audit_a')::uuid),
 2,'Conflito não cria submissão parcial'
);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_submissions
  WHERE id=current_setting('test.audit_amendment_submission')::uuid),
 0,'Owner sem atribuição não lê o snapshot da adenda'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_submission_amendment_items
  WHERE submission_id=current_setting('test.audit_amendment_submission')::uuid),
 0,'Owner sem atribuição não lê o conteúdo dos itens de adenda'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_get_audit_submission_metadata(current_setting('test.audit_a')::uuid)),
 2,'Owner consulta metadados das duas submissões'
);
SELECT is(
 (SELECT submission_kind||':'||previous_submission_id::text
  FROM public.inspect_get_audit_submission_chain_metadata(current_setting('test.audit_a')::uuid)
  WHERE submission_number=2),
 'amendment:'||current_setting('test.audit_original_submission'),
 'Owner consulta tipo e predecessor sem ler snapshots'
);
RESET ROLE;

-- Immutable PDF artefacts tied to the exact original/amendment submission.
SELECT ok(
  to_regclass('public.inspect_reports') IS NOT NULL
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_reports'::regclass)
  AND (SELECT NOT "public" FROM storage.buckets WHERE id='inspect-relatorios')
  AND NOT EXISTS (
    SELECT 1 FROM pg_policy p
    WHERE p.polrelid='storage.objects'::regclass
      AND (
        coalesce(pg_get_expr(p.polqual,p.polrelid),'') ILIKE '%inspect-relatorios%'
        OR coalesce(pg_get_expr(p.polwithcheck,p.polrelid),'') ILIKE '%inspect-relatorios%'
      )
  ),
  'Relatórios têm tabela com RLS, bucket privado e sem acesso directo Storage'
);
SELECT ok(
  has_table_privilege('authenticated','public.inspect_reports','SELECT')
  AND NOT has_table_privilege('authenticated','public.inspect_reports','INSERT')
  AND NOT has_table_privilege('authenticated','public.inspect_reports','UPDATE')
  AND NOT has_table_privilege('authenticated','public.inspect_reports','DELETE')
  AND has_function_privilege('authenticated','public.inspect_get_audit_submission_report_payload(uuid)','EXECUTE')
  AND has_function_privilege('authenticated','public.inspect_register_audit_report(uuid,text,text,bigint,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.inspect_get_audit_submission_report_payload(uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.inspect_register_audit_report(uuid,text,text,bigint,text)','EXECUTE'),
  'Acesso a relatórios é apenas leitura directa e RPC autenticada'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
WITH report_payload AS (
  SELECT public.inspect_get_audit_submission_report_payload(
    current_setting('test.audit_amendment_submission')::uuid
  ) AS payload
)
SELECT ok(
  (payload->>'snapshot_hash') ~ '^[0-9a-f]{64}$'
  AND jsonb_typeof(payload->'snapshot')='object'
  AND payload->'snapshot' <> '{}'::jsonb,
  'Payload do relatório valida e devolve o snapshot exacto com hash SHA-256'
)
FROM report_payload;
RESET ROLE;
SELECT set_config(
  'test.audit_report_path',
  (SELECT inspect_organisation_id::text||'/'||audit_id::text||'/'||id::text||'/'||
          gen_random_uuid()::text||'.pdf'
   FROM public.inspect_audit_submissions
   WHERE id=current_setting('test.audit_amendment_submission')::uuid),
  true
);
INSERT INTO storage.objects(bucket_id,name,owner_id,metadata)
VALUES (
  'inspect-relatorios',
  current_setting('test.audit_report_path'),
  'service_role',
  jsonb_build_object('mimetype','application/pdf','size',1024)
);
SET LOCAL ROLE authenticated;
SELECT set_config(
  'test.audit_report_id',
  public.inspect_register_audit_report(
    current_setting('test.audit_amendment_submission')::uuid,
    current_setting('test.audit_report_path'),
    repeat('a',64),
    1024,
    'inspect-audit-pdf-v1'
  )::text,
  true
);
SELECT is(
  (SELECT submission_id FROM public.inspect_reports
   WHERE id=current_setting('test.audit_report_id')::uuid),
  current_setting('test.audit_amendment_submission')::uuid,
  'O relatório fica ligado à submissão exacta da adenda'
);
SELECT is(
  (SELECT count(*)::integer FROM public.inspect_reports
   WHERE audit_id=current_setting('test.audit_a')::uuid),
  1,
  'O relatório emitido fica disponível na cadeia da auditoria'
);
SELECT throws_ok(
  $q$UPDATE public.inspect_reports SET file_sha256=repeat('b',64)
     WHERE id=current_setting('test.audit_report_id')::uuid$q$,
  '42501',NULL,'O actor não pode alterar um relatório emitido'
);
SELECT throws_ok(
  $q$DELETE FROM public.inspect_reports
     WHERE id=current_setting('test.audit_report_id')::uuid$q$,
  '42501',NULL,'O actor não pode apagar um relatório emitido'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000006',true);
SELECT throws_ok(
  $q$SELECT public.inspect_get_audit_submission_report_payload(
    current_setting('test.audit_amendment_submission')::uuid
  )$q$,
  '42501',NULL,'Utilizador sem atribuição nem gestão não obtém o snapshot do relatório'
);
RESET ROLE;

-- Atomic audit creation: the creator's initial auditor assignment is part of the same transaction.
SELECT ok(
  has_function_privilege(
    'authenticated',
    'public.inspect_create_audit_with_initial_assignment(uuid,uuid,uuid,text,text,uuid,text,timestamp with time zone)',
    'EXECUTE'
  )
  AND NOT has_function_privilege(
    'anon',
    'public.inspect_create_audit_with_initial_assignment(uuid,uuid,uuid,text,text,uuid,text,timestamp with time zone)',
    'EXECUTE'
  ),
  'Criação atómica de auditoria disponível apenas a authenticated'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT set_config(
      'test.audit_atomic',
      public.inspect_create_audit_with_initial_assignment(
        current_setting('test.audit_org_a')::uuid,
        'c5600000-0000-4000-8000-000000000001',
        current_setting('test.audit_version')::uuid,
        'Auditoria atómica',
        'Identificação do operador pendente',
        'c5700000-0000-4000-8000-000000000001',
        'Âmbito de teste',
        NULL
      )::text,
      true
    )$q$,
 'A auditoria e a atribuição inicial são criadas numa única operação'
);
RESET ROLE;

SELECT is(
  (SELECT count(*)::integer
   FROM public.inspect_audit_assignments
   WHERE audit_id=current_setting('test.audit_atomic')::uuid
     AND user_id='c5200000-0000-4000-8000-000000000001'
     AND assignment_role='auditor'
     AND status='active'),
  1,
  'O criador fica atribuído como auditor na mesma transacção'
);

-- Force the assignment insert to fail and prove the audit insert is rolled back.
CREATE OR REPLACE FUNCTION public.test_fail_inspect_audit_assignment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF pg_catalog.current_setting('test.fail_inspect_assignment',true)='on' THEN
    RAISE EXCEPTION 'forced failure' USING ERRCODE='P0001';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER test_fail_inspect_audit_assignment
BEFORE INSERT ON public.inspect_audit_assignments
FOR EACH ROW EXECUTE FUNCTION public.test_fail_inspect_audit_assignment();

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT set_config('test.fail_inspect_assignment','on',true);
SELECT throws_ok(
 $q$SELECT public.inspect_create_audit_with_initial_assignment(
      current_setting('test.audit_org_a')::uuid,
      'c5600000-0000-4000-8000-000000000001',
      current_setting('test.audit_version')::uuid,
      'Auditoria rollback transaccional',
      'Identificação do operador pendente',
      NULL,
      NULL,
      NULL
    )$q$,
 'P0001','forced failure',
 'Falha ao criar a atribuição aborta a operação completa'
);
RESET ROLE;

SELECT is(
  (SELECT count(*)::integer FROM public.inspect_audits
   WHERE title='Auditoria rollback transaccional'),
  0,
  'Falha na atribuição reverte a criação da auditoria sem deixar registo parcial'
);

DROP TRIGGER test_fail_inspect_audit_assignment ON public.inspect_audit_assignments;
DROP FUNCTION public.test_fail_inspect_audit_assignment();

RESET ROLE;
UPDATE public.fkt_account_approvals
SET status='rejected',reviewed_at=clock_timestamp(),reviewed_by=user_id,
    review_note='Rejeição temporária da fixture para teste'
WHERE user_id='c5200000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
  $q$SELECT public.inspect_get_audit_submission_report_payload(
    current_setting('test.audit_amendment_submission')::uuid
  )$q$,
  '42501',NULL,'Proprietário com conta rejeitada não obtém payload de relatório Inspect'
);
RESET ROLE;
UPDATE public.fkt_account_approvals
SET status='approved',reviewed_at=clock_timestamp(),reviewed_by=user_id,
    review_note='Restauro da fixture após teste'
WHERE user_id='c5200000-0000-4000-8000-000000000001';

SELECT * FROM finish();
ROLLBACK;
