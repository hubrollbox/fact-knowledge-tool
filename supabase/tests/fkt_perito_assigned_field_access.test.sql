-- FKT Perito: non-member Field users can read only inspections assigned to them.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(25);

SELECT ok(
  to_regprocedure('private.perito_user_can_read_inspection(uuid,uuid)') IS NOT NULL
  AND to_regprocedure('private.perito_user_can_read_case(uuid,uuid)') IS NOT NULL
  AND to_regprocedure('private.perito_user_can_read_observation(uuid,uuid)') IS NOT NULL
  AND to_regprocedure('private.perito_user_can_read_property(uuid,uuid)') IS NOT NULL
  AND to_regprocedure('private.perito_user_can_read_amendment(uuid,uuid)') IS NOT NULL,
  'Assigned-read authorization helpers exist'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_user_can_read_inspection(uuid,uuid)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_user_can_read_observation(uuid,uuid)'::regprocedure),
  'Assigned-read helpers use SECURITY DEFINER'
);

SELECT ok(
  has_function_privilege('authenticated','private.perito_user_can_read_inspection(uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','private.perito_user_can_read_inspection(uuid,uuid)','EXECUTE'),
  'Only authenticated users can execute assigned-read helpers'
);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a6900000-0000-4000-8000-000000000001','authenticated','authenticated','perito-field-owner@example.test','{}'::jsonb,now(),now()),
 ('a6900000-0000-4000-8000-000000000002','authenticated','authenticated','perito-field-user@example.test','{}'::jsonb,now(),now()),
 ('a6900000-0000-4000-8000-000000000003','authenticated','authenticated','perito-field-other@example.test','{}'::jsonb,now(),now()),
 ('a6900000-0000-4000-8000-000000000004','authenticated','authenticated','perito-field-admin@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b6900000-0000-4000-8000-000000000001','a6900000-0000-4000-8000-000000000001','inspect','Perito field access workspace');

UPDATE auth.users SET email_confirmed_at = now()
WHERE id = 'a6900000-0000-4000-8000-000000000004';

INSERT INTO public.fkt_global_admins (user_id,created_by,note)
VALUES ('a6900000-0000-4000-8000-000000000004','a6900000-0000-4000-8000-000000000004','fixture perito field access tests');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6900000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a6900000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT lives_ok(
 $test$SELECT public.fkt_global_admin_activate_perito(
  'b6900000-0000-4000-8000-000000000001','activação de teste Campo Perito'
 )$test$,
 'Global Admin activates Perito for the test workspace'
);

RESET ROLE;
INSERT INTO public.perito_cases (id,workspace_id,reference,title,created_by)
VALUES
 ('c6900000-0000-4000-8000-000000000001','b6900000-0000-4000-8000-000000000001','FIELD-001','Processo atribuído','a6900000-0000-4000-8000-000000000001'),
 ('c6900000-0000-4000-8000-000000000002','b6900000-0000-4000-8000-000000000001','FIELD-002','Processo não atribuído','a6900000-0000-4000-8000-000000000001');

INSERT INTO public.perito_properties (id,workspace_id,address,created_by)
VALUES
 ('d6900000-0000-4000-8000-000000000001','b6900000-0000-4000-8000-000000000001','Morada atribuída','a6900000-0000-4000-8000-000000000001'),
 ('d6900000-0000-4000-8000-000000000002','b6900000-0000-4000-8000-000000000001','Morada não atribuída','a6900000-0000-4000-8000-000000000001');

INSERT INTO public.perito_case_properties (workspace_id,case_id,property_id)
VALUES
 ('b6900000-0000-4000-8000-000000000001','c6900000-0000-4000-8000-000000000001','d6900000-0000-4000-8000-000000000001'),
 ('b6900000-0000-4000-8000-000000000001','c6900000-0000-4000-8000-000000000002','d6900000-0000-4000-8000-000000000002');

INSERT INTO public.perito_inspections (id,workspace_id,case_id,lead_technician_id,status,created_by)
VALUES
 ('e6900000-0000-4000-8000-000000000001','b6900000-0000-4000-8000-000000000001','c6900000-0000-4000-8000-000000000001',NULL,'in_progress','a6900000-0000-4000-8000-000000000001'),
 ('e6900000-0000-4000-8000-000000000002','b6900000-0000-4000-8000-000000000001','c6900000-0000-4000-8000-000000000002',NULL,'planned','a6900000-0000-4000-8000-000000000001');

INSERT INTO public.perito_observations (id,workspace_id,inspection_id,title,description,created_by)
VALUES
 ('f6900000-0000-4000-8000-000000000001','b6900000-0000-4000-8000-000000000001','e6900000-0000-4000-8000-000000000001','Observação A','Descrição A','a6900000-0000-4000-8000-000000000001'),
 ('f6900000-0000-4000-8000-000000000002','b6900000-0000-4000-8000-000000000001','e6900000-0000-4000-8000-000000000002','Observação B','Descrição B','a6900000-0000-4000-8000-000000000001');

INSERT INTO public.perito_evidence (workspace_id,observation_id,storage_bucket,storage_path,media_type,uploaded_by)
VALUES
 ('b6900000-0000-4000-8000-000000000001','f6900000-0000-4000-8000-000000000001','fkt-perito-evidence','b6900000-0000-4000-8000-000000000001/f6900000-0000-4000-8000-000000000001/evidence-a.jpg','image/jpeg','a6900000-0000-4000-8000-000000000001'),
 ('b6900000-0000-4000-8000-000000000001','f6900000-0000-4000-8000-000000000002','fkt-perito-evidence','b6900000-0000-4000-8000-000000000001/f6900000-0000-4000-8000-000000000002/evidence-b.jpg','image/jpeg','a6900000-0000-4000-8000-000000000001');

INSERT INTO public.perito_measurements (workspace_id,observation_id,metric,measured_value,unit,recorded_by)
VALUES
 ('b6900000-0000-4000-8000-000000000001','f6900000-0000-4000-8000-000000000001','Fissura',1.2,'mm','a6900000-0000-4000-8000-000000000001'),
 ('b6900000-0000-4000-8000-000000000001','f6900000-0000-4000-8000-000000000002','Fissura',2.4,'mm','a6900000-0000-4000-8000-000000000001');

INSERT INTO public.perito_analysis_entries (workspace_id,observation_id,entry_type,content,author_id)
VALUES
 ('b6900000-0000-4000-8000-000000000001','f6900000-0000-4000-8000-000000000001','analysis','Análise A','a6900000-0000-4000-8000-000000000001'),
 ('b6900000-0000-4000-8000-000000000001','f6900000-0000-4000-8000-000000000002','analysis','Análise B','a6900000-0000-4000-8000-000000000001');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6900000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6900000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
 $test$SELECT public.perito_assign_inspection(
  'b6900000-0000-4000-8000-000000000001',
  'e6900000-0000-4000-8000-000000000001',
  'a6900000-0000-4000-8000-000000000002'
 )$test$,
 'Workspace owner can assign an inspection to a non-member account'
);

SELECT set_config('request.jwt.claim.sub','a6900000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a6900000-0000-4000-8000-000000000002","role":"authenticated"}',true);

SELECT is((SELECT count(*)::integer FROM public.perito_inspections),1,
 'Field user sees only the assigned inspection');
SELECT is((SELECT count(*)::integer FROM public.perito_cases),1,
 'Field user sees only the case with an assigned inspection');
SELECT is((SELECT count(*)::integer FROM public.perito_properties),1,
 'Field user sees only properties linked to an assigned case');
SELECT is((SELECT count(*)::integer FROM public.perito_case_properties),1,
 'Field user sees only property links for an assigned case');
SELECT is((SELECT count(*)::integer FROM public.perito_observations),1,
 'Field user sees only observations from the assigned inspection');
SELECT is((SELECT count(*)::integer FROM public.perito_evidence),1,
 'Field user sees only evidence metadata from the assigned inspection');
SELECT is((SELECT count(*)::integer FROM public.perito_measurements),1,
 'Field user sees only measurements from the assigned inspection');
SELECT is((SELECT count(*)::integer FROM public.perito_analysis_entries),1,
 'Field user sees only analysis entries from the assigned inspection');

SELECT ok(
  NOT has_table_privilege('authenticated','public.perito_inspections','INSERT')
  AND NOT has_table_privilege('authenticated','public.perito_observations','INSERT')
  AND NOT has_table_privilege('authenticated','public.perito_measurements','INSERT'),
  'Assignment grants no direct write privileges'
);

SELECT ok(
  to_regprocedure('public.perito_field_create_observation(uuid,uuid,text,text,text,text,timestamptz)') IS NOT NULL
  AND to_regprocedure('public.perito_field_create_measurement(uuid,uuid,text,numeric,text,text,text,timestamptz)') IS NOT NULL
  AND to_regprocedure('public.perito_field_register_evidence(uuid,uuid,text,text,text,timestamptz,text)') IS NOT NULL,
  'Assigned Field capture RPCs exist'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='FKT Perito evidence upload' AND cmd='INSERT'
      AND lower(btrim(with_check))='false'
  ),
  'Direct evidence upload is blocked; uploads must use the quarantine pipeline'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='FKT Perito evidence cleanup' AND cmd='DELETE'
      AND qual ILIKE '%perito_user_can_read_observation%'
      AND qual ILIKE '%perito_evidence%'
      AND qual ILIKE '%storage_path%'
      AND qual ILIKE '%NOT (EXISTS%'
  ),
  'Assigned Field users can clean up only unregistered evidence uploads'
);

SELECT lives_ok(
 $test$SELECT public.perito_field_create_observation(
  'b6900000-0000-4000-8000-000000000001',
  'e6900000-0000-4000-8000-000000000001',
  'Registo Campo', 'Observação criada pelo técnico atribuído.', 'fissure', 'moderate', now()
 )$test$,
 'Assigned technician can create an observation'
);

SELECT lives_ok(
 $test$SELECT public.perito_field_create_measurement(
  'b6900000-0000-4000-8000-000000000001',
  'f6900000-0000-4000-8000-000000000001',
  'Largura', 1.8, 'mm', 'Medição directa', 'Fissurómetro', now()
 )$test$,
 'Assigned technician can create a measurement on an assigned observation'
);

RESET ROLE;
UPDATE public.perito_inspections SET status = 'completed'
WHERE id = 'e6900000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6900000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a6900000-0000-4000-8000-000000000002","role":"authenticated"}',true);

SELECT throws_ok(
 $test$SELECT public.perito_field_create_observation(
  'b6900000-0000-4000-8000-000000000001',
  'e6900000-0000-4000-8000-000000000001',
  'Após conclusão', 'Não deve ser permitido acrescentar observações.'
 )$test$,
 '55000', NULL,
 'Assigned technician cannot add observations after inspection completion'
);

SELECT throws_ok(
 $test$SELECT public.perito_field_create_measurement(
  'b6900000-0000-4000-8000-000000000001',
  'f6900000-0000-4000-8000-000000000001',
  'Largura', 2.1, 'mm'
 )$test$,
 '55000', NULL,
 'Assigned technician cannot add measurements after inspection completion'
);

SELECT is(
 public.fkt_vault_can_upload_perito_evidence(
  'b6900000-0000-4000-8000-000000000001',
  'f6900000-0000-4000-8000-000000000001'
 ),
 false,
 'Evidence upload preflight rejects completed inspections'
);

SELECT throws_ok(
 $test$SELECT public.perito_field_create_observation(
  'b6900000-0000-4000-8000-000000000001',
  'e6900000-0000-4000-8000-000000000002',
  'Acesso indevido', 'Tentativa de registo numa vistoria não atribuída.'
 )$test$,
 '42501', NULL,
 'Assigned technician cannot create observations on an unassigned inspection'
);

SELECT set_config('request.jwt.claim.sub','a6900000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6900000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
 $test$SELECT public.perito_unassign_inspection(
  'b6900000-0000-4000-8000-000000000001',
  'e6900000-0000-4000-8000-000000000001'
 )$test$,
 'Workspace owner can revoke the inspection assignment'
);

SELECT set_config('request.jwt.claim.sub','a6900000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a6900000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.perito_inspections),0,
 'Unassignment immediately removes Field read access');

SELECT * FROM finish();
ROLLBACK;
