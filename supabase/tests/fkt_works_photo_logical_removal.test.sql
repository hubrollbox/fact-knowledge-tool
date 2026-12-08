-- FKT Works: regression tests for logical photo removal and evidence preservation.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(24);

SELECT ok(
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='obras_fotos' AND column_name='removed_at'),
  'photo rows expose logical removal timestamp'
);
SELECT ok(
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='obras_fotos' AND column_name='removed_by'),
  'photo rows expose removal actor'
);
SELECT ok(
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='obras_fotos' AND column_name='removal_reason'),
  'photo rows expose mandatory removal reason'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.obras_fotos'::regclass AND conname='obras_fotos_removal_state_check'),
  'removal metadata must be all-null or complete'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.obras_fotos', 'UPDATE'),
  'authenticated cannot directly update submitted photo metadata'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.obras_fotos', 'DELETE'),
  'authenticated cannot physically delete photo metadata'
);
SELECT ok(
  NOT has_column_privilege('authenticated', 'public.obras_fotos', 'removed_at', 'INSERT'),
  'authenticated cannot forge logical removal timestamp on insert'
);
SELECT ok(
  NOT has_column_privilege('authenticated', 'public.obras_fotos', 'removed_by', 'INSERT'),
  'authenticated cannot forge removal actor on insert'
);
SELECT ok(
  NOT has_column_privilege('authenticated', 'public.obras_fotos', 'removal_reason', 'INSERT'),
  'authenticated cannot forge removal reason on insert'
);
SELECT ok(
  has_column_privilege('authenticated', 'public.obras_fotos', 'storage_path', 'INSERT'),
  'authenticated can still submit a photo object path'
);
SELECT ok(
  to_regprocedure('private.obras_remover_foto_privileged(uuid,text)') IS NOT NULL,
  'private logical-removal function exists'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='private.obras_remover_foto_privileged(uuid,text)'::regprocedure),
  'private logical-removal function is SECURITY DEFINER'
);
SELECT ok(
  (SELECT COALESCE(proconfig, ARRAY[]::text[]) @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.obras_remover_foto_privileged(uuid,text)'::regprocedure),
  'private logical-removal function pins an empty search_path'
);
SELECT ok(
  NOT has_function_privilege('authenticated', 'private.obras_remover_foto_privileged(uuid,text)', 'EXECUTE'),
  'authenticated cannot call the private privileged implementation directly'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.works_remove_photo(uuid,text)', 'EXECUTE'),
  'authenticated can call the controlled public RPC'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.works_remove_photo(uuid,text)', 'EXECUTE'),
  'anonymous users cannot call the controlled public RPC'
);
SELECT ok(
  pg_get_functiondef('private.obras_remover_foto_privileged(uuid,text)'::regprocedure) LIKE '%workspace_has_owner_access%' AND pg_get_functiondef('private.obras_remover_foto_privileged(uuid,text)'::regprocedure) LIKE '%Owner%',
  'RPC explicitly restricts removal to the workspace Owner'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='obras_fotos_storage_select'
      AND qual ILIKE '%removed_at IS NULL%'
  ),
  'Storage SELECT requires an active photo metadata row'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND cmd='DELETE' AND qual ILIKE '%obras-fotos%'
  ),
  'authenticated has no DELETE policy for the Works photo bucket'
);
SELECT is(
  (SELECT confdeltype::text FROM pg_constraint WHERE conrelid='public.obras_fotos'::regclass AND conname='obras_fotos_visita_id_fkey'),
  'r',
  'deleting a visit is restricted while photo metadata references it'
);
SELECT is(
  (SELECT confdeltype::text FROM pg_constraint WHERE conrelid='public.obras_fotos'::regclass AND conname='obras_fotos_ocorrencia_id_fkey'),
  'r',
  'deleting an occurrence is restricted while photo metadata references it'
);
SELECT is(
  (SELECT confdeltype::text FROM pg_constraint WHERE conrelid='public.obras_fotos'::regclass AND conname='obras_fotos_workspace_id_fkey'),
  'r',
  'deleting a workspace is restricted while photo metadata remains'
);
SELECT is(
  (SELECT confdeltype::text FROM pg_constraint WHERE conrelid='public.obras_ocorrencias'::regclass AND conname='obras_ocorrencias_visita_id_fkey'),
  'r',
  'deleting a visit cannot silently detach a linked occurrence'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid='public.obras_fotos'::regclass
      AND tgname='obras_fotos_historico'
      AND NOT tgisinternal
  ),
  'existing immutable history trigger remains attached to photo rows'
);

SELECT * FROM finish();
ROLLBACK;
