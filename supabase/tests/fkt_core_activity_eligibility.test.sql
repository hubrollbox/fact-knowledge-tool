-- Activity eligibility foundation: authenticated functional writes and audited reactivation.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a9710000-0000-4000-8000-000000000001','authenticated','authenticated','activity-owner@example.test','{}'::jsonb,now(),now()),
 ('a9710000-0000-4000-8000-000000000002','authenticated','authenticated','activity-global-admin@example.test','{}'::jsonb,now(),now()),
 ('a9710000-0000-4000-8000-000000000003','authenticated','authenticated','activity-other-owner@example.test','{}'::jsonb,now(),now());

UPDATE public.fkt_account_approvals
SET status='approved', reviewed_at=clock_timestamp(), reviewed_by=user_id,
    review_note='Activity eligibility fixture'
WHERE user_id IN ('a9710000-0000-4000-8000-000000000001','a9710000-0000-4000-8000-000000000003');

UPDATE auth.users
SET email_confirmed_at = now()
WHERE id = 'a9710000-0000-4000-8000-000000000002';

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b9710000-0000-4000-8000-000000000001',
        'a9710000-0000-4000-8000-000000000001','core','Activity eligibility test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b9710000-0000-4000-8000-000000000002',
        'a9710000-0000-4000-8000-000000000003','core','Isolated activity workspace');

UPDATE private.workspace_core_activity_state
SET last_functional_activity_at = NULL,
    last_admin_reactivation_at = NULL,
    access_baseline_at = transaction_timestamp() - interval '13 months'
WHERE workspace_id='b9710000-0000-4000-8000-000000000002';

INSERT INTO public.fkt_global_admins (user_id,created_by,note)
VALUES ('a9710000-0000-4000-8000-000000000002',
        'a9710000-0000-4000-8000-000000000002','Activity eligibility test');

SELECT plan(34);

SELECT has_table('private','workspace_core_activity_state',
  'Existe estado privado de actividade do Core');
SELECT has_table('private','workspace_core_activity_reactivation_audit',
  'Existe auditoria privada de reactivação');
SELECT has_function('private','workspace_core_activity_access_allowed',ARRAY['uuid'],
  'Existe verificação de elegibilidade por actividade');
SELECT has_function('public','fkt_global_admin_reactivate_core_access',ARRAY['uuid','text'],
  'Existe RPC de reactivação pelo Administrador Global');
SELECT has_trigger('public','workspaces','workspace_core_activity_state_seed',
  'Novos workspaces recebem baseline de elegibilidade');
SELECT has_trigger('public','core_tasks','fkt_core_activity_track',
  'Escritas de tarefas Core são instrumentadas');
SELECT has_trigger('public','finance_transactions','fkt_core_activity_track',
  'Movimentos Finance são instrumentados');
SELECT has_trigger('public','obras_acoes','fkt_core_activity_track',
  'Operações Works são instrumentadas');
SELECT has_trigger('public','juridico_processos','fkt_core_activity_track',
  'Operações Jurídico são instrumentadas');
SELECT has_trigger('public','perito_cases','fkt_core_activity_track',
  'Operações Perito são instrumentadas');
SELECT has_trigger('public','canil_registos_clinicos','fkt_core_activity_track',
  'Operações Canil são instrumentadas');
SELECT has_trigger('public','inspect_audits','fkt_core_activity_track',
  'Operações Inspect são instrumentadas');
SELECT has_trigger('public','fleet_events','fkt_core_activity_track',
  'Operações Fleet são instrumentadas');
SELECT has_trigger('public','compliance_treatments','fkt_core_activity_track',
  'Operações Compliance são instrumentadas');

SELECT ok(
  NOT has_table_privilege('authenticated','private.workspace_core_activity_state','SELECT')
  AND NOT has_table_privilege('authenticated','private.workspace_core_activity_state','INSERT')
  AND NOT has_table_privilege('authenticated','private.workspace_core_activity_reactivation_audit','SELECT'),
  'O cliente não pode ler nem alterar directamente estado ou auditoria'
);
SELECT ok(
  has_function_privilege('authenticated','public.fkt_global_admin_reactivate_core_access(uuid,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_global_admin_reactivate_core_access(uuid,text)','EXECUTE'),
  'A RPC de reactivação não é anónima'
);

SELECT is(
  private.workspace_core_activity_access_allowed('b9710000-0000-4000-8000-000000000001'),
  true,
  'Workspace novo começa elegível'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9710000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a9710000-0000-4000-8000-000000000001","role":"authenticated"}',true);

-- Core task writes are performed through privileged RPCs; preserve auth.uid()
-- while executing as the database role that owns the RPC.
RESET ROLE;

INSERT INTO public.core_tasks (id,workspace_id,title,created_by)
VALUES ('c9710000-0000-4000-8000-000000000001',
        'b9710000-0000-4000-8000-000000000001',
        'Operação funcional válida','a9710000-0000-4000-8000-000000000001');

RESET ROLE;
SELECT ok(
  (SELECT last_functional_activity_at IS NOT NULL
   FROM private.workspace_core_activity_state
   WHERE workspace_id='b9710000-0000-4000-8000-000000000001'),
  'Uma escrita funcional autenticada actualiza a última actividade'
);
SELECT is(
  private.workspace_core_activity_access_allowed('b9710000-0000-4000-8000-000000000001'),
  true,
  'A actividade recente mantém o workspace elegível'
);

-- Inspect records inherit workspace ownership through inspect_organisation_id.
INSERT INTO public.inspect_organisations (
  id, workspace_id, organisation_type, display_name, created_by
) VALUES (
  'd9710000-0000-4000-8000-000000000001',
  'b9710000-0000-4000-8000-000000000001',
  'consultant', 'Inspect activity test',
  'a9710000-0000-4000-8000-000000000001'
);

UPDATE private.workspace_core_activity_state
SET last_functional_activity_at = NULL,
    access_baseline_at = transaction_timestamp() - interval '13 months'
WHERE workspace_id='b9710000-0000-4000-8000-000000000001';

INSERT INTO public.inspect_establishments (
  id, inspect_organisation_id, display_name, created_by
) VALUES (
  'e9710000-0000-4000-8000-000000000001',
  'd9710000-0000-4000-8000-000000000001',
  'Inspect establishment test',
  'a9710000-0000-4000-8000-000000000001'
);

SELECT ok(
  (SELECT last_functional_activity_at IS NOT NULL
   FROM private.workspace_core_activity_state
   WHERE workspace_id='b9710000-0000-4000-8000-000000000001'),
  'Uma escrita Inspect sem workspace_id directo resolve o workspace pela organização'
);

UPDATE private.workspace_core_activity_state
SET access_baseline_at = transaction_timestamp() - interval '13 months',
    last_functional_activity_at = NULL,
    last_admin_reactivation_at = NULL
WHERE workspace_id='b9710000-0000-4000-8000-000000000001';

SELECT is(
  private.workspace_core_activity_access_allowed('b9710000-0000-4000-8000-000000000001'),
  false,
  'Sem actividade durante mais de 12 meses e sem módulos activos o workspace fica inelegível'
);

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b9710000-0000-4000-8000-000000000001','obras',true,
        'a9710000-0000-4000-8000-000000000001');

SELECT is(
  private.workspace_core_activity_access_allowed('b9710000-0000-4000-8000-000000000001'),
  true,
  'Um módulo operacional activo mantém o Core acessível sem limite de inactividade'
);

-- Validate a real authenticated Works write through its RLS/module gate.
UPDATE private.workspace_core_activity_state
SET last_functional_activity_at = NULL,
    access_baseline_at = transaction_timestamp() - interval '13 months'
WHERE workspace_id='b9710000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9710000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a9710000-0000-4000-8000-000000000001","role":"authenticated"}',true);
INSERT INTO public.obras (id,workspace_id,nome)
VALUES ('f9710000-0000-4000-8000-000000000001',
        'b9710000-0000-4000-8000-000000000001','Works activity proof');
RESET ROLE;

SELECT ok(
  (SELECT last_functional_activity_at IS NOT NULL
   FROM private.workspace_core_activity_state
   WHERE workspace_id='b9710000-0000-4000-8000-000000000001'),
  'Uma escrita Works autenticada e autorizada actualiza a actividade funcional'
);
SELECT is(
  (SELECT last_functional_activity_at
   FROM private.workspace_core_activity_state
   WHERE workspace_id='b9710000-0000-4000-8000-000000000002'),
  NULL::timestamptz,
  'Uma escrita no workspace A não actualiza a actividade do workspace B'
);

-- Validate a real authenticated Vet write through its RLS/module gate.
INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b9710000-0000-4000-8000-000000000001','canil',true,
        'a9710000-0000-4000-8000-000000000001');

UPDATE private.workspace_core_activity_state
SET last_functional_activity_at = NULL,
    access_baseline_at = transaction_timestamp() - interval '13 months'
WHERE workspace_id='b9710000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9710000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a9710000-0000-4000-8000-000000000001","role":"authenticated"}',true);
INSERT INTO public.canil_animais (id,workspace_id,nome,sexo)
VALUES ('f9710000-0000-4000-8000-000000000002',
        'b9710000-0000-4000-8000-000000000001','Vet activity proof','femea');
RESET ROLE;

SELECT ok(
  (SELECT last_functional_activity_at IS NOT NULL
   FROM private.workspace_core_activity_state
   WHERE workspace_id='b9710000-0000-4000-8000-000000000001'),
  'Uma escrita Vet autenticada e autorizada actualiza a actividade funcional'
);

-- Jurídico: authenticated process creation is a real workspace operation.
INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b9710000-0000-4000-8000-000000000001','juridico',true,
        'a9710000-0000-4000-8000-000000000001');
UPDATE private.workspace_core_activity_state
SET last_functional_activity_at = NULL,
    access_baseline_at = transaction_timestamp() - interval '13 months'
WHERE workspace_id='b9710000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9710000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a9710000-0000-4000-8000-000000000001","role":"authenticated"}',true);
INSERT INTO public.juridico_processos (id,workspace_id,titulo)
VALUES ('f9710000-0000-4000-8000-000000000003',
        'b9710000-0000-4000-8000-000000000001','Jurídico activity proof');
RESET ROLE;
SELECT ok(
  (SELECT last_functional_activity_at IS NOT NULL
   FROM private.workspace_core_activity_state
   WHERE workspace_id='b9710000-0000-4000-8000-000000000001'),
  'Uma escrita Jurídico autenticada e autorizada actualiza a actividade funcional'
);

-- Perito: use the public authenticated RPC, not a privileged table insert.
INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b9710000-0000-4000-8000-000000000001','perito',true,
        'a9710000-0000-4000-8000-000000000001');
UPDATE private.workspace_core_activity_state
SET last_functional_activity_at = NULL,
    access_baseline_at = transaction_timestamp() - interval '13 months'
WHERE workspace_id='b9710000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9710000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a9710000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT public.perito_create_case(
  'b9710000-0000-4000-8000-000000000001',
  'ACTIVITY-001','Perito activity proof'
);
RESET ROLE;
SELECT ok(
  (SELECT last_functional_activity_at IS NOT NULL
   FROM private.workspace_core_activity_state
   WHERE workspace_id='b9710000-0000-4000-8000-000000000001'),
  'Uma operação Perito pela RPC autenticada actualiza a actividade funcional'
);

-- Fleet: the Owner has manage_fleet capability while the module is active.
INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b9710000-0000-4000-8000-000000000001','fleet',true,
        'a9710000-0000-4000-8000-000000000001');
UPDATE private.workspace_core_activity_state
SET last_functional_activity_at = NULL,
    access_baseline_at = transaction_timestamp() - interval '13 months'
WHERE workspace_id='b9710000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9710000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a9710000-0000-4000-8000-000000000001","role":"authenticated"}',true);
INSERT INTO public.fleet_assets (workspace_id,asset_type,display_name)
VALUES ('b9710000-0000-4000-8000-000000000001','vehicle','Fleet activity proof');
RESET ROLE;
SELECT ok(
  (SELECT last_functional_activity_at IS NOT NULL
   FROM private.workspace_core_activity_state
   WHERE workspace_id='b9710000-0000-4000-8000-000000000001'),
  'Uma escrita Fleet autenticada e autorizada actualiza a actividade funcional'
);

-- Compliance: use the public authenticated profile RPC.
INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b9710000-0000-4000-8000-000000000001','compliance',true,
        'a9710000-0000-4000-8000-000000000001');
UPDATE private.workspace_core_activity_state
SET last_functional_activity_at = NULL,
    access_baseline_at = transaction_timestamp() - interval '13 months'
WHERE workspace_id='b9710000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9710000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a9710000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT public.compliance_save_profile(
  'b9710000-0000-4000-8000-000000000001',
  'Compliance activity proof', NULL, 'PT', NULL, NULL, NULL, NULL
);
RESET ROLE;
SELECT ok(
  (SELECT last_functional_activity_at IS NOT NULL
   FROM private.workspace_core_activity_state
   WHERE workspace_id='b9710000-0000-4000-8000-000000000001'),
  'Uma operação Compliance pela RPC autenticada actualiza a actividade funcional'
);

-- Inspect remains deny-by-default in its current foundation phase;
-- its workspace-resolution trigger is covered by the privileged structural fixture above.

UPDATE public.workspace_modules
SET is_active = false
WHERE workspace_id='b9710000-0000-4000-8000-000000000001'
  AND module_slug IN ('obras','canil','juridico','perito','fleet','compliance','inspect');

-- Restore the intended inactive fixture after the last authenticated module write.
UPDATE private.workspace_core_activity_state
SET last_functional_activity_at = NULL,
    last_admin_reactivation_at = NULL,
    access_baseline_at = transaction_timestamp() - interval '13 months'
WHERE workspace_id='b9710000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9710000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a9710000-0000-4000-8000-000000000002","role":"authenticated"}',true);

SELECT throws_ok(
  $$SELECT public.fkt_global_admin_reactivate_core_access(
    'b9710000-0000-4000-8000-000000000001','   '
  )$$,
  '22023', 'Indique um motivo com até 500 caracteres',
  'A reactivação exige motivo'
);

SELECT lives_ok(
  $$SELECT public.fkt_global_admin_reactivate_core_access(
    'b9710000-0000-4000-8000-000000000001','Reactivação autorizada para teste'
  )$$,
  'Administrador Global pode reactivar com motivo'
);

RESET ROLE;
SELECT set_config('request.jwt.claim.sub','a9710000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a9710000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT is(
  private.workspace_core_activity_access_allowed('b9710000-0000-4000-8000-000000000001'),
  true,
  'A reactivação administrativa abre nova janela de elegibilidade para o cliente'
);
SELECT is(
  (SELECT last_functional_activity_at
   FROM private.workspace_core_activity_state
   WHERE workspace_id='b9710000-0000-4000-8000-000000000001'),
  NULL::timestamptz,
  'A reactivação não é falsamente registada como actividade humana'
);
SELECT is(
  (SELECT count(*)::integer
   FROM private.workspace_core_activity_reactivation_audit
   WHERE workspace_id='b9710000-0000-4000-8000-000000000001'
     AND actor_user_id='a9710000-0000-4000-8000-000000000002'
     AND reason='Reactivação autorizada para teste'),
  1,
  'A reactivação regista actor, motivo e workspace'
);

SELECT * FROM finish();
ROLLBACK;
