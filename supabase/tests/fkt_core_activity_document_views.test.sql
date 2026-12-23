-- FKT Core activity: authorised successful Cofre document opens.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(7);

SELECT has_function('public','fkt_core_record_document_view',ARRAY['uuid','uuid'],
  'A document-view activity RPC exists');

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='public.fkt_core_record_document_view(uuid,uuid)'::regprocedure),
  'The RPC uses a controlled server-side execution context'
);

SELECT ok(
  has_function_privilege('authenticated','public.fkt_core_record_document_view(uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_core_record_document_view(uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('PUBLIC','public.fkt_core_record_document_view(uuid,uuid)','EXECUTE'),
  'Only authenticated users can invoke the document-view RPC'
);

SELECT ok(
  position('private.workspace_can_read' in pg_get_functiondef('public.fkt_core_record_document_view(uuid,uuid)'::regprocedure)) > 0,
  'The RPC validates access to the document workspace'
);

SELECT ok(
  position('security_status = ''clean''' in pg_get_functiondef('public.fkt_core_record_document_view(uuid,uuid)'::regprocedure)) > 0
  AND position('archived_at IS NULL' in pg_get_functiondef('public.fkt_core_record_document_view(uuid,uuid)'::regprocedure)) > 0,
  'Only active documents with a clean version count as opened'
);

SELECT ok(
  position('document_viewed' in pg_get_functiondef('public.fkt_core_record_document_view(uuid,uuid)'::regprocedure)) > 0,
  'A successful document open is recorded in the append-only Cofre history'
);

SELECT ok(
  position('last_functional_activity_at' in pg_get_functiondef('public.fkt_core_record_document_view(uuid,uuid)'::regprocedure)) > 0
  AND position('private.is_fkt_global_admin()' in pg_get_functiondef('public.fkt_core_record_document_view(uuid,uuid)'::regprocedure)) > 0,
  'Customer activity is refreshed without counting Global Admin inspection'
);

SELECT * FROM finish();
