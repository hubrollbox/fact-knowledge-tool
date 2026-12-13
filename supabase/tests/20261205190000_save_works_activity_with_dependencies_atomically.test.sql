-- Regression tests for atomic Works activity + dependency persistence.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at) VALUES
 ('a5500000-0000-4000-8000-000000000001','authenticated','authenticated','fkt-works-atomic-owner@example.test',now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');
INSERT INTO public.workspaces (id,user_id,modulo,name) VALUES
 ('b5500000-0000-4000-8000-000000000001','a5500000-0000-4000-8000-000000000001','obras','FKT Works atomic planning');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b5500000-0000-4000-8000-000000000001','obras',true,'a5500000-0000-4000-8000-000000000001');
INSERT INTO public.obras (id,workspace_id,nome) VALUES
 ('c5500000-0000-4000-8000-000000000001','b5500000-0000-4000-8000-000000000001','Obra atomicidade');

INSERT INTO public.obras_actividades (id,workspace_id,obra_id,titulo,created_by) VALUES
 ('d5500000-0000-4000-8000-000000000001','b5500000-0000-4000-8000-000000000001','c5500000-0000-4000-8000-000000000001','Predecessora', 'a5500000-0000-4000-8000-000000000001'),
 ('d5500000-0000-4000-8000-000000000002','b5500000-0000-4000-8000-000000000001','c5500000-0000-4000-8000-000000000001','Dependente', 'a5500000-0000-4000-8000-000000000001');
INSERT INTO public.obras_actividades_dependencias (workspace_id,obra_id,actividade_id,depende_de_id,created_by) VALUES
 ('b5500000-0000-4000-8000-000000000001','c5500000-0000-4000-8000-000000000001','d5500000-0000-4000-8000-000000000002','d5500000-0000-4000-8000-000000000001','a5500000-0000-4000-8000-000000000001');

SELECT plan(6);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a5500000-0000-4000-8000-000000000001',true);

SELECT extensions.lives_ok($test$
  SELECT public.guardar_obras_actividade_com_dependencias(
    NULL,
    'b5500000-0000-4000-8000-000000000001',
    'c5500000-0000-4000-8000-000000000001',
    '{"titulo":"Nova actividade","descricao":"Teste","duracao_dias":"2"}'::jsonb,
    ARRAY['d5500000-0000-4000-8000-000000000001']::uuid[]
  );
$test$, 'creates activity and dependencies in one call');

SELECT ok(
  (SELECT count(*) = 1
   FROM public.obras_actividades a
   JOIN public.obras_actividades_dependencias d ON d.actividade_id = a.id
   WHERE a.titulo = 'Nova actividade'
     AND d.depende_de_id = 'd5500000-0000-4000-8000-000000000001'),
  'successful create persists both activity and dependency'
);

SELECT throws_ok($test$
  SELECT public.guardar_obras_actividade_com_dependencias(
    'd5500000-0000-4000-8000-000000000001',
    'b5500000-0000-4000-8000-000000000001',
    'c5500000-0000-4000-8000-000000000001',
    '{"titulo":"Alteração que deve reverter","descricao":null}'::jsonb,
    ARRAY['d5500000-0000-4000-8000-000000000002']::uuid[]
  );
$test$, '23514', 'Esta dependência criaria um ciclo no planeamento', 'rejects circular dependency');

SELECT ok(
  (SELECT titulo = 'Predecessora'
   FROM public.obras_actividades
   WHERE id = 'd5500000-0000-4000-8000-000000000001')
  AND
  (SELECT count(*) = 1
   FROM public.obras_actividades_dependencias
   WHERE actividade_id = 'd5500000-0000-4000-8000-000000000002'
     AND depende_de_id = 'd5500000-0000-4000-8000-000000000001'),
  'failed update rolls back activity changes and preserves original dependencies'
);

SELECT throws_ok($test$
  SELECT public.guardar_obras_actividade_com_dependencias(
    NULL,
    'b5500000-0000-4000-8000-000000000001',
    'c5500000-0000-4000-8000-000000000001',
    '{"titulo":"Criação que deve reverter"}'::jsonb,
    ARRAY['e5500000-0000-4000-8000-000000000099']::uuid[]
  );
$test$, '23503', NULL, 'rejects create with a dependency outside the activity set');

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.obras_actividades
    WHERE workspace_id = 'b5500000-0000-4000-8000-000000000001'
      AND obra_id = 'c5500000-0000-4000-8000-000000000001'
      AND titulo = 'Criação que deve reverter'
  ),
  'failed create leaves no partially persisted activity'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
