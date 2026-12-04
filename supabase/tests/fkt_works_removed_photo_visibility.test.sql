-- FKT Works: removed photo metadata and Storage objects are not readable.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(4);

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

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'obras_fotos_storage_select'
      AND cmd = 'SELECT'
      AND roles @> ARRAY['authenticated'::name]
      AND qual ILIKE '%bucket_id = ''obras-fotos''%'
      AND qual ILIKE '%storage_path%'
      AND qual ILIKE '%objects.name%'
      AND qual ILIKE '%f.removed_at IS NULL%'
      AND qual ILIKE '%private.obras_can_read%'
  ),
  'Storage SELECT requires a matching active photo metadata row and workspace read permission'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND cmd = 'SELECT'
      AND (roles @> ARRAY['authenticated'::name] OR roles @> ARRAY['public'::name])
      AND policyname <> 'obras_fotos_storage_select'
      AND qual ILIKE '%obras-fotos%'
  ),
  'no additional permissive Storage SELECT policy bypasses the photo visibility rule'
);

SELECT * FROM finish();
ROLLBACK;
