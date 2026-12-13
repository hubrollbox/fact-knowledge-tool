-- FKT Works: behavioural photo-removal tests under real authenticated JWT roles.
-- Fixtures are local-test-only and rolled back. Requires migrations 20261204080000 + 20261204090000.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a8290000-0000-4000-8000-000000000001','authenticated','authenticated','photo-owner@example.test','{}'::jsonb,now(),now()),
 ('a8290000-0000-4000-8000-000000000002','authenticated','authenticated','photo-extra-viewer@example.test','{}'::jsonb,now(),now()),
 ('a8290000-0000-4000-8000-000000000003','authenticated','authenticated','photo-editor@example.test','{}'::jsonb,now(),now()),
 ('a8290000-0000-4000-8000-000000000004','authenticated','authenticated','photo-viewer@example.test','{}'::jsonb,now(),now()),
 ('a8290000-0000-4000-8000-000000000005','authenticated','authenticated','photo-outsider@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b8290000-0000-4000-8000-000000000001','a8290000-0000-4000-8000-000000000001','obras','Photo removal behaviour');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b8290000-0000-4000-8000-000000000001','obras',true);

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b8290000-0000-4000-8000-000000000001','a8290000-0000-4000-8000-000000000002','viewer'),
 ('b8290000-0000-4000-8000-000000000001','a8290000-0000-4000-8000-000000000003','editor'),
 ('b8290000-0000-4000-8000-000000000001','a8290000-0000-4000-8000-000000000004','viewer');

INSERT INTO public.obras (id,workspace_id,nome)
VALUES ('c8290000-0000-4000-8000-000000000010','b8290000-0000-4000-8000-000000000001','Obra de teste');

INSERT INTO public.obras_visitas (id,workspace_id,obra_id,data_visita)
VALUES ('d8290000-0000-4000-8000-000000000001','b8290000-0000-4000-8000-000000000001','c8290000-0000-4000-8000-000000000010',current_date);

INSERT INTO public.obras_fotos (id,workspace_id,visita_id,storage_path,legenda)
VALUES
 ('c8290000-0000-4000-8000-000000000001','b8290000-0000-4000-8000-000000000001','d8290000-0000-4000-8000-000000000001','b8290000-0000-4000-8000-000000000001/c8290000-0000-4000-8000-000000000001.jpg','Owner removal'),
 ('c8290000-0000-4000-8000-000000000002','b8290000-0000-4000-8000-000000000001','d8290000-0000-4000-8000-000000000001','b8290000-0000-4000-8000-000000000001/c8290000-0000-4000-8000-000000000002.jpg','Admin removal');

-- The local migration reset does not provision application Storage buckets.
-- Create the private test bucket inside this transaction; ROLLBACK removes it.
INSERT INTO storage.buckets (id,name,public)
VALUES ('obras-fotos','obras-fotos',false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.objects (bucket_id,name)
VALUES
 ('obras-fotos','b8290000-0000-4000-8000-000000000001/c8290000-0000-4000-8000-000000000001.jpg'),
 ('obras-fotos','b8290000-0000-4000-8000-000000000001/c8290000-0000-4000-8000-000000000002.jpg');

SELECT plan(23);

-- Before removal, all workspace roles can read both photos; an external account cannot.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a8290000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a8290000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_fotos),2,'Owner can read active photo metadata');

SELECT set_config('request.jwt.claim.sub','a8290000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a8290000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_fotos),2,'Additional Viewer can read active photo metadata');

SELECT set_config('request.jwt.claim.sub','a8290000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a8290000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_fotos),2,'Editor can read active photo metadata');
SELECT throws_ok(
 $$SELECT public.works_remove_photo('c8290000-0000-4000-8000-000000000001','Tentativa não autorizada')$$,
 'P0001','Apenas o Owner pode remover uma fotografia',
 'Editor cannot logically remove a photo'
);

SELECT set_config('request.jwt.claim.sub','a8290000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a8290000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_fotos),2,'Viewer can read active photo metadata');
SELECT throws_ok(
 $$SELECT public.works_remove_photo('c8290000-0000-4000-8000-000000000001','Tentativa não autorizada')$$,
 'P0001','Apenas o Owner pode remover uma fotografia',
 'Viewer cannot logically remove a photo'
);

SELECT set_config('request.jwt.claim.sub','a8290000-0000-4000-8000-000000000005',true);
SELECT set_config('request.jwt.claims','{"sub":"a8290000-0000-4000-8000-000000000005","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_fotos),0,'External account cannot read photo metadata');
SELECT is(auth.uid(), 'a8290000-0000-4000-8000-000000000005'::uuid, 'External JWT resolves to the external account');
SELECT is(private.workspace_role_for_current_user('b8290000-0000-4000-8000-000000000001'), NULL, 'External account has no workspace role');
SELECT throws_ok(
 $$SELECT public.works_remove_photo('c8290000-0000-4000-8000-000000000001','Tentativa não autorizada')$$,
 'P0001','Apenas o Owner pode remover uma fotografia',
 'External account cannot logically remove a photo'
);

-- Only the workspace Owner can remove photos, with mandatory reasons.
SELECT set_config('request.jwt.claim.sub','a8290000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a8290000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
 $$SELECT public.works_remove_photo('c8290000-0000-4000-8000-000000000001','Imagem duplicada; manter registo de auditoria')$$,
 'Owner can remove a photo with a reason'
);
SELECT lives_ok(
 $$SELECT public.works_remove_photo('c8290000-0000-4000-8000-000000000002','Segunda imagem removida pelo Owner')$$,
 'Owner can remove a second photo with a reason'
);

SELECT set_config('request.jwt.claim.sub','a8290000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a8290000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT throws_ok(
 $q$SELECT public.works_remove_photo('c8290000-0000-4000-8000-000000000002','Tentativa não autorizada')$q$,
 'P0001','Apenas o Owner pode remover uma fotografia',
 'A Viewer cannot remove a photo'
);

-- Removed metadata and Storage objects are invisible to every role, including Owner/Admin.
SELECT set_config('request.jwt.claim.sub','a8290000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a8290000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_fotos),0,'Owner cannot read removed photo metadata');
SELECT is((SELECT count(*)::integer FROM storage.objects WHERE bucket_id='obras-fotos'),0,'Owner cannot read removed Storage objects');

SELECT set_config('request.jwt.claim.sub','a8290000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a8290000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_fotos),0,'Additional Viewer cannot read removed photo metadata');
SELECT is((SELECT count(*)::integer FROM storage.objects WHERE bucket_id='obras-fotos'),0,'Additional Viewer cannot read removed Storage objects');

SELECT set_config('request.jwt.claim.sub','a8290000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a8290000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_fotos),0,'Editor cannot read removed photo metadata');
SELECT is((SELECT count(*)::integer FROM storage.objects WHERE bucket_id='obras-fotos'),0,'Editor cannot read removed Storage objects');

SELECT set_config('request.jwt.claim.sub','a8290000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a8290000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_fotos),0,'Viewer cannot read removed photo metadata');
SELECT is((SELECT count(*)::integer FROM storage.objects WHERE bucket_id='obras-fotos'),0,'Viewer cannot read removed Storage objects');

SELECT set_config('request.jwt.claim.sub','a8290000-0000-4000-8000-000000000005',true);
SELECT set_config('request.jwt.claims','{"sub":"a8290000-0000-4000-8000-000000000005","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_fotos),0,'External account cannot read removed photo metadata');
SELECT is((SELECT count(*)::integer FROM storage.objects WHERE bucket_id='obras-fotos'),0,'External account cannot read removed Storage objects');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
