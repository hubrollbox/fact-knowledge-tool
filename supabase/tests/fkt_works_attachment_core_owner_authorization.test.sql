-- Regression guard for the Core role contract in Works attachment authorization.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(1);

SELECT ok(
  position('wm.role = ''editor''' IN pg_get_functiondef(
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  )) > 0
  AND position('wm.role IN (''owner''' IN pg_get_functiondef(
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  )) = 0
  AND position('__legacy_admin_disabled__' IN pg_get_functiondef(
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  )) = 0,
  'Works attachment RPC accepts only the real workspace owner, Global Admin or an Editor membership'
);

SELECT * FROM finish();
ROLLBACK;
