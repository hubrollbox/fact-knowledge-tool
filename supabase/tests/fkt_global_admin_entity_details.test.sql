CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at) VALUES
 ('a4900000-0000-4000-8000-000000000021','authenticated','authenticated','entity-admin@example.test','{}'::jsonb,now(),now()),
 ('a4900000-0000-4000-8000-000000000022','authenticated','authenticated','entity-owner@example.test','{}'::jsonb,now(),now()),
 ('a4900000-0000-4000-8000-000000000023','authenticated','authenticated','entity-editor@example.test','{}'::jsonb,now(),now()),
 ('a4900000-0000-4000-8000-000000000024','authenticated','authenticated','entity-outsider@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

UPDATE auth.users SET email_confirmed_at = now() WHERE id = 'a4900000-0000-4000-8000-000000000021';

INSERT INTO public.fkt_global_admins (user_id,created_by,note)
VALUES ('a4900000-0000-4000-8000-000000000021','a4900000-0000-4000-8000-000000000021','pgTAP entity detail test');

INSERT INTO public.workspaces (id,name,modulo,user_id)
VALUES ('a4900000-0000-4000-8000-000000000031','Workspace detalhe teste','obras','a4900000-0000-4000-8000-000000000022');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES ('a4900000-0000-4000-8000-000000000031','a4900000-0000-4000-8000-000000000023','editor');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('a4900000-0000-4000-8000-000000000031','inspect',true,'a4900000-0000-4000-8000-000000000021');

INSERT INTO public.workspace_registration_profiles (
  workspace_id,profile_type,trial_started_at,trial_expires_at
) VALUES (
  'a4900000-0000-4000-8000-000000000031','individual',now() - interval '1 day',now() + interval '30 days'
);

SELECT plan(10);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_proc WHERE oid='private.fkt_global_admin_entity_detail(uuid,uuid)'::regprocedure),
  'A função privada de detalhe existe'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='private.fkt_global_admin_entity_detail(uuid,uuid)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.fkt_global_admin_entity_detail(uuid,uuid)'::regprocedure),
  'A função privilegiada é privada e a RPC pública é invoker'
);

SELECT ok(
  has_function_privilege('authenticated','public.fkt_global_admin_entity_detail(uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_global_admin_entity_detail(uuid,uuid)','EXECUTE'),
  'A RPC está limitada a sessões autenticadas'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a4900000-0000-4000-8000-000000000024',true);
SELECT set_config('request.jwt.claims','{"sub":"a4900000-0000-4000-8000-000000000024","role":"authenticated"}',true);
SELECT throws_ok(
  $$select public.fkt_global_admin_entity_detail('a4900000-0000-4000-8000-000000000022',null)$$,
  '42501','Acesso reservado ao Administrador Global',
  'Utilizador comum não consulta detalhes globais'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a4900000-0000-4000-8000-000000000021',true);
SELECT set_config('request.jwt.claims','{"sub":"a4900000-0000-4000-8000-000000000021","role":"authenticated"}',true);

SELECT is(
  public.fkt_global_admin_entity_detail('a4900000-0000-4000-8000-000000000022',null)->'workspaces'->0->>'role',
  'Owner',
  'O detalhe de utilizador identifica a titularidade do workspace'
);

SELECT is(
  public.fkt_global_admin_entity_detail(null,'a4900000-0000-4000-8000-000000000031')->'members'->1->>'role',
  'editor',
  'O detalhe de workspace apresenta o papel do membro'
);

SELECT is(
  public.fkt_global_admin_entity_detail(null,'a4900000-0000-4000-8000-000000000031')->'active_modules'->0->>'module_slug',
  'inspect',
  'O detalhe de workspace apresenta os módulos activos reais'
);

SELECT is(
  public.fkt_global_admin_entity_detail(null,'a4900000-0000-4000-8000-000000000031')->'core_trial'->>'status',
  'module_active',
  'O detalhe de workspace identifica que um módulo activo mantém o Core desbloqueado'
);

SELECT throws_ok(
  $$select public.fkt_global_admin_entity_detail('a4900000-0000-4000-8000-000000000022','a4900000-0000-4000-8000-000000000031')$$,
  '22023','Indique exactamente um utilizador ou workspace',
  'A RPC rejeita pedidos ambíguos'
);

SELECT throws_ok(
  $$select public.fkt_global_admin_entity_detail('a4900000-0000-4000-8000-000000000099',null)$$,
  'P0002','Utilizador não encontrado',
  'A RPC não revela detalhes de identificadores inexistentes'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
