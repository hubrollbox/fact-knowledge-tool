-- FKT Inspect: versioned audit-template schema, grants, RLS and immutability.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(20);

SELECT ok(
  (SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN (
    'public.inspect_audit_templates'::regclass,
    'public.inspect_audit_template_versions'::regclass,
    'public.inspect_audit_sections'::regclass,
    'public.inspect_audit_criteria'::regclass
  )),
  'RLS activa nas quatro tabelas de modelos de auditoria'
);
SELECT ok(
  NOT has_table_privilege('anon','public.inspect_audit_templates','SELECT')
  AND NOT has_table_privilege('anon','public.inspect_audit_template_versions','SELECT')
  AND NOT has_table_privilege('anon','public.inspect_audit_sections','SELECT')
  AND NOT has_table_privilege('anon','public.inspect_audit_criteria','SELECT'),
  'anon não tem acesso às tabelas de modelos'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.inspect_audit_templates','DELETE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_template_versions','DELETE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_sections','DELETE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_criteria','DELETE'),
  'authenticated não tem DELETE directo'
);
SELECT ok(
  NOT has_column_privilege('authenticated','public.inspect_audit_template_versions','status','INSERT')
  AND NOT has_column_privilege('authenticated','public.inspect_audit_template_versions','version_number','INSERT')
  AND NOT has_column_privilege('authenticated','public.inspect_audit_template_versions','published_by','UPDATE')
  AND NOT has_column_privilege('authenticated','public.inspect_audit_criteria','inspect_organisation_id','UPDATE'),
  'Actor, tenant, versão e publicação não são controlados pelo cliente'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_audit_templates_org_code_unique'),
  'Código do template tem índice único normalizado por organização'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_audit_criteria'::regclass AND conname='inspect_audit_criteria_section_version_org_fk'),
  'Critério tem FK composta para secção, versão e organização'
);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a9100000-0000-4000-8000-000000000001','authenticated','authenticated','audit-template-owner@example.test','{}'::jsonb,now(),now()),
 ('a9100000-0000-4000-8000-000000000002','authenticated','authenticated','audit-template-editor@example.test','{}'::jsonb,now(),now()),
 ('a9100000-0000-4000-8000-000000000003','authenticated','authenticated','audit-template-viewer@example.test','{}'::jsonb,now(),now()),
 ('a9100000-0000-4000-8000-000000000004','authenticated','authenticated','audit-template-other@example.test','{}'::jsonb,now(),now());

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b9100000-0000-4000-8000-000000000001','a9100000-0000-4000-8000-000000000001','obras','Audit templates A'),
 ('b9100000-0000-4000-8000-000000000002','a9100000-0000-4000-8000-000000000004','obras','Audit templates B');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b9100000-0000-4000-8000-000000000001','inspect',true,'a9100000-0000-4000-8000-000000000001'),
 ('b9100000-0000-4000-8000-000000000002','inspect',true,'a9100000-0000-4000-8000-000000000004');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b9100000-0000-4000-8000-000000000001','a9100000-0000-4000-8000-000000000002','editor'),
 ('b9100000-0000-4000-8000-000000000001','a9100000-0000-4000-8000-000000000003','viewer');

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
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name)
    VALUES (current_setting('test.audit_template_org_a')::uuid,'HIGIENE-01','Auditoria de higiene')$q$,
 'Editor cria template na organização autorizada'
);
RESET ROLE;
SELECT set_config('test.audit_template_id',
 (SELECT id::text FROM public.inspect_audit_templates WHERE code='HIGIENE-01'),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_template_versions(template_id)
    VALUES (current_setting('test.audit_template_id')::uuid)$q$,
 'Editor cria versão draft sem controlar tenant, número ou estado'
);
RESET ROLE;
SELECT set_config('test.audit_version_id',
 (SELECT id::text FROM public.inspect_audit_template_versions
  WHERE template_id=current_setting('test.audit_template_id')::uuid),true);
SELECT is(
 (SELECT version_number FROM public.inspect_audit_template_versions WHERE id=current_setting('test.audit_version_id')::uuid),
 1,'Primeira versão recebe número 1 no servidor'
);
SELECT is(
 (SELECT status FROM public.inspect_audit_template_versions WHERE id=current_setting('test.audit_version_id')::uuid),
 'draft','Nova versão começa obrigatoriamente em draft'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_sections(inspect_organisation_id,template_version_id,code,title)
    VALUES (current_setting('test.audit_template_org_a')::uuid,current_setting('test.audit_version_id')::uuid,'SEC-01','Instalações')$q$,
 'Editor cria secção em versão draft'
);
RESET ROLE;
SELECT set_config('test.audit_section_id',
 (SELECT id::text FROM public.inspect_audit_sections WHERE code='SEC-01'),true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $q$INSERT INTO public.inspect_audit_criteria(inspect_organisation_id,template_version_id,section_id,code,title,response_type)
    VALUES (current_setting('test.audit_template_org_a')::uuid,current_setting('test.audit_version_id')::uuid,current_setting('test.audit_section_id')::uuid,'C-01','Superfícies íntegras','binary')$q$,
 'Editor cria critério ligado à secção da mesma versão'
);
RESET ROLE;

SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_criteria(inspect_organisation_id,template_version_id,section_id,code,title,response_type)
    VALUES (current_setting('test.audit_template_org_a')::uuid,current_setting('test.audit_version_id')::uuid,'b9100000-0000-4000-8000-000000000099','C-02','Critério inválido','binary')$q$,
 '23503',NULL,'Não permite critério ligado a secção inexistente/outra versão'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000003',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_templates),1,
 'Viewer lê modelos da organização'
);
SELECT throws_ok(
 $q$INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name)
    VALUES (current_setting('test.audit_template_org_a')::uuid,'VIEWER-01','Não permitido')$q$,
 '42501',NULL,'Viewer não cria templates'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000004',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_audit_templates),0,
 'Outro workspace não lê templates da organização A'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000002',true);
SELECT throws_ok(
 $q$UPDATE public.inspect_audit_template_versions SET status='published' WHERE id=current_setting('test.audit_version_id')::uuid$q$,
 '42501',NULL,'Editor não pode publicar directamente uma versão'
);
SELECT lives_ok(
 $q$UPDATE public.inspect_audit_template_versions SET change_summary='Revisão editorial' WHERE id=current_setting('test.audit_version_id')::uuid$q$,
 'Versão draft permite actualizar apenas o resumo de alteração'
);
SELECT set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000003',true);
WITH changed AS (
 UPDATE public.inspect_audit_sections SET title='Alteração viewer'
 WHERE id=current_setting('test.audit_section_id')::uuid RETURNING id
)
SELECT is((SELECT count(*)::integer FROM changed),0,'Viewer não consegue alterar secções');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
