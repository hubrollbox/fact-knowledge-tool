-- FKT Perito phase 10: private evidence bucket, Storage policies and metadata RPC.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(13);

SELECT ok(
  EXISTS (SELECT 1 FROM storage.buckets WHERE id='fkt-perito-evidence' AND public=false),
  'Evidence bucket exists and is private'
);
SELECT ok(
  (SELECT file_size_limit=10485760 FROM storage.buckets WHERE id='fkt-perito-evidence'),
  'Evidence bucket enforces a 10 MiB file limit'
);
SELECT ok(
  (SELECT allowed_mime_types=ARRAY['image/jpeg','image/png','image/webp','application/pdf']::text[]
   FROM storage.buckets WHERE id='fkt-perito-evidence'),
  'Evidence bucket allows only JPEG, PNG, WebP and PDF'
);
SELECT ok(
  to_regprocedure('public.perito_register_evidence(uuid,uuid,text,text,text,timestamptz,text)') IS NOT NULL,
  'Controlled evidence metadata RPC exists'
);
SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_register_evidence(uuid,uuid,text,text,text,timestamptz,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_register_evidence(uuid,uuid,text,text,text,timestamptz,text)'::regprocedure),
  'Public wrapper is SECURITY INVOKER and private operation is SECURITY DEFINER'
);
SELECT ok(
  has_function_privilege('authenticated','public.perito_register_evidence(uuid,uuid,text,text,text,timestamptz,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_register_evidence(uuid,uuid,text,text,text,timestamptz,text)','EXECUTE'),
  'Only authenticated users can invoke the guarded metadata RPC'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='FKT Perito evidence upload' AND cmd='INSERT')
  AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='FKT Perito evidence read' AND cmd='SELECT'),
  'Storage has dedicated INSERT and SELECT policies'
);
SELECT ok(
  NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname ILIKE 'FKT Perito evidence%' AND cmd IN ('UPDATE','ALL'))
  AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='FKT Perito evidence cleanup' AND cmd='DELETE'),
  'Storage has no update policy and has a dedicated cleanup-only delete policy'
);
SELECT ok(
  (SELECT qual ILIKE '%workspace_can_write%' AND qual ILIKE '%perito_evidence%'
   FROM pg_policies
   WHERE schemaname='storage' AND tablename='objects'
     AND policyname='FKT Perito evidence cleanup' AND cmd='DELETE'),
  'Cleanup policy is scoped to writable workspaces and unregistered evidence objects'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.perito_evidence','INSERT')
  AND has_table_privilege('authenticated','public.perito_evidence','SELECT'),
  'Evidence metadata is readable but not directly insertable'
);
SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc
   WHERE oid='private.perito_register_evidence(uuid,uuid,text,text,text,timestamptz,text)'::regprocedure),
  'Private metadata RPC fixes search_path'
);
SELECT is(
  (SELECT count(*)::integer FROM private.perito_storage_path_parts('bad/path/name.jpg')),
  0,
  'Storage path parser rejects malformed workspace and observation identifiers'
);
SELECT is(
  (SELECT count(*)::integer FROM private.perito_storage_path_parts(
    'b6700000-0000-4000-8000-000000000001/c6700000-0000-4000-8000-000000000001/photo-1.jpg'
  )),
  1,
  'Storage path parser accepts the expected workspace/observation/file structure'
);

SELECT * FROM finish();
ROLLBACK;
