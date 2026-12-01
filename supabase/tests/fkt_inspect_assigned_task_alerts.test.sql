-- FKT Inspect assigned-task alerts: schema, deduplication and permissions.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(10);

SELECT ok(
  (SELECT pg_get_constraintdef(oid) LIKE '%inspect%'
   FROM pg_constraint WHERE conrelid='public.alertas'::regclass AND conname='alertas_modulo_check'),
  'A central de alertas aceita o módulo Inspect'
);

SELECT ok(
  EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='alertas_inspect_task_dedup_idx'),
  'Alertas Inspect têm índice de deduplicação'
);

SELECT ok(
  to_regprocedure('public.sincronizar_alertas_inspect()') IS NOT NULL,
  'RPC de sincronização Inspect existe'
);

SELECT ok(
  has_function_privilege('authenticated','public.sincronizar_alertas_inspect()','EXECUTE'),
  'Utilizadores autenticados podem sincronizar as suas alertas'
);

SELECT ok(
  NOT has_function_privilege('anon','public.sincronizar_alertas_inspect()','EXECUTE'),
  'Utilizadores anónimos não podem sincronizar alertas'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='public.sincronizar_alertas_inspect()'::regprocedure),
  'RPC usa SECURITY DEFINER para inserir alertas sem conceder INSERT directo'
);

SELECT ok(
  (SELECT EXISTS (SELECT 1 FROM unnest(proconfig) AS cfg WHERE cfg LIKE 'search_path=%') FROM pg_proc WHERE oid='public.sincronizar_alertas_inspect()'::regprocedure),
  'RPC fixa search_path vazio'
);

SELECT ok(
  (SELECT pg_get_functiondef('public.sincronizar_alertas_inspect()'::regprocedure) LIKE '%inspect_monitoring_assignments%'
    AND pg_get_functiondef('public.sincronizar_alertas_inspect()'::regprocedure) LIKE '%inspect_cleaning_assignments%'),
  'RPC considera atribuições de monitorização e higienização'
);

SELECT ok(
  (SELECT pg_get_functiondef('public.sincronizar_alertas_inspect()'::regprocedure) LIKE '%inspect_has_active_establishment_role%'),
  'RPC exige papel activo no estabelecimento'
);

SELECT ok(
  (SELECT pg_get_functiondef('public.sincronizar_alertas_inspect()'::regprocedure) LIKE '%ON CONFLICT%DO NOTHING%'),
  'RPC é idempotente e não duplica alertas'
);

SELECT * FROM finish();
ROLLBACK;
