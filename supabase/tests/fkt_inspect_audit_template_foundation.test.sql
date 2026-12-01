-- FKT Inspect audit-template foundation: RLS, version lifecycle and tenant integrity.
-- Run with: supabase test db --local. All fixtures are rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id, aud, role, email, created_at, updated_at)
VALUES
  ('c3000000-0000-4000-8000-000000000001','authenticated','authenticated','template-owner@example.test',now(),now()),
  ('c3000000-0000-4000-8000-000000000002','authenticated','authenticated','template-admin@example.test',now(),now()),
  ('c3000000-0000-4000-8000-000000000003','authenticated','authenticated','template-editor@example.test',now(),now()),
  ('c3000000-0000-4000-8000-000000000004','authenticated','authenticated','template-viewer@example.test',now(),now()),
  ('c3000000-0000-4000-8000-000000000005','authenticated','authenticated','template-outsider@example.test',now(),now());

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('c3100000-0000-4000-8000-000000000001',
        'c3000000-0000-4000-8000-000000000001','inspect','Template permissions test');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('c3100000-0000-4000-8000-000000000001','c3000000-0000-4000-8000-000000000002','admin'),
 ('c3100000-0000-4000-8000-000000000001','c3000000-0000-4000-8000-000000000003','editor'),
 ('c3100000-0000-4000-8000-000000000001','c3000000-0000-4000-8000-000000000004','viewer');

SELECT set_config('request.jwt.claim.sub','c3000000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_organisations (workspace_id,organisation_type,display_name)
VALUES ('c3100000-0000-4000-8000-000000000001','consultant','Organização de auditorias teste');

SELECT plan(33);

SELECT ok(to_regclass('public.inspect_audit_templates') IS NOT NULL,'Tabela de modelos existe');
SELECT ok(to_regclass('public.inspect_audit_template_versions') IS NOT NULL,'Tabela de versões existe');
SELECT ok(to_regclass('public.inspect_audit_sections') IS NOT NULL,'Tabela de secções existe');
SELECT ok(to_regclass('public.inspect_audit_criteria') IS NOT NULL,'Tabela de critérios existe');
SELECT ok(to_regclass('public.inspect_audit_template_events') IS NOT NULL,'Tabela de eventos editoriais existe');
SELECT ok(
  (SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN (
    'public.inspect_audit_templates'::regclass,
    'public.inspect_audit_template_versions'::regclass,
    'public.inspect_audit_sections'::regclass,
    'public.inspect_audit_criteria'::regclass,
    'public.inspect_audit_template_events'::regclass
  )),
  'RLS activa nas cinco tabelas'
);
SELECT ok(
  NOT has_table_privilege('anon','public.inspect_audit_templates','SELECT')
  AND NOT has_table_privilege('anon','public.inspect_audit_criteria','SELECT'),
  'anon não tem leitura do catálogo'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.inspect_audit_template_versions','INSERT')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_template_versions','UPDATE')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_template_events','INSERT')
  AND NOT has_table_privilege('authenticated','public.inspect_audit_template_events','DELETE'),
  'Versões e eventos não admitem escrita directa'
);

-- Owner creates the organisation-level template without any establishment membership.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c3000000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
  $q$ INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name,description)
     SELECT id,'HIGIENE-BASE','Auditoria base de higiene','Modelo de demonstração'
     FROM public.inspect_organisations
     WHERE workspace_id='c3100000-0000-4000-8000-000000000001' $q$,
  'Core owner cria modelo ao nível da organização'
);
SELECT is(
  (SELECT count(*)::integer FROM public.inspect_establishment_memberships),
  0,
  'A gestão do catálogo não exige membership Inspect por estabelecimento'
);
SELECT set_config('test.template_id',(
  SELECT id::text FROM public.inspect_audit_templates WHERE code='HIGIENE-BASE'
),true);
RESET ROLE;

-- Editor and viewer can read the catalogue but cannot manage it.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c3000000-0000-4000-8000-000000000003',true);
SELECT is((SELECT count(*)::integer FROM public.inspect_audit_templates),1,'Editor lê o catálogo da sua organização');
SELECT throws_ok(
  $q$ INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name)
     SELECT id,'EDITOR-BLOCK','Modelo indevido' FROM public.inspect_organisations
     WHERE workspace_id='c3100000-0000-4000-8000-000000000001' $q$,
  '42501',NULL,'Editor não cria modelos'
);
SELECT throws_ok(
  $q$ SELECT public.inspect_create_audit_template_version(current_setting('test.template_id')::uuid,NULL) $q$,
  '42501',NULL,'Editor não cria versões'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c3000000-0000-4000-8000-000000000004',true);
SELECT is((SELECT count(*)::integer FROM public.inspect_audit_templates),1,'Viewer lê o catálogo da sua organização');
SELECT throws_ok(
  $q$ INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name)
     SELECT id,'VIEWER-BLOCK','Modelo indevido' FROM public.inspect_organisations
     WHERE workspace_id='c3100000-0000-4000-8000-000000000001' $q$,
  '42501',NULL,'Viewer não cria modelos'
);
SELECT throws_ok(
  $q$ SELECT public.inspect_create_audit_template_version(current_setting('test.template_id')::uuid,NULL) $q$,
  '42501',NULL,'Viewer não cria versões'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c3000000-0000-4000-8000-000000000005',true);
SELECT is((SELECT count(*)::integer FROM public.inspect_audit_templates),0,'Utilizador externo ao workspace não lê o catálogo');
RESET ROLE;

-- Admin has the same template-management capability as owner.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c3000000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
  $q$ INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name)
     SELECT id,'ADMIN-TEMPLATE','Modelo criado pelo administrador'
     FROM public.inspect_organisations
     WHERE workspace_id='c3100000-0000-4000-8000-000000000001' $q$,
  'Core admin também cria modelos'
);
RESET ROLE;

-- Owner creates the first version and its content.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c3000000-0000-4000-8000-000000000001',true);
SELECT set_config('test.version_id',public.inspect_create_audit_template_version(
  current_setting('test.template_id')::uuid,NULL
)::text,true);
SELECT lives_ok(
  $q$ INSERT INTO public.inspect_audit_sections(inspect_organisation_id,template_version_id,code,title,sort_order)
     SELECT io.id,current_setting('test.version_id')::uuid,'HIGIENE','Higiene geral',1
     FROM public.inspect_organisations io
     WHERE io.workspace_id='c3100000-0000-4000-8000-000000000001' $q$,
  'Owner cria secção em draft'
);
SELECT set_config('test.section_id',(
  SELECT id::text FROM public.inspect_audit_sections
  WHERE template_version_id=current_setting('test.version_id')::uuid
),true);
SELECT lives_ok(
  $q$ INSERT INTO public.inspect_audit_criteria(
       inspect_organisation_id,template_version_id,section_id,code,title,response_type,
       reference_source,reference_locator,reference_version
     )
     SELECT io.id,current_setting('test.version_id')::uuid,
       current_setting('test.section_id')::uuid,'HIG-001','Existe procedimento de higiene documentado','binary',
       'Regulamento (CE) n.º 852/2004','Anexo II','versão consolidada consultada'
     FROM public.inspect_organisations io
     WHERE io.workspace_id='c3100000-0000-4000-8000-000000000001' $q$,
  'Owner cria critério em draft'
);
SELECT set_config('test.criteria_id',(
  SELECT id::text FROM public.inspect_audit_criteria
  WHERE template_version_id=current_setting('test.version_id')::uuid
),true);
SELECT lives_ok(
  $q$ SELECT public.inspect_submit_audit_template_version(current_setting('test.version_id')::uuid) $q$,
  'Owner submete versão completa para revisão'
);
SELECT is(
  (WITH changed AS (
     UPDATE public.inspect_audit_criteria SET title='Alteração indevida'
     WHERE id=current_setting('test.criteria_id')::uuid
     RETURNING id
   ) SELECT count(*)::integer FROM changed),
  0,
  'Critérios não podem ser alterados em in_review'
);
SELECT throws_ok(
  $q$ UPDATE public.inspect_audit_template_versions
     SET status='published' WHERE id=current_setting('test.version_id')::uuid $q$,
  '42501',NULL,'Cliente não pode alterar directamente o estado da versão'
);
SELECT lives_ok(
  $q$ SELECT public.inspect_return_audit_template_version(
       current_setting('test.version_id')::uuid,'Corrigir referência e texto'
     ) $q$,
  'Owner devolve versão com motivo obrigatório'
);
SELECT lives_ok(
  $q$ UPDATE public.inspect_audit_criteria
     SET title='Existe procedimento de higiene documentado e acessível'
     WHERE template_version_id=current_setting('test.version_id')::uuid $q$,
  'Draft devolvido volta a permitir edição'
);
SELECT lives_ok(
  $q$ SELECT public.inspect_submit_audit_template_version(current_setting('test.version_id')::uuid) $q$,
  'Owner volta a submeter versão corrigida'
);
SELECT lives_ok(
  $q$ SELECT public.inspect_publish_audit_template_version(current_setting('test.version_id')::uuid) $q$,
  'Owner publica versão em transacção'
);
SELECT ok(
  (SELECT status='published' AND length(content_hash)=64 AND published_by='c3000000-0000-4000-8000-000000000001'::uuid
   FROM public.inspect_audit_template_versions
   WHERE id=current_setting('test.version_id')::uuid),
  'Publicação grava estado, actor e hash SHA-256'
);
SELECT is(
  (WITH changed AS (
     UPDATE public.inspect_audit_criteria SET title='Alteração após publicação'
     WHERE id=current_setting('test.criteria_id')::uuid
     RETURNING id
   ) SELECT count(*)::integer FROM changed),
  0,
  'Critérios publicados são imutáveis'
);
SELECT lives_ok(
  $q$ SELECT public.inspect_retire_audit_template_version(current_setting('test.version_id')::uuid) $q$,
  'Owner retira versão publicada sem a apagar'
);
SELECT is(
  (SELECT count(*)::integer FROM public.inspect_audit_template_events
   WHERE template_version_id=current_setting('test.version_id')::uuid),
  6,
  'Histórico append-only regista criação, submissões, devolução, publicação e retirada'
);
RESET ROLE;

-- An inactive organisation blocks all further editorial writes.
SET LOCAL ROLE postgres;
UPDATE public.inspect_organisations
SET status='suspended'
WHERE workspace_id='c3100000-0000-4000-8000-000000000001';
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c3000000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
  $q$ INSERT INTO public.inspect_audit_templates(inspect_organisation_id,code,name)
     SELECT id,'SUSPENDED-BLOCK','Modelo bloqueado' FROM public.inspect_organisations
     WHERE workspace_id='c3100000-0000-4000-8000-000000000001' $q$,
  '42501',NULL,'Organização suspensa não permite criar modelos'
);
SELECT throws_ok(
  $q$ SELECT public.inspect_create_audit_template_version(current_setting('test.template_id')::uuid,'Nova versão') $q$,
  '42501',NULL,'Organização suspensa não permite criar versões'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
