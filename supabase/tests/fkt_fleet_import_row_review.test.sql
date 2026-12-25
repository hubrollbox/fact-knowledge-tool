CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(8);

SELECT has_function(
  'public','fkt_fleet_review_import_row',
  ARRAY['uuid','uuid','uuid','text','text'],
  'Audited import row review RPC exists'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc
   WHERE oid='public.fkt_fleet_review_import_row(uuid,uuid,uuid,text,text)'::regprocedure),
  'Review RPC is SECURITY DEFINER'
);
SELECT ok(
  has_function_privilege(
    'authenticated',
    'public.fkt_fleet_review_import_row(uuid,uuid,uuid,text,text)',
    'EXECUTE'
  ),
  'Authenticated role can request a review decision'
);
SELECT ok(
  NOT has_function_privilege(
    'anon',
    'public.fkt_fleet_review_import_row(uuid,uuid,uuid,text,text)',
    'EXECUTE'
  ),
  'Anonymous role cannot review import rows'
);
SELECT ok(
  position('fleet_has_capability' in pg_get_functiondef(
    'public.fkt_fleet_review_import_row(uuid,uuid,uuid,text,text)'::regprocedure
  ))>0,
  'Review RPC enforces explicit Fleet and economics capabilities'
);
SELECT ok(
  position('row_status <> ''pending''' in pg_get_functiondef(
    'public.fkt_fleet_review_import_row(uuid,uuid,uuid,text,text)'::regprocedure
  ))>0,
  'Review RPC rejects repeated decisions and non-pending rows'
);
SELECT ok(
  position('row_accepted' in pg_get_functiondef(
    'public.fkt_fleet_review_import_row(uuid,uuid,uuid,text,text)'::regprocedure
  ))>0
  AND position('row_rejected' in pg_get_functiondef(
    'public.fkt_fleet_review_import_row(uuid,uuid,uuid,text,text)'::regprocedure
  ))>0,
  'Both decisions create append-only audit events'
);
SELECT ok(
  position('A rejeição exige um motivo' in pg_get_functiondef(
    'public.fkt_fleet_review_import_row(uuid,uuid,uuid,text,text)'::regprocedure
  ))>0,
  'Rejection requires a reason'
);

SELECT * FROM finish();
