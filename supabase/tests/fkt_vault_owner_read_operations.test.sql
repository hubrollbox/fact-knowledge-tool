CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(8);

SELECT has_function(
  'public',
  'fkt_vault_list_owner_documents',
  ARRAY['uuid', 'uuid'],
  'Owner document listing RPC exists'
);
SELECT has_function(
  'public',
  'fkt_vault_resolve_owner_download',
  ARRAY['uuid', 'uuid', 'uuid', 'uuid'],
  'Owner download resolver RPC exists'
);

SELECT ok(
  has_function_privilege('service_role', 'public.fkt_vault_list_owner_documents(uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_vault_list_owner_documents(uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_vault_list_owner_documents(uuid,uuid)', 'EXECUTE'),
  'Only service_role can invoke the document listing RPC'
);
SELECT ok(
  has_function_privilege('service_role', 'public.fkt_vault_resolve_owner_download(uuid,uuid,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_vault_resolve_owner_download(uuid,uuid,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_vault_resolve_owner_download(uuid,uuid,uuid,uuid)', 'EXECUTE'),
  'Only service_role can invoke the download resolver RPC'
);

SELECT ok(
  position('workspace_is_owner' in pg_get_functiondef(
    'public.fkt_vault_list_owner_documents(uuid,uuid)'::regprocedure
  )) > 0,
  'Document listing independently checks workspace ownership'
);
SELECT ok(
  position('workspace_is_owner' in pg_get_functiondef(
    'public.fkt_vault_resolve_owner_download(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'Download resolver independently checks workspace ownership'
);
SELECT ok(
  position('security_status' in pg_get_functiondef(
    'public.fkt_vault_list_owner_documents(uuid,uuid)'::regprocedure
  )) > 0
  AND position('clean' in pg_get_functiondef(
    'public.fkt_vault_list_owner_documents(uuid,uuid)'::regprocedure
  )) > 0,
  'Document listing only returns clean versions'
);
SELECT ok(
  position('document_downloaded' in pg_get_functiondef(
    'public.fkt_vault_resolve_owner_download(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0
  AND position('fkt-vault-quarantine' in pg_get_functiondef(
    'public.fkt_vault_resolve_owner_download(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'Download resolution audits access and rejects quarantine objects'
);

SELECT * FROM finish();
