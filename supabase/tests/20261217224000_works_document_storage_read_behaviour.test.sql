-- Issue #42: exercise document Storage SELECT under authenticated workspace owners.
-- Only registered version paths in the actor's own workspace may be read.
-- Fixtures are local-test-only and rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a8400000-0000-4000-8000-000000000001','authenticated','authenticated','works-storage-owner-a@example.test','{}'::jsonb,now(),now()),
 ('a8400000-0000-4000-8000-000000000002','authenticated','authenticated','works-storage-owner-b@example.test','{}'::jsonb,now(),now());

UPDATE public.fkt_account_approvals
SET status='approved', reviewed_at=clock_timestamp(), reviewed_by=user_id,
    review_note='Aprovação da fixture pgTAP'
WHERE status='pending'
  AND user_id IN (
    'a8400000-0000-4000-8000-000000000001',
    'a8400000-0000-4000-8000-000000000002'
  );

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b8400000-0000-4000-8000-000000000001','a8400000-0000-4000-8000-000000000001','obras','Storage read workspace A'),
 ('b8400000-0000-4000-8000-000000000002','a8400000-0000-4000-8000-000000000002','obras','Storage read workspace B');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b8400000-0000-4000-8000-000000000001','obras',true,'a8400000-0000-4000-8000-000000000001'),
 ('b8400000-0000-4000-8000-000000000002','obras',true,'a8400000-0000-4000-8000-000000000002');

INSERT INTO public.obras (id,workspace_id,nome)
VALUES
 ('c8400000-0000-4000-8000-000000000001','b8400000-0000-4000-8000-000000000001','Obra A'),
 ('c8400000-0000-4000-8000-000000000002','b8400000-0000-4000-8000-000000000002','Obra B');

INSERT INTO public.obras_documentos (id,workspace_id,obra_id,titulo,created_by)
VALUES
 ('d8400000-0000-4000-8000-000000000001','b8400000-0000-4000-8000-000000000001','c8400000-0000-4000-8000-000000000001','Documento A','a8400000-0000-4000-8000-000000000001'),
 ('d8400000-0000-4000-8000-000000000002','b8400000-0000-4000-8000-000000000002','c8400000-0000-4000-8000-000000000002','Documento B','a8400000-0000-4000-8000-000000000002');

INSERT INTO public.obras_documento_versoes
 (id,documento_id,workspace_id,obra_id,numero_versao,storage_path,nome_ficheiro,mime_type,tamanho_bytes,uploaded_by)
VALUES
 ('e8400000-0000-4000-8000-000000000001','d8400000-0000-4000-8000-000000000001','b8400000-0000-4000-8000-000000000001','c8400000-0000-4000-8000-000000000001',1,'b8400000-0000-4000-8000-000000000001/c8400000-0000-4000-8000-000000000001/registered-a.pdf','registered-a.pdf','application/pdf',128,'a8400000-0000-4000-8000-000000000001'),
 ('e8400000-0000-4000-8000-000000000002','d8400000-0000-4000-8000-000000000002','b8400000-0000-4000-8000-000000000002','c8400000-0000-4000-8000-000000000002',1,'b8400000-0000-4000-8000-000000000002/c8400000-0000-4000-8000-000000000002/registered-b.pdf','registered-b.pdf','application/pdf',128,'a8400000-0000-4000-8000-000000000002');

INSERT INTO storage.buckets (id,name,public)
VALUES ('obras-documentos','obras-documentos',false)
ON CONFLICT (id) DO NOTHING;

-- Insert as the migration/test owner to model objects already present in Storage.
INSERT INTO storage.objects (bucket_id,name)
VALUES
 ('obras-documentos','b8400000-0000-4000-8000-000000000001/c8400000-0000-4000-8000-000000000001/registered-a.pdf'),
 ('obras-documentos','b8400000-0000-4000-8000-000000000001/c8400000-0000-4000-8000-000000000001/orphan-a.pdf'),
 ('obras-documentos','b8400000-0000-4000-8000-000000000002/c8400000-0000-4000-8000-000000000002/registered-b.pdf');

SELECT plan(4);
SET LOCAL ROLE authenticated;

SELECT set_config('request.jwt.claim.sub','a8400000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a8400000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT is(
  (SELECT count(*)::integer FROM storage.objects WHERE bucket_id='obras-documentos'),
  1,
  'Workspace A owner reads only the registered object in workspace A'
);
SELECT is(
  (SELECT count(*)::integer FROM storage.objects
   WHERE bucket_id='obras-documentos'
     AND name='b8400000-0000-4000-8000-000000000001/c8400000-0000-4000-8000-000000000001/orphan-a.pdf'),
  0,
  'Workspace A owner cannot read an unregistered orphan object'
);
SELECT is(
  (SELECT count(*)::integer FROM storage.objects
   WHERE bucket_id='obras-documentos'
     AND name='b8400000-0000-4000-8000-000000000002/c8400000-0000-4000-8000-000000000002/registered-b.pdf'),
  0,
  'Workspace A owner cannot read a registered object from workspace B'
);

SELECT set_config('request.jwt.claim.sub','a8400000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a8400000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT is(
  (SELECT count(*)::integer FROM storage.objects WHERE bucket_id='obras-documentos'),
  1,
  'Workspace B owner reads only the registered object in workspace B'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
