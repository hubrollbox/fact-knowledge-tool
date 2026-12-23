-- Behavioural checks for the FKT Core inactivity eligibility gate.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a9270000-0000-4000-8000-000000000011','authenticated','authenticated','core-activity-recent@example.test','{}'::jsonb,now(),now()),
 ('a9270000-0000-4000-8000-000000000012','authenticated','authenticated','core-activity-inactive@example.test','{}'::jsonb,now(),now()),
 ('a9270000-0000-4000-8000-000000000013','authenticated','authenticated','core-activity-module@example.test','{}'::jsonb,now(),now()),
 ('a9270000-0000-4000-8000-000000000015','authenticated','authenticated','core-activity-admin@example.test','{}'::jsonb,now(),now());

UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE 'core-activity-%@example.test');

UPDATE auth.users
SET email_confirmed_at = now()
WHERE id = 'a9270000-0000-4000-8000-000000000015';

INSERT INTO public.fkt_global_admins (user_id)
VALUES ('a9270000-0000-4000-8000-000000000015');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b9270000-0000-4000-8000-000000000011','a9270000-0000-4000-8000-000000000011','core','Core activity recent'),
 ('b9270000-0000-4000-8000-000000000012','a9270000-0000-4000-8000-000000000012','core','Core activity inactive'),
 ('b9270000-0000-4000-8000-000000000013','a9270000-0000-4000-8000-000000000013','core','Core activity active module');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b9270000-0000-4000-8000-000000000011','core',true,'a9270000-0000-4000-8000-000000000011'),
 ('b9270000-0000-4000-8000-000000000012','core',true,'a9270000-0000-4000-8000-000000000012'),
 ('b9270000-0000-4000-8000-000000000013','core',true,'a9270000-0000-4000-8000-000000000013'),
 ('b9270000-0000-4000-8000-000000000013','inspect',true,'a9270000-0000-4000-8000-000000000013');

INSERT INTO public.workspace_registration_profiles (
  workspace_id,profile_type,trial_started_at,trial_expires_at
)
VALUES
 ('b9270000-0000-4000-8000-000000000011','individual',now() - interval '13 months',now() - interval '1 month'),
 ('b9270000-0000-4000-8000-000000000012','individual',now() - interval '13 months',now() - interval '1 month'),
 ('b9270000-0000-4000-8000-000000000013','individual',now() - interval '13 months',now() - interval '1 month');

-- Explicitly establish the three eligibility states, independently of legacy trial columns.
UPDATE private.workspace_core_activity_state
SET last_functional_activity_at = now() - interval '1 month',
    access_baseline_at = now() - interval '13 months'
WHERE workspace_id = 'b9270000-0000-4000-8000-000000000011';

UPDATE private.workspace_core_activity_state
SET last_functional_activity_at = NULL,
    last_admin_reactivation_at = NULL,
    access_baseline_at = now() - interval '13 months'
WHERE workspace_id IN (
  'b9270000-0000-4000-8000-000000000012',
  'b9270000-0000-4000-8000-000000000013'
);

-- Seed test rows as the migration owner; the test below exercises authenticated RLS reads/writes.
INSERT INTO public.core_tasks (id,workspace_id,title,created_by)
VALUES
 ('c9270000-0000-4000-8000-000000000011','b9270000-0000-4000-8000-000000000011','Tarefa actividade recente','a9270000-0000-4000-8000-000000000011'),
 ('c9270000-0000-4000-8000-000000000012','b9270000-0000-4000-8000-000000000012','Tarefa inactiva','a9270000-0000-4000-8000-000000000012'),
 ('c9270000-0000-4000-8000-000000000013','b9270000-0000-4000-8000-000000000013','Tarefa módulo activo','a9270000-0000-4000-8000-000000000013');

SELECT plan(14);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000011',true);
SELECT ok(private.workspace_core_access_allowed('b9270000-0000-4000-8000-000000000011'),
  'Actividade funcional nos últimos 12 meses mantém o Core acessível');
SELECT ok(NOT private.workspace_core_access_allowed('b9270000-0000-4000-8000-000000000012'),
  'Mais de 12 meses sem actividade e sem módulos activos bloqueia o Core');
SELECT ok(private.workspace_core_access_allowed('b9270000-0000-4000-8000-000000000013'),
  'Um módulo operacional activo mantém o Core acessível sem limite temporal');

SELECT is(
  (SELECT count(*)::integer FROM public.core_tasks WHERE id='c9270000-0000-4000-8000-000000000011'),
  1,
  'RLS permite consultar tarefas com actividade elegível'
);

SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000012',true);
SELECT is(
  (SELECT count(*)::integer FROM public.core_tasks WHERE id='c9270000-0000-4000-8000-000000000012'),
  0,
  'RLS oculta tarefas de workspace bloqueado por inactividade'
);
SELECT throws_ok(
  $q$INSERT INTO public.core_tasks (workspace_id,title)
    VALUES ('b9270000-0000-4000-8000-000000000012','Inserção após inactividade')$q$,
  '42501',
  NULL,
  'RLS impede criar tarefas num workspace bloqueado'
);

SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000013',true);
SELECT is(
  (SELECT count(*)::integer FROM public.core_tasks WHERE id='c9270000-0000-4000-8000-000000000013'),
  1,
  'RLS mantém acesso Core quando existe módulo operacional activo'
);

SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000015',true);
SELECT ok(private.workspace_core_access_allowed('b9270000-0000-4000-8000-000000000012'),
  'Administrador Global mantém acesso a workspace inactivo');
SELECT lives_ok(
  $q$SELECT public.fkt_global_admin_reactivate_core_access(
    'b9270000-0000-4000-8000-000000000012',
    'Reactivação administrativa de teste'
  )$q$,
  'Administrador Global consegue reactivar workspace bloqueado com motivo');

SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000012',true);
SELECT ok(private.workspace_core_access_allowed('b9270000-0000-4000-8000-000000000012'),
  'A reactivação administrativa restabelece o acesso ao Core');
SELECT ok(
  (SELECT last_functional_activity_at IS NULL AND last_admin_reactivation_at IS NOT NULL
   FROM private.workspace_core_activity_state
   WHERE workspace_id='b9270000-0000-4000-8000-000000000012'),
  'A reactivação não altera a data da última actividade funcional');
RESET ROLE;

SELECT is(
  (SELECT count(*)::integer
   FROM private.workspace_core_activity_reactivation_audit
   WHERE workspace_id='b9270000-0000-4000-8000-000000000012'
     AND reason='Reactivação administrativa de teste'),
  1,
  'A reactivação fica registada com actor, motivo e data');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000011',true);
SELECT throws_ok(
  $q$SELECT public.fkt_global_admin_reactivate_core_access(
    'b9270000-0000-4000-8000-000000000012',
    'Tentativa não autorizada'
  )$q$,
  '42501',
  NULL,
  'Utilizador normal não pode reactivar o Core');

SELECT * FROM finish();
ROLLBACK;
