BEGIN;
SELECT plan(8);

SELECT ok(
  to_regprocedure('public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid)') IS NOT NULL,
  'Lex document read resolver exists'
);
SELECT ok(
  to_regprocedure('public.fkt_vault_record_lex_download(uuid,uuid,uuid,uuid)') IS NOT NULL,
  'Lex document download audit RPC exists'
);
SELECT ok(
  has_function_privilege('service_role','public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid)','EXECUTE'),
  'Lex resolver is service-role only'
);
SELECT ok(
  has_function_privilege('service_role','public.fkt_vault_record_lex_download(uuid,uuid,uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.fkt_vault_record_lex_download(uuid,uuid,uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_vault_record_lex_download(uuid,uuid,uuid,uuid)','EXECUTE'),
  'Lex audit RPC is service-role only'
);
SELECT ok(
  position('private.workspace_can_read' in pg_get_functiondef(
    'public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'Lex resolver checks workspace read authorization'
);
SELECT ok(
  position('private.workspace_module_is_active' in pg_get_functiondef(
    'public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'Lex resolver requires active Jurídico module'
);
SELECT ok(
  position('v.security_status = ''clean''' in pg_get_functiondef(
    'public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0
  AND position('v.scan_sha256 = v.checksum_sha256' in pg_get_functiondef(
    'public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'Lex resolver requires clean status and matching scan digest'
);
SELECT ok(
  position('document_downloaded' in pg_get_functiondef(
    'public.fkt_vault_record_lex_download(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'Successful Lex download is audited'
);

SELECT * FROM finish();
ROLLBACK;
