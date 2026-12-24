CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(15);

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

SELECT has_function(
  'public',
  'fkt_vault_record_owner_download',
  ARRAY['uuid', 'uuid', 'uuid', 'uuid'],
  'Owner download audit RPC exists'
);
SELECT ok(
  has_function_privilege('service_role', 'public.fkt_vault_record_owner_download(uuid,uuid,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_vault_record_owner_download(uuid,uuid,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_vault_record_owner_download(uuid,uuid,uuid,uuid)', 'EXECUTE'),
  'Only service_role can invoke the download audit RPC'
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
  position('fkt-vault-quarantine' in pg_get_functiondef(
    'public.fkt_vault_resolve_owner_download(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0
  AND position('storage.buckets' in pg_get_functiondef(
    'public.fkt_vault_resolve_owner_download(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'Download resolution rejects quarantine and public buckets'
);
SELECT ok(
  position('v.security_status = ''clean''' in pg_get_functiondef(
    'public.fkt_vault_list_owner_documents(uuid,uuid)'::regprocedure
  )) > 0
  AND position('AND dv.security_status = ''clean''' in pg_get_functiondef(
    'public.fkt_vault_list_owner_documents(uuid,uuid)'::regprocedure
  )) = 0,
  'Listing hides a document when its latest version is not clean instead of falling back to an older clean version'
);
SELECT ok(
  position('document_downloaded' in pg_get_functiondef(
    'public.fkt_vault_record_owner_download(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'Successful download audit is recorded by a separate server-only RPC'
);

SELECT ok(
  position('storage.buckets' in pg_get_functiondef(
    'public.fkt_vault_list_owner_documents(uuid,uuid)'::regprocedure
  )) > 0
  AND position('fkt-vault-quarantine' in pg_get_functiondef(
    'public.fkt_vault_list_owner_documents(uuid,uuid)'::regprocedure
  )) > 0,
  'Listing excludes quarantine and public storage buckets'
);
SELECT ok(
  position('latest.version_number' in pg_get_functiondef(
    'public.fkt_vault_resolve_owner_download(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'Download resolver only resolves the latest document version'
);
SELECT ok(
  position('latest.version_number' in pg_get_functiondef(
    'public.fkt_vault_record_owner_download(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'Download audit only records the latest document version'
);

SELECT * FROM finish();
