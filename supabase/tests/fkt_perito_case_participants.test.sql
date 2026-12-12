-- FKT Perito phase 12: case participants security and constraints.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(12);

SELECT has_table('public','perito_case_participants','Participants table exists');
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.perito_case_participants'::regclass),
  'RLS is enabled');
SELECT ok(
  has_table_privilege('authenticated','public.perito_case_participants','SELECT')
  AND NOT has_table_privilege('authenticated','public.perito_case_participants','INSERT')
  AND NOT has_table_privilege('authenticated','public.perito_case_participants','UPDATE')
  AND NOT has_table_privilege('authenticated','public.perito_case_participants','DELETE'),
  'Authenticated has read-only table access');
SELECT ok(
  NOT has_table_privilege('anon','public.perito_case_participants','SELECT')
  AND NOT has_table_privilege('anon','public.perito_case_participants','INSERT'),
  'Anon has no table access');
SELECT ok(
  (SELECT array_agg(policyname::text ORDER BY policyname)
   FROM pg_policies
   WHERE schemaname='public' AND tablename='perito_case_participants'
     AND policyname <> 'fkt_account_approval_gate')
    = ARRAY['perito_case_participants_workspace_select']::text[],
  'A tabela mantém apenas a política de leitura do workspace'
);
SELECT ok(
  (SELECT qual LIKE '%workspace_can_read%' FROM pg_policies
   WHERE schemaname='public' AND tablename='perito_case_participants'
     AND policyname='perito_case_participants_workspace_select'),
  'Read policy is workspace-scoped');
SELECT ok(
  to_regprocedure('public.perito_add_case_participant(uuid,uuid,text,text,text,text,text,text)') IS NOT NULL,
  'Public participant RPC exists');
SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_add_case_participant(uuid,uuid,text,text,text,text,text,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_add_case_participant(uuid,uuid,text,text,text,text,text,text)'::regprocedure),
  'Public wrapper is invoker and private operation is definer');
SELECT ok(
  has_function_privilege('authenticated','public.perito_add_case_participant(uuid,uuid,text,text,text,text,text,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_add_case_participant(uuid,uuid,text,text,text,text,text,text)','EXECUTE'),
  'Only authenticated can invoke participant RPC');
SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc
   WHERE oid='private.perito_add_case_participant(uuid,uuid,text,text,text,text,text,text)'::regprocedure),
  'Private participant RPC fixes search_path');
SELECT ok(
  to_regprocedure('public.perito_create_case_property(uuid,uuid,text,text,text,text,text)') IS NOT NULL,
  'Atomic create-and-link property RPC exists');
SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_create_case_property(uuid,uuid,text,text,text,text,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_create_case_property(uuid,uuid,text,text,text,text,text)'::regprocedure)
  AND has_function_privilege('authenticated','public.perito_create_case_property(uuid,uuid,text,text,text,text,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_create_case_property(uuid,uuid,text,text,text,text,text)','EXECUTE'),
  'Atomic property RPC uses invoker wrapper and authenticated-only execution');
SELECT * FROM finish();
ROLLBACK;
