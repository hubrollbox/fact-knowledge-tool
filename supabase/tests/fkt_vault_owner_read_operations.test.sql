CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(20);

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
  position('fkt_vault_actor_is_workspace_owner' in pg_get_functiondef(
    'public.fkt_vault_list_owner_documents(uuid,uuid)'::regprocedure
  )) > 0,
  'Document listing independently checks workspace ownership'
);

SELECT ok(
  position('public.fkt_global_admins' in pg_get_functiondef(
    'private.fkt_vault_actor_is_workspace_owner(uuid,uuid)'::regprocedure
  )) > 0,
  'Global Admin receives the documented Owner-equivalent Core read access'
);
SELECT ok(
  position('fkt_vault_actor_is_workspace_owner' in pg_get_functiondef(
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
  position('latest.security_status' in pg_get_functiondef(
    'public.fkt_vault_list_owner_documents(uuid,uuid)'::regprocedure
  )) > 0
  AND position('v.security_status = ''clean''' in pg_get_functiondef(
    'public.fkt_vault_list_owner_documents(uuid,uuid)'::regprocedure
  )) > 0,
  'Listing requires the current version and each exposed historical version to be clean'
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
  position('v.id=_version_id' in regexp_replace(pg_get_functiondef(
    'public.fkt_vault_resolve_owner_download(uuid,uuid,uuid,uuid)'::regprocedure
  ), '[[:space:]]+', '', 'g')) > 0
  AND position('latest.version_number' in pg_get_functiondef(
    'public.fkt_vault_resolve_owner_download(uuid,uuid,uuid,uuid)'::regprocedure
  )) = 0,
  'Download resolver accepts any clean historical version'
);
SELECT ok(
  position('v.id=_version_id' in regexp_replace(pg_get_functiondef(
    'public.fkt_vault_record_owner_download(uuid,uuid,uuid,uuid)'::regprocedure
  ), '[[:space:]]+', '', 'g')) > 0
  AND position('latest.version_number' in pg_get_functiondef(
    'public.fkt_vault_record_owner_download(uuid,uuid,uuid,uuid)'::regprocedure
  )) = 0,
  'Download audit accepts any clean historical version'
);

SELECT has_function(
  'public',
  'fkt_vault_resolve_owner_download_integrity',
  ARRAY['uuid', 'uuid', 'uuid', 'uuid'],
  'Integrity-aware Owner download resolver RPC exists'
);
SELECT ok(
  has_function_privilege('service_role', 'public.fkt_vault_resolve_owner_download_integrity(uuid,uuid,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_vault_resolve_owner_download_integrity(uuid,uuid,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_vault_resolve_owner_download_integrity(uuid,uuid,uuid,uuid)', 'EXECUTE'),
  'Only service_role can invoke the integrity-aware download resolver'
);
SELECT ok(
  position('fkt_vault_actor_is_workspace_owner' in pg_get_functiondef(
    'public.fkt_vault_resolve_owner_download_integrity(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0
  AND position('security_status = ''clean''' in pg_get_functiondef(
    'public.fkt_vault_resolve_owner_download_integrity(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'Integrity-aware resolver enforces Owner access and clean scan status'
);
SELECT ok(
  position('checksum_sha256' in pg_get_functiondef(
    'public.fkt_vault_resolve_owner_download_integrity(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0
  AND position('scan_sha256' in pg_get_functiondef(
    'public.fkt_vault_resolve_owner_download_integrity(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0
  AND position('storage.buckets' in pg_get_functiondef(
    'public.fkt_vault_resolve_owner_download_integrity(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'Resolver returns both SHA-256 values and excludes public/quarantine storage'
);

SELECT * FROM finish();
