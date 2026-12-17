-- Issue #42: prove that a reference cannot cross works inside one workspace.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(4);

-- Isolated fixtures. Disable application triggers only while preparing the
-- minimal graph; restore normal trigger execution before exercising the guard.
SET LOCAL session_replication_role = replica;

INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'authenticated', 'authenticated', 'issue42-reference-test@example.invalid',
  '', now(), now(), now()
);

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES (
  '10000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000001',
  'obras', 'Issue 42 test workspace'
);

INSERT INTO public.obras (id, workspace_id, nome)
VALUES
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Obra A'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Obra B');

INSERT INTO public.obras_ocorrencias (id, obra_id, workspace_id, titulo)
VALUES (
  '30000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  'Ocorrência da obra A'
);

INSERT INTO public.obras_ocorrencia_analises (id, ocorrencia_id, workspace_id)
VALUES (
  '40000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001'
);

INSERT INTO public.obras_documentos (id, workspace_id, obra_id, titulo, created_by)
VALUES
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Desenho A', '00000000-0000-0000-0000-000000000001'),
  ('50000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'Desenho B', '00000000-0000-0000-0000-000000000001');

INSERT INTO public.obras_documento_versoes
  (id, documento_id, workspace_id, obra_id, numero_versao, storage_path, nome_ficheiro, mime_type, tamanho_bytes, uploaded_by)
VALUES
  ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 1, '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000001/a.pdf', 'a.pdf', 'application/pdf', 100, '00000000-0000-0000-0000-000000000001'),
  ('60000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 1, '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000002/b.pdf', 'b.pdf', 'application/pdf', 100, '00000000-0000-0000-0000-000000000001');

SET LOCAL session_replication_role = origin;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);

SELECT lives_ok(
  $$ INSERT INTO public.obras_ocorrencia_referencias
       (id, analise_id, ocorrencia_id, workspace_id, tipo, titulo, documento_versao_id)
     VALUES
       ('70000000-0000-0000-0000-000000000001',
        '40000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000001',
        '10000000-0000-0000-0000-000000000001',
        'projeto', 'Referência da própria obra',
        '60000000-0000-0000-0000-000000000001') $$,
  'Aceita uma versão documental da mesma obra da ocorrência.'
);

SELECT throws_ok(
  $$ INSERT INTO public.obras_ocorrencia_referencias
       (id, analise_id, ocorrencia_id, workspace_id, tipo, titulo, documento_versao_id)
     VALUES
       ('70000000-0000-0000-0000-000000000002',
        '40000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000001',
        '10000000-0000-0000-0000-000000000001',
        'projeto', 'Referência cruzada',
        '60000000-0000-0000-0000-000000000002') $$,
  '23514', NULL,
  'Rejeita uma versão de outra obra no mesmo workspace.'
);

SELECT throws_ok(
  $$ UPDATE public.obras_ocorrencia_referencias
     SET documento_versao_id = '60000000-0000-0000-0000-000000000002'
     WHERE id = '70000000-0000-0000-0000-000000000001' $$,
  '23514', NULL,
  'Rejeita a alteração de uma referência válida para uma versão de outra obra.'
);

SELECT is(
  (SELECT documento_versao_id::text
   FROM public.obras_ocorrencia_referencias
   WHERE id = '70000000-0000-0000-0000-000000000001'),
  '60000000-0000-0000-0000-000000000001',
  'A tentativa rejeitada não altera a versão originalmente associada.'
);

SELECT * FROM finish();
ROLLBACK;
