-- FKT Inspect access contract after Phase 3 grants and RLS policies.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(3);

SELECT ok(
  (SELECT count(*) = 4
   FROM pg_class
   WHERE oid IN (
     'public.inspect_organisations'::regclass,
     'public.inspect_parties'::regclass,
     'public.inspect_clients'::regclass,
     'public.inspect_establishments'::regclass
   ) AND relrowsecurity),
  'RLS está activa nas quatro tabelas Inspect'
);

SELECT ok(
  NOT has_table_privilege('anon','public.inspect_organisations','SELECT')
  AND NOT has_table_privilege('anon','public.inspect_parties','SELECT')
  AND NOT has_table_privilege('anon','public.inspect_clients','SELECT')
  AND NOT has_table_privilege('anon','public.inspect_establishments','SELECT')
  AND has_table_privilege('authenticated','public.inspect_organisations','SELECT')
  AND has_table_privilege('authenticated','public.inspect_parties','SELECT')
  AND has_table_privilege('authenticated','public.inspect_clients','SELECT')
  AND has_table_privilege('authenticated','public.inspect_establishments','SELECT'),
  'Apenas authenticated recebe SELECT; anon continua sem acesso'
);

SELECT ok(
  (SELECT count(DISTINCT tablename) = 4 FROM pg_policies
   WHERE schemaname='public'
     AND tablename IN ('inspect_organisations','inspect_parties','inspect_clients','inspect_establishments')),
  'As quatro tabelas têm policies RLS após a Fase 3'
);

SELECT * FROM finish();
ROLLBACK;
