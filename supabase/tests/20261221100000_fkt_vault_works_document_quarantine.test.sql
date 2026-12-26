BEGIN;
SELECT plan(8);

SELECT ok(to_regprocedure('public.fkt_vault_can_upload_works_document(uuid,uuid)') IS NOT NULL,
  'Works document upload authorization preflight exists');
SELECT ok(has_function_privilege('authenticated','public.fkt_vault_can_upload_works_document(uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_vault_can_upload_works_document(uuid,uuid)','EXECUTE'),
  'Only authenticated users can invoke Works document upload authorization preflight');
SELECT has_table('private', 'fkt_works_document_uploads', 'Works quarantine upload context exists');
SELECT has_function(
  'public',
  'fkt_vault_register_works_document_quarantine_upload',
  ARRAY['uuid','uuid','uuid','uuid','uuid','text','text','text','text','text','text','text','date','text','text','uuid','uuid','text','bigint','text','uuid'],
  'Works quarantine registration RPC exists'
);
SELECT has_function(
  'public',
  'fkt_vault_finish_works_document_scan',
  ARRAY['uuid','uuid','text','text','text','text','text','text'],
  'Works scan finalization RPC exists'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'private.fkt_works_document_uploads', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'private.fkt_works_document_uploads', 'INSERT'),
  'Authenticated clients cannot access private upload context'
);
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.fkt_vault_register_works_document_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,text,text,text,text,date,text,text,uuid,uuid,text,bigint,text,uuid)', 'EXECUTE'),
  'Authenticated clients cannot register quarantine uploads directly'
);
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.fkt_vault_finish_works_document_scan(uuid,uuid,text,text,text,text,text,text)', 'EXECUTE'),
  'Authenticated clients cannot finalize scanner results directly'
);

SELECT * FROM finish();
ROLLBACK;
