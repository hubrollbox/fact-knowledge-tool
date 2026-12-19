-- FKT Cofre foundation: private schema, workspace integrity and deny-by-default.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(14);

SELECT has_table('private','fkt_documents','Canonical document table exists in private schema');
SELECT has_table('private','fkt_document_versions','Version table exists in private schema');
SELECT has_table('private','fkt_document_events','Append-only event table exists in private schema');

SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='private.fkt_documents'::regclass),'Documents have RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='private.fkt_document_versions'::regclass),'Versions have RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='private.fkt_document_events'::regclass),'Events have RLS enabled');

SELECT ok(
  NOT has_table_privilege('anon','private.fkt_documents','SELECT')
  AND NOT has_table_privilege('authenticated','private.fkt_documents','SELECT')
  AND NOT has_table_privilege('service_role','private.fkt_documents','SELECT'),
  'No client or service role can read canonical documents directly'
);
SELECT ok(
  NOT has_table_privilege('anon','private.fkt_document_versions','SELECT')
  AND NOT has_table_privilege('authenticated','private.fkt_document_versions','SELECT')
  AND NOT has_table_privilege('service_role','private.fkt_document_versions','SELECT'),
  'No client or service role can read document versions directly'
);
SELECT ok(
  NOT has_table_privilege('anon','private.fkt_document_events','SELECT')
  AND NOT has_table_privilege('authenticated','private.fkt_document_events','SELECT')
  AND NOT has_table_privilege('service_role','private.fkt_document_events','SELECT'),
  'No client or service role can read document events directly'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='private.fkt_document_versions'::regclass
    AND conname='fkt_document_versions_document_workspace_fk'),
  'Version-to-document relationship enforces the same workspace'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='private.fkt_document_events'::regclass
    AND conname='fkt_document_events_document_workspace_fk'),
  'Event-to-document relationship enforces the same workspace'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='private.fkt_document_events'::regclass
    AND conname='fkt_document_events_version_workspace_fk'),
  'Event-to-version relationship enforces the same workspace'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='private.fkt_document_events'::regclass
    AND tgname='fkt_document_events_append_only' AND NOT tgisinternal),
  'Document event history has an append-only trigger'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='private.fkt_document_versions'::regclass
    AND conname='fkt_document_versions_storage_object_unique'),
  'A Storage object cannot be registered as two document versions'
);

SELECT * FROM finish();
