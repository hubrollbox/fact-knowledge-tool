-- Verify Inspect privileged helpers use an empty search_path without
-- changing their intended EXECUTE grants.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

SELECT plan(9);

SELECT ok(
  (SELECT p.proconfig @> ARRAY['search_path=""']
   FROM pg_proc p
   WHERE p.oid = 'private.inspect_can_manage_establishment_membership(uuid,uuid,uuid,text,text)'::regprocedure),
  'membership authorization helper has an empty search_path'
);

SELECT ok(
  (SELECT p.proconfig @> ARRAY['search_path=""']
   FROM pg_proc p
   WHERE p.oid = 'private.inspect_can_read_establishment_history(uuid,uuid)'::regprocedure),
  'historical read helper has an empty search_path'
);

SELECT ok(
  (SELECT p.proconfig @> ARRAY['search_path=""']
   FROM pg_proc p
   WHERE p.oid = 'private.inspect_has_active_establishment_role(uuid,uuid,text[])'::regprocedure),
  'active establishment role helper has an empty search_path'
);

SELECT ok(
  has_function_privilege('authenticated', 'private.inspect_can_manage_establishment_membership(uuid,uuid,uuid,text,text)', 'EXECUTE'),
  'authenticated retains required membership helper execution'
);

SELECT ok(
  has_function_privilege('authenticated', 'private.inspect_can_read_establishment_history(uuid,uuid)', 'EXECUTE'),
  'authenticated retains required history helper execution'
);

SELECT ok(
  has_function_privilege('authenticated', 'private.inspect_has_active_establishment_role(uuid,uuid,text[])', 'EXECUTE'),
  'authenticated retains required role helper execution'
);

SELECT ok(
  NOT has_function_privilege('anon', 'private.inspect_can_manage_establishment_membership(uuid,uuid,uuid,text,text)', 'EXECUTE'),
  'anon cannot execute membership helper'
);

SELECT ok(
  NOT has_function_privilege('anon', 'private.inspect_can_read_establishment_history(uuid,uuid)', 'EXECUTE'),
  'anon cannot execute history helper'
);

SELECT ok(
  NOT has_function_privilege('anon', 'private.inspect_has_active_establishment_role(uuid,uuid,text[])', 'EXECUTE'),
  'anon cannot execute role helper'
);

SELECT * FROM finish();
ROLLBACK;
