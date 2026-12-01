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
 ('c5200000-0000-4000-8000-000000000005','authenticated','authenticated','audit-owner-b@example.test','{}'::jsonb,now(),now());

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
 ('c5300000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000002','admin'),
 ('c5300000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000003','editor'),
 ('c5300000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000004','viewer');

SELECT plan(65);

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
  'c5200000-0000-4000-8000-000000000005','c5200000-0000-4000-8000-000000000005');

INSERT INTO public.inspect_client_establishments(
 id,inspect_organisation_id,client_id,establishment_id,valid_from,created_by,updated_by
) VALUES
 ('c5700000-0000-4000-8000-000000000001',current_setting('test.audit_org_a')::uuid,
  'c5500000-0000-4000-8000-000000000001','c5600000-0000-4000-8000-000000000001',
  now()-interval '1 day','c5200000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000001'),
 ('c5700000-0000-4000-8000-000000000002',current_setting('test.audit_org_b')::uuid,
  'c5500000-0000-4000-8000-000000000003','c5600000-0000-4000-8000-000000000002',
  now()-interval '1 day','c5200000-0000-4000-8000-000000000005','c5200000-0000-4000-8000-000000000005');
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
SELECT set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audits(
      inspect_organisation_id,establishment_id,operator_identity_pending_reason,
      template_version_id,title
    ) VALUES (
      current_setting('test.audit_org_a')::uuid,'c5600000-0000-4000-8000-000000000001',
      'Operador pendente',current_setting('test.audit_version')::uuid,'Auditoria criada por admin'
    )$q$,
 'Admin também pode criar metadados de auditoria'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audits
  WHERE inspect_organisation_id=current_setting('test.audit_org_a')::uuid),
 3,'Owner/admin consultam metadados das auditorias da sua organização'
);
SELECT throws_ok(
 $q$UPDATE public.inspect_audits SET status='in_progress'
    WHERE id=current_setting('test.audit_a')::uuid$q$,
 '42501',NULL,'Estado não pode ser alterado directamente'
);
SELECT lives_ok(
 $q$UPDATE public.inspect_audits SET title='Auditoria A1 revista'
    WHERE id=current_setting('test.audit_a')::uuid$q$,
 'Owner/admin podem corrigir metadados enquanto draft'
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
  WHERE title='Auditoria criada por admin'),
 0,'Editor não consulta outra auditoria sem atribuição'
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

SELECT * FROM finish();
ROLLBACK;
