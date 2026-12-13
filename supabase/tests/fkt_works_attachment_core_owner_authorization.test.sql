-- Regression guard for the Core role contract in both Works attachment gates.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(3);

-- Emit the effective definitions in CI so a structural mismatch is diagnosable.
SELECT diag('RPC definition: ' || pg_get_functiondef(
  'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
));
SELECT diag('Attachment guard definition: ' || pg_get_functiondef(
  'private.works_assert_active_attachment_write(uuid)'::regprocedure
));

SELECT ok(
  position('wm.role = ''editor''' IN pg_get_functiondef(
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  )) > 0
  AND position('wm.role IN (''owner''' IN pg_get_functiondef(
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  )) = 0
  AND position('__legacy_admin_disabled__' IN pg_get_functiondef(
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  )) = 0
  AND position('wm.role IN (''owner'', ''admin''' IN pg_get_functiondef(
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  )) = 0,
  'Attachment RPC authorizes the real workspace owner, Global Admin or Editor only'
);

SELECT ok(
  position('wm.role = ''editor''' IN pg_get_functiondef(
    'private.works_assert_active_attachment_write(uuid)'::regprocedure
  )) > 0
  AND position('wm.role IN (''owner''' IN pg_get_functiondef(
    'private.works_assert_active_attachment_write(uuid)'::regprocedure
  )) = 0,
  'Attachment trigger guard authorizes the real workspace owner, Global Admin or Editor only'
);

SELECT ok(
  position('FROM public.fkt_global_admins' IN pg_get_functiondef(
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  )) > 0
  AND position('wm.role = ''editor''' IN pg_get_functiondef(
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  )) > 0
  AND position('wm.role IN (''owner'', ''admin''' IN pg_get_functiondef(
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  )) = 0,
  'Attachment RPC explicitly authorizes Global Admin and Editor without legacy workspace roles'
);

SELECT * FROM finish();
ROLLBACK;
