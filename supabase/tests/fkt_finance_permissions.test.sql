-- FKT Finance: permission foundation and delegated capability tests.
-- Test fixtures are rolled back; never run against production data.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('f8100000-0000-4000-8000-000000000001','authenticated','authenticated','finance-owner@example.test','{}'::jsonb,now(),now()),
 ('f8100000-0000-4000-8000-000000000002','authenticated','authenticated','finance-member@example.test','{}'::jsonb,now(),now()),
 ('f8100000-0000-4000-8000-000000000003','authenticated','authenticated','finance-global-admin@example.test','{}'::jsonb,now(),now()),
 ('f8100000-0000-4000-8000-000000000004','authenticated','authenticated','finance-outsider@example.test','{}'::jsonb,now(),now()),
 ('f8100000-0000-4000-8000-000000000005','authenticated','authenticated','finance-pending@example.test','{}'::jsonb,now(),now());

UPDATE auth.users SET email_confirmed_at=now()
WHERE id='f8100000-0000-4000-8000-000000000003';

INSERT INTO public.fkt_global_admins (user_id, note)
VALUES ('f8100000-0000-4000-8000-000000000003','Fixture pgTAP Finance')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.fkt_account_approvals (user_id,status,reviewed_at,reviewed_by,review_note)
VALUES
 ('f8100000-0000-4000-8000-000000000001','pending',NULL,NULL,NULL),
 ('f8100000-0000-4000-8000-000000000002','approved',now(),'f8100000-0000-4000-8000-000000000001','pgTAP'),
 ('f8100000-0000-4000-8000-000000000003','approved',now(),'f8100000-0000-4000-8000-000000000001','pgTAP'),
 ('f8100000-0000-4000-8000-000000000004','approved',now(),'f8100000-0000-4000-8000-000000000001','pgTAP'),
 ('f8100000-0000-4000-8000-000000000005','rejected',now(),'f8100000-0000-4000-8000-000000000001','pgTAP')
ON CONFLICT (user_id) DO NOTHING;

-- The auth.users bootstrap trigger may have created a pending approval first.
-- Explicitly set the rejected fixture after the conflict-safe insert.
UPDATE public.fkt_account_approvals
SET status='rejected', reviewed_at=now(), reviewed_by='f8100000-0000-4000-8000-000000000001', review_note='pgTAP rejected fixture'
WHERE user_id='f8100000-0000-4000-8000-000000000005';

-- Keep the Owner deliberately pending to prove Finance adds no separate approval gate.
UPDATE public.fkt_account_approvals
SET status='pending', reviewed_at=NULL, reviewed_by=NULL, review_note=NULL
WHERE user_id='f8100000-0000-4000-8000-000000000001';

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('f8200000-0000-4000-8000-000000000001','f8100000-0000-4000-8000-000000000001','obras','Finance permission test'),
 ('f8200000-0000-4000-8000-000000000002','f8100000-0000-4000-8000-000000000004','obras','Finance outsider test');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('f8200000-0000-4000-8000-000000000001','f8100000-0000-4000-8000-000000000002','viewer'),
 ('f8200000-0000-4000-8000-000000000001','f8100000-0000-4000-8000-000000000005','viewer');

SELECT plan(33);

SELECT ok(to_regclass('public.finance_assets') IS NOT NULL,'Catálogo de ativos criado');
SELECT ok(to_regclass('public.finance_accounts') IS NOT NULL,'Contas financeiras criadas');
SELECT ok(to_regclass('public.finance_items') IS NOT NULL,'Compromissos financeiros criados');
SELECT ok(to_regclass('public.finance_transactions') IS NOT NULL,'Movimentos financeiros criados');
SELECT ok(to_regclass('public.finance_transfers') IS NOT NULL,'Transferências internas criadas');
SELECT ok(to_regclass('public.finance_audit_events') IS NOT NULL,'Auditoria financeira criada');

SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conname='finance_member_capabilities_membership_fkey'),
  'Concessões ligadas à membership por FK composta'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='private.finance_member_capabilities'::regclass),
  'Tabela privada de concessões tem RLS ativo'
);
SELECT ok(
  NOT has_table_privilege('authenticated','private.finance_member_capabilities','SELECT'),
  'Cliente authenticated não pode consultar diretamente as concessões'
);
SELECT ok(
  NOT has_table_privilege('anon','private.finance_member_capabilities','SELECT'),
  'Cliente anon não pode consultar diretamente as concessões'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000001',true);
SELECT ok(
  private.finance_has_capability('f8200000-0000-4000-8000-000000000001','manage_settings'),
  'Owner tem acesso integral, incluindo configuração'
);

SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000001',true);
SELECT ok(
  private.finance_has_capability('f8200000-0000-4000-8000-000000000001','view_finance'),
  'O acesso Finance do Owner Core não depende de aprovação/ativação financeira adicional'
);

SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000002',true);
SELECT ok(
  NOT private.finance_has_capability('f8200000-0000-4000-8000-000000000001','view_finance'),
  'Membro sem concessão não tem acesso Finance'
);
SELECT throws_ok(
  $$SELECT public.fkt_finance_grant_capability(
    'f8200000-0000-4000-8000-000000000001',
    'f8100000-0000-4000-8000-000000000002',
    'view_finance',
    NULL
  )$$,
  '42501', NULL,
  'Membro não Owner não pode conceder permissões'
);

SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000003',true);
SELECT ok(
  NOT private.finance_has_capability('f8200000-0000-4000-8000-000000000001','view_finance'),
  'Administrador Global não recebe acesso sem membership, que a política atual não permite'
);

SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
  $$SELECT public.fkt_finance_grant_capability(
    'f8200000-0000-4000-8000-000000000001',
    'f8100000-0000-4000-8000-000000000002',
    'view_finance',
    'Acesso de consulta'
  )$$,
  'Owner pode conceder view_finance a um membro'
);

SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000001',true);
SELECT is(
  (SELECT count(*)::integer FROM public.fkt_finance_list_capabilities('f8200000-0000-4000-8000-000000000001')),
  1,
  'Owner pode consultar a lista de concessões activas do workspace'
);
SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000002',true);
SELECT is(
  (SELECT count(*)::integer FROM public.fkt_finance_list_capabilities('f8200000-0000-4000-8000-000000000001')),
  0,
  'Membro não Owner não pode consultar a lista de concessões'
);

SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000002',true);
SELECT ok(
  private.finance_has_capability('f8200000-0000-4000-8000-000000000001','view_finance')
  AND NOT private.finance_has_capability('f8200000-0000-4000-8000-000000000001','manage_transactions'),
  'Concessão permite apenas a capacidade atribuída'
);
SELECT ok(
  NOT private.finance_has_capability('f8200000-0000-4000-8000-000000000002','view_finance'),
  'Membro não acede a outro workspace'
);

SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
  $test$SELECT public.fkt_finance_grant_capability(
    'f8200000-0000-4000-8000-000000000001',
    'f8100000-0000-4000-8000-000000000005',
    'view_finance',
    'Conta rejeitada: concessão não ultrapassa o bloqueio global'
  )$test$,
  'Owner pode registar uma concessão para um membro, sem ultrapassar o bloqueio global'
);
SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000005',true);
SELECT ok(
  NOT private.finance_has_capability('f8200000-0000-4000-8000-000000000001','view_finance'),
  'Conta rejeitada não acede ao Finance, mesmo com concessão explícita'
);

SELECT throws_ok(
  $$SELECT public.fkt_finance_grant_capability(
    'f8200000-0000-4000-8000-000000000001',
    'f8100000-0000-4000-8000-000000000002',
    'manage_items',
    NULL
  )$$,
  '42501', NULL,
  'Conta rejeitada não pode conceder permissões Finance'
);
SELECT throws_ok(
  $$SELECT public.fkt_finance_revoke_capability(
    'f8200000-0000-4000-8000-000000000001',
    'f8100000-0000-4000-8000-000000000002',
    'view_finance'
  )$$,
  '42501', NULL,
  'Conta rejeitada não pode revogar permissões Finance'
);

SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
  $$SELECT public.fkt_finance_grant_capability(
    'f8200000-0000-4000-8000-000000000001',
    'f8100000-0000-4000-8000-000000000004',
    'view_finance',
    NULL
  )$$,
  '23503', NULL,
  'Owner não consegue conceder permissões a utilizador sem membership'
);

SELECT throws_ok(
  $$SELECT public.fkt_finance_grant_capability(
    'f8200000-0000-4000-8000-000000000001',
    'f8100000-0000-4000-8000-000000000003',
    'view_finance',
    'Acesso explícito para Administrador Global'
  )$$,
  '23503', NULL,
  'A concessão ao Administrador Global é rejeitada enquanto não puder ser membro do workspace'
);

SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000003',true);
SELECT ok(
  NOT private.finance_has_capability('f8200000-0000-4000-8000-000000000001','view_finance'),
  'Administrador Global continua sem acesso financeiro no modelo de membership atual'
);
SELECT ok(
  NOT private.finance_has_capability('f8200000-0000-4000-8000-000000000002','view_finance'),
  'Administrador Global sem membership no workspace não recebe acesso'
);

SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
  $$SELECT public.fkt_finance_revoke_capability(
    'f8200000-0000-4000-8000-000000000001',
    'f8100000-0000-4000-8000-000000000002',
    'view_finance'
  )$$,
  '42501', NULL,
  'Administrador Global não pode revogar permissões em nome do Owner'
);

SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
  $test$SELECT public.fkt_finance_grant_capability(
    'f8200000-0000-4000-8000-000000000001',
    'f8100000-0000-4000-8000-000000000002',
    'manage_settings',
    NULL
  )$test$,
  '22023', NULL,
  'Owner não pode delegar manage_settings na V1'
);

SELECT lives_ok(
  $$SELECT public.fkt_finance_revoke_capability(
    'f8200000-0000-4000-8000-000000000001',
    'f8100000-0000-4000-8000-000000000002',
    'view_finance'
  )$$,
  'Owner pode revogar uma capacidade'
);

RESET ROLE;
SELECT ok(
  EXISTS (
    SELECT 1 FROM private.finance_member_capabilities
    WHERE workspace_id='f8200000-0000-4000-8000-000000000001'
      AND user_id='f8100000-0000-4000-8000-000000000002'
      AND capability='view_finance'
      AND revoked_at IS NOT NULL
      AND revoked_by='f8100000-0000-4000-8000-000000000001'
  ),
  'A revogação preserva o histórico e identifica o Owner responsável'
);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000002',true);
SELECT ok(
  NOT private.finance_has_capability('f8200000-0000-4000-8000-000000000001','view_finance'),
  'Revogação retira acesso imediatamente'
);

SELECT * FROM finish();
ROLLBACK;
