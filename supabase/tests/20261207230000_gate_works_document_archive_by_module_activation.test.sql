-- Regression: Works archive access requires both workspace membership and
-- an active Works module. Fixtures are rolled back; no production data is used.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a7300000-0000-4000-8000-000000000001','authenticated','authenticated','works-docs-active@example.test','{}'::jsonb,now(),now()),
 ('a7300000-0000-4000-8000-000000000002','authenticated','authenticated','works-docs-inactive@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b7300000-0000-4000-8000-000000000001','a7300000-0000-4000-8000-000000000001','obras','Works documents active'),
 ('b7300000-0000-4000-8000-000000000002','a7300000-0000-4000-8000-000000000002','obras','Works documents inactive');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b7300000-0000-4000-8000-000000000001','obras',true,'a7300000-0000-4000-8000-000000000001'),
 ('b7300000-0000-4000-8000-000000000002','obras',false,'a7300000-0000-4000-8000-000000000002');

INSERT INTO public.obras (id,workspace_id,nome)
VALUES
 ('c7300000-0000-4000-8000-000000000001','b7300000-0000-4000-8000-000000000001','Obra activa'),
 ('c7300000-0000-4000-8000-000000000002','b7300000-0000-4000-8000-000000000002','Obra inactiva');

INSERT INTO public.obras_visitas (id,obra_id,workspace_id,data_visita)
VALUES
 ('d7300000-0000-4000-8000-000000000001','c7300000-0000-4000-8000-000000000001','b7300000-0000-4000-8000-000000000001',current_date),
 ('d7300000-0000-4000-8000-000000000002','c7300000-0000-4000-8000-000000000002','b7300000-0000-4000-8000-000000000002',current_date);

INSERT INTO public.obras_documentos (id,workspace_id,obra_id,titulo,created_by)
VALUES
 ('e7300000-0000-4000-8000-000000000001','b7300000-0000-4000-8000-000000000001','c7300000-0000-4000-8000-000000000001','Documento activo','a7300000-0000-4000-8000-000000000001'),
 ('e7300000-0000-4000-8000-000000000002','b7300000-0000-4000-8000-000000000002','c7300000-0000-4000-8000-000000000002','Documento inactivo','a7300000-0000-4000-8000-000000000002');

INSERT INTO public.obras_documento_versoes
 (id,documento_id,workspace_id,obra_id,numero_versao,storage_path,nome_ficheiro,mime_type,tamanho_bytes,uploaded_by)
VALUES
 ('f7300000-0000-4000-8000-000000000001','e7300000-0000-4000-8000-000000000001','b7300000-0000-4000-8000-000000000001','c7300000-0000-4000-8000-000000000001',1,'b7300000-0000-4000-8000-000000000001/c7300000-0000-4000-8000-000000000001/active.pdf','active.pdf','application/pdf',128,'a7300000-0000-4000-8000-000000000001'),
 ('f7300000-0000-4000-8000-000000000002','e7300000-0000-4000-8000-000000000002','b7300000-0000-4000-8000-000000000002','c7300000-0000-4000-8000-000000000002',1,'b7300000-0000-4000-8000-000000000002/c7300000-0000-4000-8000-000000000002/inactive.pdf','inactive.pdf','application/pdf',128,'a7300000-0000-4000-8000-000000000002');

INSERT INTO public.obras_documentos_ligacoes
 (id,documento_id,workspace_id,obra_id,visita_id,created_by)
VALUES
 ('97300000-0000-4000-8000-000000000001','e7300000-0000-4000-8000-000000000001','b7300000-0000-4000-8000-000000000001','c7300000-0000-4000-8000-000000000001','d7300000-0000-4000-8000-000000000001','a7300000-0000-4000-8000-000000000001'),
 ('97300000-0000-4000-8000-000000000002','e7300000-0000-4000-8000-000000000002','b7300000-0000-4000-8000-000000000002','c7300000-0000-4000-8000-000000000002','d7300000-0000-4000-8000-000000000002','a7300000-0000-4000-8000-000000000002');

SELECT plan(14);

SELECT ok(
  position('_module_slug' in pg_get_functiondef('private.workspace_module_is_active(uuid,text)'::regprocedure)) > 0
  AND position('is_active' in pg_get_functiondef('private.workspace_module_is_active(uuid,text)'::regprocedure)) > 0
  AND position('obras' in pg_get_functiondef('private.workspace_module_is_active(uuid,text)'::regprocedure)) = 0,
  'Module activation predicate is reusable and does not hard-code Works'
);

SELECT ok(
  has_function_privilege('authenticated','private.workspace_module_is_active(uuid,text)','EXECUTE')
  AND NOT has_function_privilege('anon','private.workspace_module_is_active(uuid,text)','EXECUTE'),
  'Only authenticated sessions can execute the private module activation predicate'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000001',true);
SELECT ok(
  private.workspace_module_is_active('b7300000-0000-4000-8000-000000000001','obras'),
  'Active Works module is recognised'
);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_documentos WHERE workspace_id='b7300000-0000-4000-8000-000000000001'),
  1,
  'Workspace owner can read archive documents while Works is active'
);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_documento_versoes WHERE workspace_id='b7300000-0000-4000-8000-000000000001'),
  1,
  'Workspace owner can read document versions while Works is active'
);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_documentos_ligacoes WHERE workspace_id='b7300000-0000-4000-8000-000000000001'),
  1,
  'Workspace owner can read document links while Works is active'
);
SELECT throws_ok(
 $test$INSERT INTO public.obras_documentos (workspace_id,obra_id,titulo)
   VALUES ('b7300000-0000-4000-8000-000000000001','c7300000-0000-4000-8000-000000000001','Novo documento activo')$test$,
 '42501', NULL,
 'Workspace owner cannot bypass quarantine by inserting archive documents directly, even while Works is active'
);

SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000002',true);
SELECT ok(
  NOT private.workspace_module_is_active('b7300000-0000-4000-8000-000000000002','obras'),
  'Inactive Works module is recognised'
);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_documentos WHERE workspace_id='b7300000-0000-4000-8000-000000000002'),
  0,
  'Workspace owner cannot read archive documents while Works is inactive'
);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_documento_versoes WHERE workspace_id='b7300000-0000-4000-8000-000000000002'),
  0,
  'Workspace owner cannot read document versions while Works is inactive'
);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_documentos_ligacoes WHERE workspace_id='b7300000-0000-4000-8000-000000000002'),
  0,
  'Workspace owner cannot read document links while Works is inactive'
);
SELECT throws_ok(
 $test$INSERT INTO public.obras_documentos (workspace_id,obra_id,titulo)
   VALUES ('b7300000-0000-4000-8000-000000000002','c7300000-0000-4000-8000-000000000002','Novo documento inactivo')$test$,
 '42501', NULL,
 'Workspace owner cannot create archive documents while Works is inactive'
);

RESET ROLE;
SELECT ok(
  position('obras_can_read' in coalesce((SELECT qual FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='obras_documentos_storage_select'),'')) > 0
  AND position('obras_documento_versoes' in coalesce((SELECT qual FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='obras_documentos_storage_select'),'')) > 0
  AND position('false' in coalesce((SELECT with_check FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='obras_documentos_storage_insert'),'')) > 0,
  'Document Storage reads enforce active Works and direct authenticated uploads are disabled'
);
SELECT ok(
  position('workspace_module_is_active' in coalesce((SELECT qual FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='obras_acao_anexos_storage_select'),'')) > 0,
  'Works action attachment downloads enforce active Works'
);

SELECT * FROM finish();
ROLLBACK;
