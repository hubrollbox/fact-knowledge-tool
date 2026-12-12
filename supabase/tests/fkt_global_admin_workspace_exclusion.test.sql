-- The platform Global Admin must never acquire a Core workspace role.
-- Legacy membership and workspace preference records are preserved as data.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id, aud, role, email, created_at, updated_at)
VALUES
  ('f5761000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'global-admin-legacy@example.test', now(), now()),
  ('f5761000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'workspace-owner@example.test', now(), now()),
  ('f5761000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'legacy-admin-member@example.test', now(), now()),
  ('f5761000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'workspace-editor@example.test', now(), now()),
  ('f5761000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'workspace-viewer@example.test', now(), now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

UPDATE auth.users SET email_confirmed_at = now() WHERE id = 'f5761000-0000-4000-8000-000000000001';

INSERT INTO public.fkt_global_admins (user_id, note)
VALUES ('f5761000-0000-4000-8000-000000000001', 'Fixture de exclusão de papel Core');

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES (
  'f5761000-0000-4000-8000-000000000010',
  'f5761000-0000-4000-8000-000000000002',
  'obras',
  'Global Admin exclusion test'
);

-- Simulate a legacy row that predates the role constraint and trigger.
ALTER TABLE public.workspace_members DROP CONSTRAINT workspace_members_role_check;
ALTER TABLE public.workspace_members DISABLE TRIGGER enforce_workspace_member_role_model;

INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES (
  'f5761000-0000-4000-8000-000000000010',
  'f5761000-0000-4000-8000-000000000001',
  'admin'
),
(
  'f5761000-0000-4000-8000-000000000010',
  'f5761000-0000-4000-8000-000000000003',
  'admin'
);

ALTER TABLE public.workspace_members
  ADD CONSTRAINT workspace_members_role_check
  CHECK (role IN ('owner', 'editor', 'viewer')) NOT VALID;
ALTER TABLE public.workspace_members ENABLE TRIGGER enforce_workspace_member_role_model;

INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES
  ('f5761000-0000-4000-8000-000000000010', 'f5761000-0000-4000-8000-000000000004', 'editor'),
  ('f5761000-0000-4000-8000-000000000010', 'f5761000-0000-4000-8000-000000000005', 'viewer');

INSERT INTO public.workspace_modules (
  workspace_id, module_slug, is_active, activated_by
)
VALUES (
  'f5761000-0000-4000-8000-000000000010',
  'obras',
  true,
  'f5761000-0000-4000-8000-000000000002'
);

INSERT INTO public.user_workspace_preferences (
  workspace_id, user_id, active_module_slug
)
VALUES (
  'f5761000-0000-4000-8000-000000000010',
  'f5761000-0000-4000-8000-000000000001',
  'obras'
);

-- The cleanup migration issues these DELETEs; the preservation triggers must
-- suppress them for the platform administrator while leaving other deletes alone.
DELETE FROM public.workspace_members
WHERE workspace_id = 'f5761000-0000-4000-8000-000000000010'
  AND user_id = 'f5761000-0000-4000-8000-000000000001';
DELETE FROM public.user_workspace_preferences
WHERE workspace_id = 'f5761000-0000-4000-8000-000000000010'
  AND user_id = 'f5761000-0000-4000-8000-000000000001';

SELECT plan(34);

SELECT is(
  (SELECT role FROM public.workspace_members
   WHERE workspace_id = 'f5761000-0000-4000-8000-000000000010'
     AND user_id = 'f5761000-0000-4000-8000-000000000001'),
  'admin',
  'A membership legada do Administrador Global é preservada sem conversão'
);

SELECT throws_ok(
  $q$INSERT INTO public.workspaces (id, user_id, modulo, name)
     VALUES ('f5761000-0000-4000-8000-000000000011',
             'f5761000-0000-4000-8000-000000000001',
             'obras', 'Global Admin must not own a client workspace')$q$,
  '42501',
  'O Administrador Global não pode ser titular de um workspace de cliente',
  'A BD impede que o Administrador Global passe a titular de um workspace'
);

SELECT is(
  (SELECT active_module_slug FROM public.user_workspace_preferences
   WHERE workspace_id = 'f5761000-0000-4000-8000-000000000010'
     AND user_id = 'f5761000-0000-4000-8000-000000000001'),
  'obras',
  'A preferência de workspace do Administrador Global é preservada'
);

SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claim.sub',
  'f5761000-0000-4000-8000-000000000001',
  true
);

SELECT is(
  private.workspace_role_for_current_user('f5761000-0000-4000-8000-000000000010'::uuid),
  NULL,
  'O Administrador Global não recebe papel Core, mesmo com membership admin legada'
);

SELECT ok(
  private.workspace_can_read('f5761000-0000-4000-8000-000000000010'::uuid),
  'O Administrador Global recebe leitura operacional sem membership Core'
);

SELECT ok(
  private.workspace_can_write('f5761000-0000-4000-8000-000000000010'::uuid),
  'O Administrador Global recebe escrita operacional sem membership Core'
);

SELECT is(
  private.workspace_owner_id('f5761000-0000-4000-8000-000000000010'::uuid),
  'f5761000-0000-4000-8000-000000000002'::uuid,
  'O Administrador Global pode consultar o titular real sem se tornar titular'
);

SELECT ok(
  NOT private.is_workspace_member('f5761000-0000-4000-8000-000000000010'::uuid),
  'O Administrador Global não é reconhecido como membro operacional'
);

SELECT ok(
  private.workspace_has_owner_access('f5761000-0000-4000-8000-000000000010'::uuid),
  'O helper central reconhece a autorização operacional equivalente ao Owner'
);

SELECT ok(
  NOT private.workspace_has_owner_access('f5761000-0000-4000-8000-000000000019'::uuid),
  'A autorização global só é concedida para workspaces existentes'
);

SELECT ok(
  NOT private.workspace_is_owner('f5761000-0000-4000-8000-000000000010'::uuid),
  'A autorização equivalente não altera a titularidade real do workspace'
);

SELECT ok(
  private.workspace_can_manage_members('f5761000-0000-4000-8000-000000000010'::uuid),
  'O Administrador Global pode gerir membros sem receber membership'
);

SELECT ok(
  private.can_manage_workspace_module('f5761000-0000-4000-8000-000000000010'::uuid, 'inspect'),
  'O Administrador Global pode gerir módulos sem depender de metadados Demo'
);

UPDATE public.workspaces
SET name = 'Workspace actualizado pelo Administrador Global'
WHERE id = 'f5761000-0000-4000-8000-000000000010';

SELECT is(
  (SELECT name FROM public.workspaces WHERE id = 'f5761000-0000-4000-8000-000000000010'),
  'Workspace actualizado pelo Administrador Global',
  'O Administrador Global pode administrar a configuração do workspace'
);

SELECT is(
  (SELECT user_id FROM public.workspaces WHERE id = 'f5761000-0000-4000-8000-000000000010'),
  'f5761000-0000-4000-8000-000000000002'::uuid,
  'A administração global não altera o titular do workspace'
);

RESET ROLE;

SELECT is(
  (SELECT count(*)::integer
   FROM private.fkt_global_admin_workspace_audit
   WHERE actor_user_id = 'f5761000-0000-4000-8000-000000000001'
     AND workspace_id = 'f5761000-0000-4000-8000-000000000010'
     AND table_name = 'public.workspaces'
     AND operation = 'UPDATE'),
  1,
  'A alteração administrativa do workspace fica registada em auditoria privada'
);

SELECT is(
  private.workspace_role_for_user(
    'f5761000-0000-4000-8000-000000000010'::uuid,
    'f5761000-0000-4000-8000-000000000001'::uuid
  ),
  NULL,
  'O resolvedor interno rejeita explicitamente o Administrador Global'
);

SELECT is(
  private.workspace_role_for_user(
    'f5761000-0000-4000-8000-000000000010'::uuid,
    'f5761000-0000-4000-8000-000000000003'::uuid
  ),
  NULL,
  'O resolvedor interno rejeita uma membership admin legada de um cliente'
);

SELECT is(
  private.workspace_role_for_user(
    'f5761000-0000-4000-8000-000000000010'::uuid,
    'f5761000-0000-4000-8000-000000000002'::uuid
  ),
  'owner',
  'O resolvedor interno reconhece o verdadeiro titular do workspace'
);

SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claim.sub',
  'f5761000-0000-4000-8000-000000000003',
  true
);

SELECT is(
  private.workspace_role_for_current_user('f5761000-0000-4000-8000-000000000010'::uuid),
  NULL,
  'Um cliente com membership admin legada não recebe papel Core'
);

SELECT ok(
  NOT private.workspace_can_read('f5761000-0000-4000-8000-000000000010'::uuid),
  'Uma membership admin legada de cliente não concede leitura'
);

SELECT ok(
  NOT private.workspace_can_write('f5761000-0000-4000-8000-000000000010'::uuid),
  'Uma membership admin legada de cliente não concede escrita'
);

SELECT is(
  private.workspace_owner_id('f5761000-0000-4000-8000-000000000010'::uuid),
  NULL,
  'Um cliente com admin legado não obtém o identificador do titular'
);

SELECT ok(
  NOT private.is_workspace_member('f5761000-0000-4000-8000-000000000010'::uuid),
  'Um cliente com admin legado não é reconhecido como membro operacional'
);

-- An Editor retains operational write access but cannot change workspace
-- settings or activate modules. These controls belong to the customer Owner.
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claim.sub',
  'f5761000-0000-4000-8000-000000000004',
  true
);
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"f5761000-0000-4000-8000-000000000004","app_metadata":{"fkt_demo":true,"fkt_demo_workspace_id":"f5761000-0000-4000-8000-000000000010"}}',
  true
);

SELECT ok(
  NOT private.workspace_has_owner_access('f5761000-0000-4000-8000-000000000010'::uuid),
  'Editor não recebe a autorização exclusiva do Owner ou Administrador Global'
);

UPDATE public.workspaces SET name = 'Editor must not rename workspace'
WHERE id = 'f5761000-0000-4000-8000-000000000010';
SELECT is(
  (SELECT name FROM public.workspaces WHERE id = 'f5761000-0000-4000-8000-000000000010'),
  'Workspace actualizado pelo Administrador Global',
  'Editor não consegue alterar a configuração do workspace'
);

SELECT ok(
  NOT private.can_manage_workspace_module(
    'f5761000-0000-4000-8000-000000000010'::uuid,
    'inspect'
  ),
  'Editor não pode activar módulos mesmo com metadados Demo'
);

SELECT throws_ok(
  $q$INSERT INTO public.workspace_modules (workspace_id, module_slug, is_active, activated_by)
     VALUES ('f5761000-0000-4000-8000-000000000010', 'inspect', true,
             'f5761000-0000-4000-8000-000000000004')$q$,
  '42501',
  NULL,
  'Editor não consegue activar um módulo por INSERT directo'
);

-- A Viewer can read operational workspace data but cannot write or manage settings.
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claim.sub',
  'f5761000-0000-4000-8000-000000000005',
  true
);
SELECT ok(
  private.workspace_can_read('f5761000-0000-4000-8000-000000000010'::uuid),
  'Viewer mantém leitura no workspace'
);
SELECT ok(
  NOT private.workspace_can_write('f5761000-0000-4000-8000-000000000010'::uuid),
  'Viewer não recebe permissão de escrita'
);
SELECT ok(
  NOT private.workspace_can_manage_members('f5761000-0000-4000-8000-000000000010'::uuid),
  'Viewer não pode gerir membros'
);
UPDATE public.workspaces SET name = 'Viewer must not rename workspace'
WHERE id = 'f5761000-0000-4000-8000-000000000010';
SELECT is(
  (SELECT name FROM public.workspaces WHERE id = 'f5761000-0000-4000-8000-000000000010'),
  'Workspace actualizado pelo Administrador Global',
  'Viewer não consegue alterar a configuração do workspace'
);
SELECT throws_ok(
  $q$INSERT INTO public.workspace_modules (workspace_id, module_slug, is_active, activated_by)
     VALUES ('f5761000-0000-4000-8000-000000000010', 'inspect', true,
             'f5761000-0000-4000-8000-000000000005')$q$,
  '42501',
  NULL,
  'Viewer não consegue activar módulos por INSERT directo'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claim.sub',
  'f5761000-0000-4000-8000-000000000002',
  true
);

UPDATE public.workspaces SET name = 'Workspace actualizado pelo Owner'
WHERE id = 'f5761000-0000-4000-8000-000000000010';
SELECT is(
  (SELECT name FROM public.workspaces WHERE id = 'f5761000-0000-4000-8000-000000000010'),
  'Workspace actualizado pelo Owner',
  'Owner continua a poder alterar a configuração do seu workspace'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
