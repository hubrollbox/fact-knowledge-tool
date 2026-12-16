BEGIN;

SELECT plan(1);

SELECT ok(
  position(
    '''dev''' IN lower(pg_get_functiondef('private.can_manage_workspace_module(uuid,text)'::regprocedure))
  ) = 0,
  'retired Dev slug is not allowed by the active workspace module provisioning helper'
);

SELECT * FROM finish();

ROLLBACK;
