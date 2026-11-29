-- Issue #133: exposed SECURITY DEFINER RPCs reject authenticated sessions
-- without a valid user identity. This is a behavioural boundary test; it does
-- not replace the separate cross-workspace authorization tests still required.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(5);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '{"role":"authenticated"}', true);

SELECT throws_ok(
  $$ SELECT public.create_application_with_factos(
    'a1330000-0000-4000-8000-000000000001',
    NULL, NULL, 'Teste sem identidade', 'pro', ARRAY[]::uuid[]
  ) $$,
  'P0001',
  'Acesso negado',
  'A criação de aplicação não aceita uma sessão sem utilizador'
);

SELECT throws_ok(
  $$ SELECT public.create_juridico_conclusao_version(
    'a1330000-0000-4000-8000-000000000002',
    'b1330000-0000-4000-8000-000000000002',
    NULL, NULL, 'Teste sem identidade', 'rascunho'
  ) $$,
  '42501',
  'Autenticação necessária',
  'A criação de conclusão exige identidade autenticada'
);

SELECT throws_ok(
  $$ SELECT public.emitir_relatorio_visita(
    'a1330000-0000-4000-8000-000000000003',
    '{"visita_id":"a1330000-0000-4000-8000-000000000003","obra_id":"a1330000-0000-4000-8000-000000000004"}'::jsonb
  ) $$,
  'P0001',
  'É necessário iniciar sessão para emitir o relatório',
  'A emissão de relatório exige identidade autenticada'
);

SELECT throws_ok(
  $$ SELECT public.sincronizar_alertas_obras_acoes() $$,
  'P0001',
  'É necessário iniciar sessão',
  'A sincronização de alertas exige identidade autenticada'
);

SELECT throws_ok(
  $$ SELECT public.transition_juridico_conclusao(
    'a1330000-0000-4000-8000-000000000005',
    'em_revisao',
    'Teste sem identidade'
  ) $$,
  '42501',
  'Autenticação necessária',
  'A transição de conclusão exige identidade autenticada'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
