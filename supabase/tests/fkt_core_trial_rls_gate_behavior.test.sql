-- Behavioural checks for the FKT Core trial RLS gate.
-- Exercises the access helper and direct Core Planner table access.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a9270000-0000-4000-8000-000000000011','authenticated','authenticated','core-trial-valid@example.test','{}'::jsonb,now(),now()),
 ('a9270000-0000-4000-8000-000000000012','authenticated','authenticated','core-trial-expired@example.test','{}'::jsonb,now(),now()),
 ('a9270000-0000-4000-8000-000000000013','authenticated','authenticated','core-trial-module@example.test','{}'::jsonb,now(),now()),
 ('a9270000-0000-4000-8000-000000000014','authenticated','authenticated','core-trial-legacy@example.test','{}'::jsonb,now(),now()),
 ('a9270000-0000-4000-8000-000000000015','authenticated','authenticated','core-trial-admin@example.test','{}'::jsonb,now(),now());

UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE 'core-trial-%@example.test');

UPDATE auth.users
SET email_confirmed_at = now()
WHERE id = 'a9270000-0000-4000-8000-000000000015';

INSERT INTO public.fkt_global_admins (user_id)
VALUES ('a9270000-0000-4000-8000-000000000015');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b9270000-0000-4000-8000-000000000011','a9270000-0000-4000-8000-000000000011','core','Core trial valid'),
 ('b9270000-0000-4000-8000-000000000012','a9270000-0000-4000-8000-000000000012','core','Core trial expired'),
 ('b9270000-0000-4000-8000-000000000013','a9270000-0000-4000-8000-000000000013','core','Core trial operational module'),
 ('b9270000-0000-4000-8000-000000000014','a9270000-0000-4000-8000-000000000014','core','Core legacy workspace');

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
 ('b9270000-0000-4000-8000-000000000011','individual',now() - interval '1 day',now() + interval '1 day'),
 ('b9270000-0000-4000-8000-000000000012','individual',now() - interval '2 days',now() - interval '1 day'),
 ('b9270000-0000-4000-8000-000000000013','individual',now() - interval '2 days',now() - interval '1 day');

INSERT INTO public.core_tasks (id,workspace_id,title,created_by)
VALUES
 ('c9270000-0000-4000-8000-000000000011','b9270000-0000-4000-8000-000000000011','Tarefa trial válido','a9270000-0000-4000-8000-000000000011'),
 ('c9270000-0000-4000-8000-000000000012','b9270000-0000-4000-8000-000000000012','Tarefa trial expirado','a9270000-0000-4000-8000-000000000012'),
 ('c9270000-0000-4000-8000-000000000013','b9270000-0000-4000-8000-000000000013','Tarefa módulo activo','a9270000-0000-4000-8000-000000000013'),
 ('c9270000-0000-4000-8000-000000000014','b9270000-0000-4000-8000-000000000014','Tarefa workspace legacy','a9270000-0000-4000-8000-000000000014');

SELECT plan(18);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000011',true);

SELECT ok(private.workspace_core_access_allowed('b9270000-0000-4000-8000-000000000011'),
  'Trial válido permite acesso ao Core');
SELECT ok(NOT private.workspace_core_access_allowed('b9270000-0000-4000-8000-000000000012'),
  'Trial expirado sem módulo operacional bloqueia o Core');
SELECT ok(private.workspace_core_access_allowed('b9270000-0000-4000-8000-000000000013'),
  'Módulo operacional activo mantém o acesso ao Core');
SELECT ok(private.workspace_core_access_allowed('b9270000-0000-4000-8000-000000000014'),
  'Workspace legacy sem perfil de registo mantém compatibilidade');

SELECT is(
  (SELECT count(*)::integer FROM public.core_tasks WHERE id='c9270000-0000-4000-8000-000000000011'),
  1,
  'RLS permite consultar tarefas durante o trial válido'
);
SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000012',true);
SELECT is(
  (SELECT count(*)::integer FROM public.core_tasks WHERE id='c9270000-0000-4000-8000-000000000012'),
  0,
  'RLS oculta tarefas após expiração do trial'
);
SELECT throws_ok(
  $q$INSERT INTO public.core_tasks (workspace_id,title)
    VALUES ('b9270000-0000-4000-8000-000000000012','Inserção após expiração')$q$,
  '42501',
  NULL,
  'RLS impede criar tarefas após expiração do trial'
);

SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000011',true);
SELECT is(
  (SELECT count(*)::integer FROM public.countdown_events
   WHERE workspace_id='b9270000-0000-4000-8000-000000000011'
     AND settings ->> 'systemEvent' = 'core_trial'),
  1,
  'RLS permite consultar o countdown do trial válido'
);
SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000012',true);
SELECT is(
  (SELECT count(*)::integer FROM public.countdown_events
   WHERE workspace_id='b9270000-0000-4000-8000-000000000012'
     AND settings ->> 'systemEvent' = 'core_trial'),
  0,
  'RLS oculta o countdown após expiração do trial'
);
SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000013',true);
SELECT is(
  (SELECT count(*)::integer FROM public.countdown_events
   WHERE workspace_id='b9270000-0000-4000-8000-000000000013'
     AND settings ->> 'systemEvent' = 'core_trial'),
  1,
  'RLS mantém visível o countdown quando existe módulo operacional activo'
);

SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000013',true);
SELECT is(
  (SELECT count(*)::integer FROM public.core_tasks WHERE id='c9270000-0000-4000-8000-000000000013'),
  1,
  'RLS mantém acesso Core quando existe módulo operacional activo'
);

SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000015',true);
SELECT ok(private.workspace_core_access_allowed('b9270000-0000-4000-8000-000000000012'),
  'Administrador Global mantém acesso apesar do trial expirado');

SELECT lives_ok(
  $q$SELECT public.fkt_global_admin_extend_core_trial(
    'b9270000-0000-4000-8000-000000000012',
    clock_timestamp() + interval '30 days',
    'Extensão administrativa de teste'
  )$q$,
  'Administrador Global consegue prorrogar o trial expirado'
);
SELECT ok(
  private.workspace_core_access_allowed('b9270000-0000-4000-8000-000000000012'),
  'A prorrogação restabelece o acesso ao Core'
);
SELECT is(
  (SELECT count(*)::integer
   FROM public.fkt_global_admin_core_trial_audit_list()
   WHERE workspace_id='b9270000-0000-4000-8000-000000000012'
     AND note='Extensão administrativa de teste'),
  1,
  'A prorrogação fica registada no histórico de auditoria'
);
SELECT is(
  (SELECT count(*)::integer FROM public.core_tasks
   WHERE id='c9270000-0000-4000-8000-000000000012'),
  1,
  'Administrador Global consulta tarefas Core através da RLS após a prorrogação'
);
SELECT is(
  (SELECT count(*)::integer
   FROM public.countdown_events
   WHERE workspace_id='b9270000-0000-4000-8000-000000000012'
     AND settings ->> 'systemEvent' = 'core_trial'
     AND target_date > clock_timestamp()),
  1,
  'A data do countdown é actualizada com a prorrogação'
);
SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000011',true);
SELECT throws_ok(
  $q$SELECT public.fkt_global_admin_extend_core_trial(
    'b9270000-0000-4000-8000-000000000012',
    clock_timestamp() + interval '60 days',
    'Tentativa não autorizada'
  )$q$,
  '42501',
  NULL,
  'Utilizador normal não pode prorrogar o trial'
);

SELECT * FROM finish();
ROLLBACK;
