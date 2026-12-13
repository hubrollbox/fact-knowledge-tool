-- FKT Inspect: structural and privilege contract for the first NC phase.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;

BEGIN;
SELECT plan(34);

SELECT has_table('public','inspect_nonconformities','Tabela central de não conformidades existe');
SELECT has_table('public','inspect_nonconformity_events','Histórico de não conformidades existe');

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_nonconformities'::regclass)
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_nonconformity_events'::regclass),
  'RLS activa nas duas tabelas'
);

SELECT ok(NOT has_table_privilege('anon','public.inspect_nonconformities','SELECT')
 AND NOT has_table_privilege('anon','public.inspect_nonconformities','INSERT')
 AND NOT has_table_privilege('anon','public.inspect_nonconformity_events','SELECT'),
 'anon não tem acesso');

SELECT ok(has_table_privilege('authenticated','public.inspect_nonconformities','SELECT')
 AND has_any_column_privilege('authenticated','public.inspect_nonconformities','INSERT')
 AND has_table_privilege('authenticated','public.inspect_nonconformity_events','SELECT'),
 'authenticated tem apenas as operações base previstas');

SELECT ok(NOT has_table_privilege('authenticated','public.inspect_nonconformities','UPDATE')
 AND NOT has_table_privilege('authenticated','public.inspect_nonconformities','DELETE')
 AND NOT has_table_privilege('authenticated','public.inspect_nonconformity_events','INSERT')
 AND NOT has_table_privilege('authenticated','public.inspect_nonconformity_events','UPDATE')
 AND NOT has_table_privilege('authenticated','public.inspect_nonconformity_events','DELETE'),
 'não há UPDATE/DELETE directo nem escrita directa no histórico');

SELECT ok(NOT has_column_privilege('authenticated','public.inspect_nonconformities','status','UPDATE')
 AND NOT has_column_privilege('authenticated','public.inspect_nonconformities','detected_by','INSERT')
 AND NOT has_column_privilege('authenticated','public.inspect_nonconformities','detected_at','INSERT')
 AND NOT has_column_privilege('authenticated','public.inspect_nonconformities','created_by','INSERT')
 AND NOT has_column_privilege('authenticated','public.inspect_nonconformities','created_at','INSERT'),
 'actor, timestamps e estado não são controlados pelo cliente');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformities'::regclass
 AND conname='inspect_nonconformities_establishment_org_fk' AND contype='f'),
 'FK composta organização/estabelecimento');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformities'::regclass
 AND conname='inspect_nonconformities_id_scope_unique' AND contype='u'),
 'chave candidata para relações tipadas futuras');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformities'::regclass
 AND conname='inspect_nonconformities_reference_unique' AND contype='u'),
 'referência única por estabelecimento');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformities'::regclass
 AND conname='inspect_nonconformities_closure_check' AND contype='c'),
 'fecho/cancelamento exige instante e justificação');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformities'::regclass
 AND conname LIKE '%status%' AND contype='c'),
 'estado limitado por CHECK');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_events'::regclass
 AND conname='inspect_nonconformity_events_source_fk' AND contype='f'),
 'evento ligado à NC no mesmo âmbito');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_events'::regclass
 AND conname LIKE '%event_type%' AND contype='c'),
 'tipo de evento limitado por CHECK');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_events'::regclass
 AND conname LIKE '%to_status%' AND contype='c'),
 'estado de destino limitado por CHECK');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_events'::regclass
 AND conname LIKE '%payload%' AND contype='c'),
 'payload de evento é objecto JSON');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public'
 AND indexname='inspect_nonconformities_scope_status_idx'),
 'índice por organização/estabelecimento/estado');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public'
 AND indexname='inspect_nonconformities_due_idx'),
 'índice parcial de prazos');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public'
 AND indexname='inspect_nonconformity_events_history_idx'),
 'índice cronológico do histórico');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformities'::regclass
 AND tgname='inspect_nonconformities_00_guard' AND NOT tgisinternal),
 'trigger força criação no estado open e actor de sessão');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformities'::regclass
 AND tgname='inspect_nonconformities_actor_fields' AND NOT tgisinternal),
 'trigger preenche autoria e timestamps do servidor');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformities'::regclass
 AND tgname='inspect_nonconformities_created_event' AND NOT tgisinternal),
 'criação gera evento automaticamente');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformity_events'::regclass
 AND tgname='inspect_nonconformity_events_immutable' AND NOT tgisinternal),
 'histórico protegido contra UPDATE/DELETE');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='private.inspect_record_nonconformity_created()'::regprocedure),
 'trigger de histórico executa com privilégios controlados');

SELECT ok((SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc
 WHERE oid='private.inspect_record_nonconformity_created()'::regprocedure),
 'trigger privilegiado usa search_path vazio');

SELECT ok(NOT has_function_privilege('anon','private.inspect_record_nonconformity_created()','EXECUTE')
 AND NOT has_function_privilege('authenticated','private.inspect_record_nonconformity_created()','EXECUTE'),
 'função de trigger não é invocável pelo cliente');

SELECT ok(NOT has_function_privilege('anon','private.inspect_guard_nonconformity_insert()','EXECUTE')
 AND NOT has_function_privilege('authenticated','private.inspect_guard_nonconformity_insert()','EXECUTE')
 AND NOT has_function_privilege('authenticated','private.inspect_guard_nonconformity_event()','EXECUTE'),
 'funções de guarda não são invocáveis pelo cliente');

SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public'
 AND tablename='inspect_nonconformities' AND policyname='inspect_nonconformities_select_management'
 AND cmd='SELECT'),
 'SELECT limitado a manager/responsável HACCP');

SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public'
 AND tablename='inspect_nonconformities' AND policyname='inspect_nonconformities_insert_management'
 AND cmd='INSERT'),
 'INSERT limitado a manager/responsável HACCP');

SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public'
 AND tablename='inspect_nonconformity_events' AND policyname='inspect_nonconformity_events_select_management'
 AND cmd='SELECT'),
 'leitura do histórico limitada a manager/responsável HACCP');

-- Behavioural boundary: only establishment management roles can create/read NCs.
INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a1651000-0000-4000-8000-000000000001','authenticated','authenticated','inspect-nc-owner@example.test','{}'::jsonb,now(),now()),
 ('a1651000-0000-4000-8000-000000000002','authenticated','authenticated','inspect-nc-manager@example.test','{}'::jsonb,now(),now()),
 ('a1651000-0000-4000-8000-000000000003','authenticated','authenticated','inspect-nc-staff@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b1651000-0000-4000-8000-000000000001','a1651000-0000-4000-8000-000000000001','inspect','Inspect NC role boundary');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b1651000-0000-4000-8000-000000000001','inspect',true);

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b1651000-0000-4000-8000-000000000001','a1651000-0000-4000-8000-000000000002','editor'),
 ('b1651000-0000-4000-8000-000000000001','a1651000-0000-4000-8000-000000000003','editor');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1651000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_organisations (id,workspace_id,organisation_type,display_name)
VALUES ('c1651000-0000-4000-8000-000000000001','b1651000-0000-4000-8000-000000000001','operator','Organização NC role boundary');
INSERT INTO public.inspect_establishments (id,inspect_organisation_id,display_name)
VALUES ('d1651000-0000-4000-8000-000000000001','c1651000-0000-4000-8000-000000000001','Estabelecimento NC role boundary');
INSERT INTO public.inspect_establishment_memberships (inspect_organisation_id,establishment_id,user_id,role)
VALUES ('c1651000-0000-4000-8000-000000000001','d1651000-0000-4000-8000-000000000001','a1651000-0000-4000-8000-000000000002','manager');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1651000-0000-4000-8000-000000000002',true);
INSERT INTO public.inspect_establishment_memberships (inspect_organisation_id,establishment_id,user_id,role)
VALUES ('c1651000-0000-4000-8000-000000000001','d1651000-0000-4000-8000-000000000001','a1651000-0000-4000-8000-000000000003','staff');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1651000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_nonconformities
   (inspect_organisation_id,establishment_id,reference_code,title,description,severity_code)
   VALUES ('c1651000-0000-4000-8000-000000000001','d1651000-0000-4000-8000-000000000001',
           'NC-STAFF-DENIED','Não conformidade por staff','Tentativa não autorizada','minor') $q$,
 '42501', NULL, 'Staff não pode criar não conformidades');
SELECT is(
 (SELECT count(*)::bigint FROM public.inspect_nonconformities
  WHERE inspect_organisation_id='c1651000-0000-4000-8000-000000000001'),
 0::bigint, 'Staff não consegue consultar NC do estabelecimento');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1651000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_nonconformities
   (inspect_organisation_id,establishment_id,reference_code,title,description,severity_code)
   VALUES ('c1651000-0000-4000-8000-000000000001','d1651000-0000-4000-8000-000000000001',
           'NC-MANAGER-ALLOWED','Não conformidade por manager','Criação autorizada','minor') $q$,
 'Manager pode criar não conformidade no estabelecimento');
SELECT is(
 (SELECT count(*)::bigint FROM public.inspect_nonconformities
  WHERE inspect_organisation_id='c1651000-0000-4000-8000-000000000001'),
 1::bigint, 'Manager consegue consultar a não conformidade criada');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
