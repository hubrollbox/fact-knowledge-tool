-- FKT Works: removed photo metadata is excluded by the table RLS policy.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(2);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'obras_fotos'
      AND policyname = 'obras_fotos_select'
      AND cmd = 'SELECT'
      AND roles @> ARRAY['authenticated'::name]
      AND qual ILIKE '%removed_at IS NULL%'
      AND qual ILIKE '%private.obras_can_read%'
  ),
  'authenticated SELECT requires an active photo and workspace read permission'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'obras_fotos'
      AND cmd = 'SELECT'
      AND (roles @> ARRAY['authenticated'::name] OR roles @> ARRAY['public'::name])
  ),
  1,
  'no additional permissive SELECT policy can bypass the removed-photo restriction'
);

SELECT * FROM finish();
ROLLBACK;
