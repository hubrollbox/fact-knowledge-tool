-- FKT Works transactional submission and approval RPC contracts.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(35);

SELECT has_function('public', 'works_submit_budget', ARRAY['uuid','uuid','uuid'],
  'Public submit RPC exists');
SELECT has_function('public', 'works_decide_budget', ARRAY['uuid','uuid','uuid','text','text'],
  'Public approval decision RPC exists');
SELECT has_function('private', 'works_submit_budget', ARRAY['uuid','uuid','uuid'],
  'Private submit implementation exists');
SELECT has_function('private', 'works_decide_budget', ARRAY['uuid','uuid','uuid','text','text'],
  'Private decision implementation exists');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid =
  'private.works_submit_budget(uuid,uuid,uuid)'::regprocedure),
  'Submission implementation uses SECURITY DEFINER with explicit actor checks');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid =
  'private.works_decide_budget(uuid,uuid,uuid,text,text)'::regprocedure),
  'Decision implementation uses SECURITY DEFINER with explicit actor checks');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid =
  'public.works_submit_budget(uuid,uuid,uuid)'::regprocedure),
  'Public submit wrapper uses SECURITY INVOKER');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid =
  'public.works_decide_budget(uuid,uuid,uuid,text,text)'::regprocedure),
  'Public decision wrapper uses SECURITY INVOKER');

SELECT ok(has_function_privilege('authenticated',
  'public.works_submit_budget(uuid,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon',
  'public.works_submit_budget(uuid,uuid,uuid)', 'EXECUTE'),
  'Only authenticated users can execute public submit RPC');
SELECT ok(has_function_privilege('authenticated',
  'public.works_decide_budget(uuid,uuid,uuid,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon',
  'public.works_decide_budget(uuid,uuid,uuid,text,text)', 'EXECUTE'),
  'Only authenticated users can execute public decision RPC');
SELECT ok(has_function_privilege('authenticated',
  'private.works_submit_budget(uuid,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon',
  'private.works_submit_budget(uuid,uuid,uuid)', 'EXECUTE'),
  'Private submit implementation is restricted to authenticated callers');
SELECT ok(has_function_privilege('authenticated',
  'private.works_decide_budget(uuid,uuid,uuid,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon',
  'private.works_decide_budget(uuid,uuid,uuid,text,text)', 'EXECUTE'),
  'Private decision implementation is restricted to authenticated callers');

SELECT ok(NOT has_table_privilege('authenticated','public.obras_orcamento_aprovacoes','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_aprovacoes','UPDATE')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_versoes','UPDATE')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_eventos','INSERT'),
  'Approval state, versions and audit events remain unwritable directly');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_constraint
  WHERE conname = 'obras_orcamento_aprovacoes_decision_shape_check'
), 'Approval records require actor and timestamp for final decisions');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger
  WHERE tgrelid = 'public.obras_orcamento_aprovadores'::regclass
    AND tgname = 'prevent_self_works_budget_approver'
    AND NOT tgisinternal
), 'A database trigger blocks self-appointment as budget approver');
SELECT ok(position('NEW.user_id = auth.uid()' IN pg_get_functiondef(
  'private.prevent_self_works_budget_approver()'::regprocedure
)) > 0, 'Self-appointment is rejected at the database boundary');
SELECT ok(
  NOT has_table_privilege('authenticated','public.obras_orcamento_aprovadores','INSERT')
  AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
    AND tablename='obras_orcamento_aprovadores' AND policyname <> 'fkt_account_approval_gate' AND permissive='PERMISSIVE' AND cmd IN ('INSERT','ALL')),
  'Direct approver assignment is disabled; the owner-authorized RPC is the only write path');
SELECT ok(position('v_budget_created_by' IN pg_get_functiondef(
  'private.works_decide_budget(uuid,uuid,uuid,text,text)'::regprocedure
)) > 0 AND position('v_version_created_by' IN pg_get_functiondef(
  'private.works_decide_budget(uuid,uuid,uuid,text,text)'::regprocedure
)) > 0, 'The budget and current version authors cannot approve or reject their own version');
SELECT ok(position('obras_orcamento_eventos' IN pg_get_functiondef(
  'private.works_decide_budget(uuid,uuid,uuid,text,text)'::regprocedure
)) > 0 AND position('alteracao_material' IN pg_get_functiondef(
  'private.works_decide_budget(uuid,uuid,uuid,text,text)'::regprocedure
)) > 0, 'Any member who edited the current version is excluded from approving it');
SELECT ok(position('v_budget_created_by' IN pg_get_functiondef(
  'private.works_submit_budget(uuid,uuid,uuid)'::regprocedure
)) > 0 AND position('v_version_created_by' IN pg_get_functiondef(
  'private.works_submit_budget(uuid,uuid,uuid)'::regprocedure
)) > 0, 'Submission refuses to route a version to its own author or editor');

SELECT has_function('public', 'works_assign_budget_approver', ARRAY['uuid','uuid','uuid'],
  'Public approver assignment RPC exists');
SELECT has_function('private', 'works_assign_budget_approver', ARRAY['uuid','uuid','uuid'],
  'Private approver assignment implementation exists');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid =
  'private.works_assign_budget_approver(uuid,uuid,uuid)'::regprocedure),
  'Approver assignment implementation uses SECURITY DEFINER');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid =
  'public.works_assign_budget_approver(uuid,uuid,uuid)'::regprocedure),
  'Public approver assignment wrapper uses SECURITY INVOKER');
SELECT ok(has_function_privilege('authenticated',
  'public.works_assign_budget_approver(uuid,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon',
  'public.works_assign_budget_approver(uuid,uuid,uuid)', 'EXECUTE'),
  'Only authenticated users can execute the public approver assignment RPC');
SELECT ok(NOT has_table_privilege('authenticated','public.obras_orcamento_aprovadores','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_aprovadores','UPDATE')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_aprovadores','DELETE'),
  'Authenticated users cannot write approver assignments directly');
SELECT ok(
  position('private.workspace_is_owner(p_workspace_id)' IN pg_get_functiondef(
    'private.works_assign_budget_approver(uuid,uuid,uuid)'::regprocedure
  )) > 0
  AND position('public.fkt_global_admins' IN pg_get_functiondef(
    'private.works_assign_budget_approver(uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'Only the workspace Owner or Global Admin can assign the approver'
);

SELECT has_function('public', 'works_get_budget_approver_context', ARRAY['uuid','uuid'],
  'Public approver context RPC exists');
SELECT has_function('private', 'works_get_budget_approver_context', ARRAY['uuid','uuid'],
  'Private approver context implementation exists');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid =
  'private.works_get_budget_approver_context(uuid,uuid)'::regprocedure),
  'Approver context implementation uses SECURITY DEFINER');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid =
  'public.works_get_budget_approver_context(uuid,uuid)'::regprocedure),
  'Public approver context wrapper uses SECURITY INVOKER');
SELECT ok(has_function_privilege('authenticated',
  'public.works_get_budget_approver_context(uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon',
  'public.works_get_budget_approver_context(uuid,uuid)', 'EXECUTE'),
  'Only authenticated users can execute the approver context RPC');
SELECT ok(
  position('private.workspace_is_owner(p_workspace_id)' IN pg_get_functiondef(
    'private.works_get_budget_approver_context(uuid,uuid)'::regprocedure
  )) > 0
  AND position('public.fkt_global_admins' IN pg_get_functiondef(
    'private.works_get_budget_approver_context(uuid,uuid)'::regprocedure
  )) > 0
  AND position('private.obras_can_read(p_workspace_id)' IN pg_get_functiondef(
    'private.works_get_budget_approver_context(uuid,uuid)'::regprocedure
  )) > 0,
  'Approver context permits workspace readers and grants member-list access only to Owner or Global Admin'
);
SELECT ok(
  position('v_is_global_admin OR v_is_owner' IN pg_get_functiondef(
    'private.works_get_budget_approver_context(uuid,uuid)'::regprocedure
  )) > 0,
  'Only Owner or Global Admin receives the member list for approver configuration'
);


SELECT ok(position('O aprovador designado não pode editar o orçamento' IN pg_get_functiondef(
  'private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)'::regprocedure
)) > 0, 'The designated approver cannot edit a budget or inherit approval through a non-material change');

SELECT * FROM finish();
ROLLBACK;
