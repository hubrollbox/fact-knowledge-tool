-- Core concrete record reads are audited but do not count as functional activity.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(8);

SELECT has_function('public','fkt_core_read_record',ARRAY['text','uuid'],
  'A concrete Core record read RPC exists');

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='public.fkt_core_read_record(text,uuid)'::regprocedure),
  'The read RPC runs in a controlled server-side context'
);

SELECT ok(
  has_function_privilege('authenticated','public.fkt_core_read_record(text,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_core_read_record(text,uuid)','EXECUTE')
  AND NOT EXISTS (
    SELECT 1
    FROM pg_proc p,
         LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) acl
    WHERE p.oid='public.fkt_core_read_record(text,uuid)'::regprocedure
      AND acl.grantee=0
      AND acl.privilege_type='EXECUTE'
  ),
  'Only authenticated users can call the read RPC'
);

SELECT ok(
  position('private.workspace_can_read' in pg_get_functiondef('public.fkt_core_read_record(text,uuid)'::regprocedure)) > 0,
  'The read RPC enforces workspace access before returning data'
);

SELECT ok(
  position('workspace_core_read_events' in pg_get_functiondef('public.fkt_core_read_record(text,uuid)'::regprocedure)) > 0
  AND position('workspace_core_activity_state' in pg_get_functiondef('public.fkt_core_read_record(text,uuid)'::regprocedure)) = 0
  AND position('last_functional_activity_at' in pg_get_functiondef('public.fkt_core_read_record(text,uuid)'::regprocedure)) = 0,
  'A successful concrete read is audited but does not refresh functional activity'
);

SELECT ok(
  position('core_entities' in pg_get_functiondef('public.fkt_core_read_record(text,uuid)'::regprocedure)) > 0
  AND position('core_projects' in pg_get_functiondef('public.fkt_core_read_record(text,uuid)'::regprocedure)) > 0
  AND position('core_subjects' in pg_get_functiondef('public.fkt_core_read_record(text,uuid)'::regprocedure)) > 0
  AND position('core_tasks' in pg_get_functiondef('public.fkt_core_read_record(text,uuid)'::regprocedure)) > 0,
  'The RPC supports the four concrete Core record types'
);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='private.workspace_core_read_events'::regclass)
  AND NOT has_table_privilege('authenticated','private.workspace_core_read_events','SELECT'),
  'Read event history is private and inaccessible to clients'
);

SELECT ok(
  to_regprocedure('public.fkt_core_record_document_view(uuid,uuid)') IS NULL,
  'The obsolete client-callable Cofre activity marker remains removed'
);

SELECT * FROM finish();
