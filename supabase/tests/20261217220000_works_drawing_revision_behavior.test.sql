-- Issue #42: prove drawing revision creation preserves prior versions.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(9);

-- Prepare isolated fixtures without firing unrelated application triggers.
SET LOCAL session_replication_role = replica;
INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
VALUES (
  '00000000-0000-0000-0000-000000000042',
  'authenticated', 'authenticated', 'issue42-revision-test@example.invalid',
  '', now(), now(), now()
);
INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES (
  '10000000-0000-0000-0000-000000000042',
  '00000000-0000-0000-0000-000000000042',
  'obras', 'Issue 42 revision test'
);
INSERT INTO public.workspace_modules (workspace_id, module_slug, is_active, activated_by)
VALUES (
  '10000000-0000-0000-0000-000000000042', 'obras', true,
  '00000000-0000-0000-0000-000000000042'
);
INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES (
  '10000000-0000-0000-0000-000000000042',
  '00000000-0000-0000-0000-000000000042',
  'owner'
);
INSERT INTO public.obras (id, workspace_id, nome)
VALUES (
  '20000000-0000-0000-0000-000000000042',
  '10000000-0000-0000-0000-000000000042',
  'Obra de teste de revisões'
);
INSERT INTO public.obras_documentos (
  id, workspace_id, obra_id, titulo, categoria, codigo_desenho, created_by
)
VALUES (
  '50000000-0000-0000-0000-000000000042',
  '10000000-0000-0000-0000-000000000042',
  '20000000-0000-0000-0000-000000000042',
  'Planta de arquitectura', 'desenho_tecnico', 'ARQ-001',
  '00000000-0000-0000-0000-000000000042'
);
SET LOCAL session_replication_role = origin;
INSERT INTO public.fkt_account_approvals (user_id, status, reviewed_at, reviewed_by, review_note)
VALUES (
  '00000000-0000-0000-0000-000000000042', 'approved', clock_timestamp(),
  '00000000-0000-0000-0000-000000000042', 'Aprovação da fixture pgTAP'
)
ON CONFLICT (user_id) DO UPDATE SET
  status = 'approved', reviewed_at = EXCLUDED.reviewed_at,
  reviewed_by = EXCLUDED.reviewed_by, review_note = EXCLUDED.review_note;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);

SELECT lives_ok(
  $$ SELECT public.create_obras_documento_versao(
       '50000000-0000-0000-0000-000000000042',
       '10000000-0000-0000-0000-000000000042/20000000-0000-0000-0000-000000000042/rev-a.pdf',
       'rev-a.pdf', 'application/pdf', 100, 'Primeira publicação', 'A'
     ) $$,
  'A primeira revisão do desenho é criada.'
);
SELECT lives_ok(
  $$ SELECT public.create_obras_documento_versao(
       '50000000-0000-0000-0000-000000000042',
       '10000000-0000-0000-0000-000000000042/20000000-0000-0000-0000-000000000042/rev-b.pdf',
       'rev-b.pdf', 'application/pdf', 120, 'Revisão seguinte', 'B'
     ) $$,
  'A revisão seguinte é criada sem substituir a anterior.'
);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_documento_versoes
   WHERE documento_id = '50000000-0000-0000-0000-000000000042'),
  2,
  'O histórico mantém as duas versões.'
);
SELECT is(
  (SELECT string_agg(numero_versao::text || ':' || revisao, ',' ORDER BY numero_versao)
   FROM public.obras_documento_versoes
   WHERE documento_id = '50000000-0000-0000-0000-000000000042'),
  '1:A,2:B',
  'Cada número de versão conserva o identificador da revisão.'
);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_documento_versoes
   WHERE documento_id = '50000000-0000-0000-0000-000000000042'
     AND uploaded_by = '00000000-0000-0000-0000-000000000042'
     AND created_at IS NOT NULL),
  2,
  'As versões registam o autor autenticado e a data de criação.'
);

-- Authenticated users may hold table-level DML grants, but RLS must prevent
-- changing or deleting revision rows outside an authorised policy.
SET LOCAL ROLE authenticated;
UPDATE public.obras_documento_versoes
SET notas = 'Tentativa de alteração'
WHERE documento_id = '50000000-0000-0000-0000-000000000042';
SELECT is(
  (SELECT count(*)::integer FROM public.obras_documento_versoes
   WHERE documento_id = '50000000-0000-0000-0000-000000000042'
     AND notas = 'Tentativa de alteração'),
  0,
  'Um utilizador autenticado não consegue alterar uma versão publicada.'
);
DELETE FROM public.obras_documento_versoes
WHERE documento_id = '50000000-0000-0000-0000-000000000042';
SELECT is(
  (SELECT count(*)::integer FROM public.obras_documento_versoes
   WHERE documento_id = '50000000-0000-0000-0000-000000000042'),
  2,
  'Um utilizador autenticado não consegue eliminar versões publicadas.'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
