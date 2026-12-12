-- FKT Works Campo: private photo upload policy and idempotent finalization.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a9300000-0000-4000-8000-000000000001','authenticated','authenticated','photo-capture-owner@example.test','{}'::jsonb,now(),now()),
 ('a9300000-0000-4000-8000-000000000002','authenticated','authenticated','photo-capture-field@example.test','{"full_name":"Campo Foto"}'::jsonb,now(),now()),
 ('a9300000-0000-4000-8000-000000000003','authenticated','authenticated','photo-capture-viewer@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b9300000-0000-4000-8000-000000000001','a9300000-0000-4000-8000-000000000001','obras','Works Campo photo test');
INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b9300000-0000-4000-8000-000000000001','obras',true,'a9300000-0000-4000-8000-000000000001');
INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES ('b9300000-0000-4000-8000-000000000001','a9300000-0000-4000-8000-000000000003','viewer');
INSERT INTO public.obras (id,workspace_id,nome)
VALUES ('c9300000-0000-4000-8000-000000000001','b9300000-0000-4000-8000-000000000001','Obra Campo foto');
INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES ('obras-fotos','obras-fotos',false,20971520,ARRAY['image/jpeg','image/png','image/webp']::text[])
ON CONFLICT (id) DO UPDATE SET public=false,file_size_limit=20971520,
  allowed_mime_types=ARRAY['image/jpeg','image/png','image/webp']::text[];

SELECT plan(8);

CREATE TEMP TABLE test_visita_fotografia (id uuid);
GRANT SELECT, INSERT ON test_visita_fotografia TO authenticated;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9300000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
  $tag$SELECT public.obras_campo_conceder_acesso(
    'b9300000-0000-4000-8000-000000000001','a9300000-0000-4000-8000-000000000002'
  )$tag$,
  'Owner autoriza identidade Campo sem membership geral'
);

INSERT INTO public.obras_acoes (id,workspace_id,obra_id,descricao,responsavel_user_id)
VALUES ('d9300000-0000-4000-8000-000000000001','b9300000-0000-4000-8000-000000000001',
        'c9300000-0000-4000-8000-000000000001','Fotografar execução',
        'a9300000-0000-4000-8000-000000000002');

SELECT set_config('request.jwt.claim.sub','a9300000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
  $tag$INSERT INTO storage.objects(bucket_id,name,metadata)
    VALUES ('obras-fotos',
      'b9300000-0000-4000-8000-000000000001/c9300000-0000-4000-8000-000000000001/d9300000-0000-4000-8000-000000000001/f9300000-0000-4000-8000-000000000004.jpg',
      '{"mimetype":"image/jpeg","size":12345}'::jsonb)$tag$,
  '42501', NULL,
  'Viewer não pode carregar fotografias Works directamente no Storage'
);

SELECT set_config('request.jwt.claim.sub','a9300000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
  $$INSERT INTO storage.objects(bucket_id,name,metadata)
    VALUES ('obras-fotos',
      'b9300000-0000-4000-8000-000000000001/c9300000-0000-4000-8000-000000000001/d9300000-0000-4000-8000-000000000001/e9300000-0000-4000-8000-000000000001.jpg',
      '{"mimetype":"image/jpeg","size":12345}'::jsonb)$$,
  'Campo pode carregar imagem apenas no caminho da acção atribuída'
);
SELECT throws_ok(
  $$INSERT INTO storage.objects(bucket_id,name,metadata)
    VALUES ('obras-fotos',
      'b9300000-0000-4000-8000-000000000001/c9300000-0000-4000-8000-000000000001/f9300000-0000-4000-8000-000000000001/e9300000-0000-4000-8000-000000000002.jpg',
      '{"mimetype":"image/jpeg","size":12345}'::jsonb)$$,
  '42501',
  NULL,
  'Campo não pode carregar para outra acção'
);

INSERT INTO storage.objects(bucket_id,name,metadata)
VALUES ('obras-fotos',
  'b9300000-0000-4000-8000-000000000001/c9300000-0000-4000-8000-000000000001/d9300000-0000-4000-8000-000000000001/e9300000-0000-4000-8000-000000000003.jpg',
  '{"mimetype":"image/jpeg","size":12345}'::jsonb);

INSERT INTO test_visita_fotografia(id)
SELECT public.obras_campo_registar_visita(
  'd9300000-0000-4000-8000-000000000001',
  'e9300000-0000-4000-8000-000000000010',
  '{"notas":"Visita para fotografia"}'::jsonb
);

SELECT is(
  public.obras_campo_registar_fotografia(
    'd9300000-0000-4000-8000-000000000001',
    'e9300000-0000-4000-8000-000000000001',
    (SELECT id FROM test_visita_fotografia),
    NULL,
    'b9300000-0000-4000-8000-000000000001/c9300000-0000-4000-8000-000000000001/d9300000-0000-4000-8000-000000000001/e9300000-0000-4000-8000-000000000001.jpg',
    'e9300000-0000-4000-8000-000000000020',
    'Registo fotográfico',
    '2026-12-09T06:00:00Z'::timestamptz,NULL,NULL
  ),
  'e9300000-0000-4000-8000-000000000001'::uuid,
  'RPC finaliza fotografia e cria metadados ligados à acção'
);
SELECT is(
  public.obras_campo_registar_fotografia(
    'd9300000-0000-4000-8000-000000000001',
    'e9300000-0000-4000-8000-000000000001',
    (SELECT id FROM test_visita_fotografia),
    NULL,
    'b9300000-0000-4000-8000-000000000001/c9300000-0000-4000-8000-000000000001/d9300000-0000-4000-8000-000000000001/e9300000-0000-4000-8000-000000000001.jpg',
    'e9300000-0000-4000-8000-000000000020',
    'Registo fotográfico',
    '2026-12-09T06:00:00Z'::timestamptz,NULL,NULL
  ),
  'e9300000-0000-4000-8000-000000000001'::uuid,
  'Repetir chave e payload devolve a mesma fotografia'
);
SELECT throws_ok(
  $$SELECT public.obras_campo_registar_fotografia(
    'd9300000-0000-4000-8000-000000000001',
    'e9300000-0000-4000-8000-000000000001',
    (SELECT id FROM test_visita_fotografia),
    NULL,
    'b9300000-0000-4000-8000-000000000001/c9300000-0000-4000-8000-000000000001/d9300000-0000-4000-8000-000000000001/e9300000-0000-4000-8000-000000000001.jpg',
    'e9300000-0000-4000-8000-000000000020',
    'Legenda diferente',
    '2026-12-09T06:00:00Z'::timestamptz,NULL,NULL
  )$$,
  '22023',
  'Chave idempotente reutilizada com conteúdo diferente',
  'Chave idempotente não pode ser reutilizada com payload diferente'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.obras_fotos','INSERT'),
  'Campo não tem INSERT directo nos metadados das fotografias'
);

SELECT * FROM finish();
ROLLBACK;
