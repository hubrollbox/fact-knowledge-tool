-- Inspect evidence upload authorization preflight.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(8);

SELECT ok(
  to_regprocedure('public.inspect_can_upload_record_evidence(text,uuid)') IS NOT NULL,
  'RPC de preflight de upload existe'
);

SELECT ok(
  has_function_privilege('authenticated','public.inspect_can_upload_record_evidence(text,uuid)','EXECUTE'),
  'Apenas utilizadores autenticados podem invocar o preflight'
);

SELECT ok(
  NOT has_function_privilege('anon','public.inspect_can_upload_record_evidence(text,uuid)','EXECUTE'),
  'Utilizadores anónimos não podem invocar o preflight'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_proc p,
         LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) acl
    WHERE p.oid = 'public.inspect_can_upload_record_evidence(text,uuid)'::regprocedure
      AND acl.grantee = 0
      AND acl.privilege_type = 'EXECUTE'
  ),
  'PUBLIC não recebe EXECUTE no preflight'
);

SELECT ok(
  (SELECT prosecdef AND proconfig @> ARRAY['search_path=""']
   FROM pg_proc WHERE oid='public.inspect_can_upload_record_evidence(text,uuid)'::regprocedure),
  'RPC usa SECURITY DEFINER com search_path vazio'
);

SELECT ok(
  pg_get_functiondef('public.inspect_can_upload_record_evidence(text,uuid)'::regprocedure)
    LIKE '%private.inspect_can_access_record_evidence%'
  AND pg_get_functiondef('public.inspect_can_upload_record_evidence(text,uuid)'::regprocedure)
    LIKE '%auth.uid()%',
  'Preflight deriva o actor da sessão e delega no helper de autorização Inspect'
);

SELECT is(
  public.inspect_can_upload_record_evidence('monitoring','00000000-0000-4000-8000-000000000001'::uuid),
  false,
  'Sem sessão autenticada o preflight recusa o upload'
);

SELECT is(
  public.inspect_can_upload_record_evidence('unknown','00000000-0000-4000-8000-000000000001'::uuid),
  false,
  'Tipo de registo desconhecido é recusado'
);

SELECT * FROM finish();
ROLLBACK;
