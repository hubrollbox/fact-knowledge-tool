-- FKT Inspect: audit-template owner/admin authorization, lifecycle and tenant integrity.
-- Run with: supabase test db --local. All fixtures are rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a9100000-0000-4000-8000-000000000001','authenticated','authenticated','audit-template-owner@example.test','{}'::jsonb,now(),now()),
 ('a9100000-0000-4000-8000-000000000002','authenticated','authenticated','audit-template-admin@example.test','{}'::jsonb,now(),now()),
 ('a9100000-0000-4000-8000-000000000003','authenticated','authenticated','audit-template-editor@example.test','{}'::jsonb,now(),now()),
 ('a9100000-0000-4000-8000-000000000004','authenticated','authenticated','audit-template-viewer@example.test','{}'::jsonb,now(),now()),
 ('a9100000-0000-4000-8000-000000000005','authenticated','authenticated','audit-template-other@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b9100000-0000-4000-8000-000000000001','a9100000-0000-4000-8000-000000000001','obras','Audit templates A'),
 ('b9100000-0000-4000-8000-000000000002','a9100000-0000-4000-8000-000000000005','obras','Audit templates B');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b9100000-0000-4000-8000-000000000001','inspect',true,'a9100000-0000-4000-8000-000000000001'),
 ('b9100000-0000-4000-8000-000000000002','inspect',true,'a9100000-0000-4000-8000-000000000005');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b9100000-0000-4000-8000-000000000001','a9100000-0000-4000-8000-000000000002','editor'),
 ('b9100000-0000-4000-8000-000000000001','a9100000-0000-4000-8000-000000000003','editor'),
 ('b9100000-0000-4000-8000-000000000001','a9100000-0000-4000-8000-000000000004','viewer');

SELECT plan(39);

SELECT ok(
  (SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN (
    'public.inspect_audit_templates'::regclass,
    'public.inspect_audit_template_versions'::regclass,
    'public.inspect_audit_sections'::regclass,
    'public.inspect_audit_criteria'::regclass,
    'public.inspect_audit_template_events'::regclass
  )),
  'RLS activa nas cinco tabelas do catálogo'
);
SELECT ok(
  NOT has_table_privilege('anon','public.inspect_audit_templates','SELECT')
  AND NOT has_table_privilege('anon','public.inspect_audit_template_versions','SELECT')
  AND NOT has_table_privilege('anon','public.inspect_audit_sections','SELECT')
  AND NOT has_table_privilege('anon','public.inspect_audit_criteria','SELECT')
  AND NOT has_table_privilege('anon','public.inspect_audit_template_events','SELECT'),
  'anon não tem acesso ao catálogo'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.inspect_audit_templates','DELETE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_template_versions','DELETE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_sections','DELETE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_criteria','DELETE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_template_events','INSERT'),
  'Não há DELETE directo nem escrita directa do histórico'
);
SELECT ok(
  NOT has_column_privilege('authenticated','public.inspect_audit_template_versions','status','UPDATE')
  AND NOT has_column_privilege('authenticated','public.inspect_audit_template_versions','published_by','UPDATE')
  AND NOT has_column_privilege('authenticated','public.inspect_audit_template_versions','snapshot','UPDATE'),
  'Estado, actor e snapshot de publicação não são controlados pelo cliente'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_audit_criteria'::regclass
          AND conname='inspect_audit_criteria_section_version_org_fk'),
  'Critério tem FK composta para secção, versão e organização'
);

-- Organisation A and B are both enabled through workspace_modules, despite
-- their primary workspace module being Works.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_organisations(workspace_id,organisation_type,display_name)
    VALUES ('b9100000-0000-4000-8000-000000000001','consultant','Audit Template Org A')$q$,
 'Owner cria organização Inspect com módulo activo'
);
RESET ROLE;
SELECT set_config('test.audit_template_org_a',
 (SELECT id::text FROM public.inspect_organisations WHERE display_name='Audit Template Org A'),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000005',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_organisations(workspace_id,organisation_type,display_name)
    VALUES ('b9100000-0000-4000-8000-000000000002','consultant','Audit Template Org B')$q$,
 'Segundo owner cria organização Inspect independente'
);
RESET ROLE;
SELECT set_config('test.audit_template_org_b',
 (SELECT id::text FROM public.inspect_organisations WHERE display_name='Audit Template Org B'),true);

-- Prepare a section in another organisation for the composite-FK negative test.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000005',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name)
    VALUES (current_setting('test.audit_template_org_b')::uuid,'B-TEMPLATE','Modelo B')$q$,
 'Owner B cria o seu template'
);
RESET ROLE;
SELECT set_config('test.audit_template_b',
 (SELECT id::text FROM public.inspect_audit_templates WHERE code='B-TEMPLATE'),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000005',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_template_versions(template_id)
    VALUES (current_setting('test.audit_template_b')::uuid)$q$,
 'Owner B cria a primeira versão'
);
RESET ROLE;
SELECT set_config('test.audit_version_b',
 (SELECT id::text FROM public.inspect_audit_template_versions
  WHERE template_id=current_setting('test.audit_template_b')::uuid),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000005',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_sections(inspect_organisation_id,template_version_id,code,title)
    VALUES (current_setting('test.audit_template_org_b')::uuid,current_setting('test.audit_version_b')::uuid,'B-SEC','Secção B')$q$,
 'Owner B cria secção na sua versão'
);
RESET ROLE;
SELECT set_config('test.audit_section_b',
 (SELECT id::text FROM public.inspect_audit_sections WHERE code='B-SEC'),true);

-- Owner A and admin A alone manage the organisation-level template catalogue.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name)
    VALUES (current_setting('test.audit_template_org_a')::uuid,'HIGIENE-01','Auditoria de higiene')$q$,
 'Core owner cria template sem membership Inspect por estabelecimento'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_establishment_memberships),
 0,
 'Gestão do catálogo não exige membership Inspect por estabelecimento'
);
RESET ROLE;
SELECT set_config('test.audit_template_a',
 (SELECT id::text FROM public.inspect_audit_templates WHERE code='HIGIENE-01'),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name)
    VALUES (current_setting('test.audit_template_org_a')::uuid,'ADMIN-01','Modelo do administrador')$q$,
 'Core Owner também cria templates'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name)
    VALUES (current_setting('test.audit_template_org_a')::uuid,'EDITOR-BLOCK','Não permitido')$q$,
 '42501',NULL,'Editor não cria templates'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_templates),2,
 'Editor pode consultar os templates da organização'
);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_template_versions(template_id)
    VALUES (current_setting('test.audit_template_a')::uuid)$q$,
 '42501',NULL,'Editor não cria versões'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000004',true);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name)
    VALUES (current_setting('test.audit_template_org_a')::uuid,'VIEWER-BLOCK','Não permitido')$q$,
 '42501',NULL,'Viewer não cria templates'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_templates),2,
 'Viewer tem leitura do catálogo'
);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_template_versions(template_id)
    VALUES (current_setting('test.audit_template_a')::uuid)$q$,
 '42501',NULL,'Viewer não cria versões'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000005',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_templates
  WHERE inspect_organisation_id=current_setting('test.audit_template_org_a')::uuid),0,
 'Outro workspace não consulta templates da organização A'
);
RESET ROLE;

-- Owner A creates version and section. Cross-organisation section reference must fail.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_template_versions(template_id)
    VALUES (current_setting('test.audit_template_a')::uuid)$q$,
 'Owner cria a primeira versão do template A'
);
RESET ROLE;
SELECT set_config('test.audit_version_a',
 (SELECT id::text FROM public.inspect_audit_template_versions
  WHERE template_id=current_setting('test.audit_template_a')::uuid),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_sections(inspect_organisation_id,template_version_id,code,title)
    VALUES (current_setting('test.audit_template_org_a')::uuid,current_setting('test.audit_version_a')::uuid,'SEC-01','Instalações')$q$,
 'Owner cria secção em draft'
);
RESET ROLE;
SELECT set_config('test.audit_section_a',
 (SELECT id::text FROM public.inspect_audit_sections WHERE code='SEC-01'),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_criteria(inspect_organisation_id,template_version_id,section_id,code,title,response_type)
    VALUES (current_setting('test.audit_template_org_a')::uuid,current_setting('test.audit_version_a')::uuid,
            current_setting('test.audit_section_b')::uuid,'C-CROSS','Referência cruzada','binary')$q$,
 '23503',NULL,'FK composta impede critério ligado a secção de outra organização/versão'
);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_criteria(inspect_organisation_id,template_version_id,section_id,code,title,response_type,reference_source,reference_locator)
    VALUES (current_setting('test.audit_template_org_a')::uuid,current_setting('test.audit_version_a')::uuid,
            current_setting('test.audit_section_a')::uuid,'C-01','Superfícies íntegras','binary',
            'Regulamento (CE) n.º 852/2004','Anexo II')$q$,
 'Owner cria critério ligado à secção da mesma versão'
);
RESET ROLE;
SELECT set_config('test.audit_criterion_a',
 (SELECT id::text FROM public.inspect_audit_criteria WHERE code='C-01'),true);

-- Editor/viewer cannot write sections or criteria.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_sections(inspect_organisation_id,template_version_id,code,title)
    VALUES (current_setting('test.audit_template_org_a')::uuid,current_setting('test.audit_version_a')::uuid,'EDITOR-SEC','Não permitido')$q$,
 '42501',NULL,'Editor não cria secções de modelos'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000004',true);
WITH changed AS (
 UPDATE public.inspect_audit_criteria SET title='Alteração viewer'
 WHERE id=current_setting('test.audit_criterion_a')::uuid RETURNING id
)
SELECT is((SELECT count(*)::integer FROM changed),0,'Viewer não consegue alterar critérios');
RESET ROLE;

-- Lifecycle is exclusively server-controlled and only owner/admin can request it.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT public.inspect_submit_audit_template_version(current_setting('test.audit_version_a')::uuid)$q$,
 'Owner submete versão completa para revisão'
);
SELECT throws_ok(
 $q$UPDATE public.inspect_audit_template_versions SET status='published'
    WHERE id=current_setting('test.audit_version_a')::uuid$q$,
 '42501',NULL,'Cliente não pode alterar directamente o estado da versão'
);
WITH changed AS (
 UPDATE public.inspect_audit_criteria SET title='Alteração em revisão'
 WHERE id=current_setting('test.audit_criterion_a')::uuid RETURNING id
)
SELECT is((SELECT count(*)::integer FROM changed),0,'Critérios não são editáveis em in_review');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT public.inspect_return_audit_template_version(
      current_setting('test.audit_version_a')::uuid,'Corrigir descrição do critério'
    )$q$,
 'Owner devolve versão com motivo obrigatório'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$UPDATE public.inspect_audit_criteria SET title='Superfícies íntegras e em bom estado'
    WHERE id=current_setting('test.audit_criterion_a')::uuid$q$,
 'Draft devolvido volta a permitir edição'
);
SELECT lives_ok(
 $q$SELECT public.inspect_submit_audit_template_version(current_setting('test.audit_version_a')::uuid)$q$,
 'Owner volta a submeter versão corrigida'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT public.inspect_publish_audit_template_version(current_setting('test.audit_version_a')::uuid)$q$,
 'Owner publica versão em transacção'
);
RESET ROLE;

SELECT ok(
 (SELECT status='published' AND length(content_hash)=64 AND snapshot<>'{}'::jsonb
         AND published_by='a9100000-0000-4000-8000-000000000001'::uuid
  FROM public.inspect_audit_template_versions
  WHERE id=current_setting('test.audit_version_a')::uuid),
 'Publicação guarda snapshot, hash SHA-256 e actor'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
WITH changed AS (
 UPDATE public.inspect_audit_criteria SET title='Alteração após publicação'
 WHERE id=current_setting('test.audit_criterion_a')::uuid RETURNING id
)
SELECT is((SELECT count(*)::integer FROM changed),0,'Critérios publicados são imutáveis');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$SELECT public.inspect_retire_audit_template_version(current_setting('test.audit_version_a')::uuid)$q$,
 'Owner retira versão publicada sem a apagar'
);
RESET ROLE;

SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_template_events
  WHERE template_version_id=current_setting('test.audit_version_a')::uuid),
 6,
 'Histórico append-only regista criação, submissões, devolução, publicação e retirada'
);

-- Suspended organisations retain history but block every editorial write.
SET LOCAL ROLE postgres;
UPDATE public.inspect_organisations
SET status='suspended'
WHERE id=current_setting('test.audit_template_org_a')::uuid;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name)
    VALUES (current_setting('test.audit_template_org_a')::uuid,'SUSPENDED-BLOCK','Bloqueado')$q$,
 '42501',NULL,'Organização suspensa não permite criar modelos'
);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_template_versions(template_id)
    VALUES (current_setting('test.audit_template_a')::uuid)$q$,
 '42501',NULL,'Organização suspensa não permite criar versões'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
