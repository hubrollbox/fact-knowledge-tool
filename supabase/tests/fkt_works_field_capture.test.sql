-- Works Campo capture: transactional writes, action binding and idempotent retries.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a9200000-0000-4000-8000-000000000001','authenticated','authenticated','capture-owner@example.test','{"full_name":"Owner Test"}'::jsonb,now(),now()),
 ('a9200000-0000-4000-8000-000000000002','authenticated','authenticated','capture-field@example.test','{"full_name":"Field Test"}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b9200000-0000-4000-8000-000000000001','a9200000-0000-4000-8000-000000000001','obras','Works Campo capture test');
INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b9200000-0000-4000-8000-000000000001','obras',true,'a9200000-0000-4000-8000-000000000001');
INSERT INTO public.obras (id,workspace_id,nome)
VALUES ('c9200000-0000-4000-8000-000000000001','b9200000-0000-4000-8000-000000000001','Obra Campo captura');

SELECT plan(10);

CREATE TEMP TABLE capture_test_ids (kind text PRIMARY KEY, id uuid);
GRANT SELECT, INSERT ON capture_test_ids TO authenticated;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
  $$SELECT public.obras_campo_conceder_acesso(
    'b9200000-0000-4000-8000-000000000001',
    'a9200000-0000-4000-8000-000000000002'
  )$$,
  'Owner concede acesso Campo para captura'
);
SELECT lives_ok(
  $$INSERT INTO public.obras_acoes(id,workspace_id,obra_id,descricao,responsavel_user_id)
    VALUES ('d9200000-0000-4000-8000-000000000001',
            'b9200000-0000-4000-8000-000000000001',
            'c9200000-0000-4000-8000-000000000001',
            'Registar visita e ocorrência',
            'a9200000-0000-4000-8000-000000000002')$$,
  'Owner cria acção atribuída ao utilizador Campo'
);

SELECT set_config('request.jwt.claim.sub','a9200000-0000-4000-8000-000000000002',true);
SELECT ok(
  NOT has_table_privilege('authenticated','public.obras_acoes_registos','SELECT')
  AND NOT has_table_privilege('authenticated','public.obras_acoes_registos','INSERT'),
  'Campo não tem privilégios directos sobre a tabela de associação'
);

INSERT INTO capture_test_ids(kind,id)
VALUES ('visit', public.obras_campo_registar_visita(
  'd9200000-0000-4000-8000-000000000001',
  'e9200000-0000-4000-8000-000000000001',
  '{"notas":"Visita inicial","trabalhos_executados":"Verificação"}'::jsonb
));
SELECT is(
  (SELECT id FROM capture_test_ids WHERE kind='visit'),
  (SELECT public.obras_campo_registar_visita(
    'd9200000-0000-4000-8000-000000000001',
    'e9200000-0000-4000-8000-000000000001',
    '{"notas":"Visita inicial","trabalhos_executados":"Verificação"}'::jsonb
  )),
  'Repetir a mesma chave e payload devolve a visita original'
);
SELECT throws_ok(
  $$SELECT public.obras_campo_registar_visita(
    'd9200000-0000-4000-8000-000000000001',
    'e9200000-0000-4000-8000-000000000001',
    '{"notas":"Payload alterado"}'::jsonb
  )$$,
  '22023',
  'Chave idempotente reutilizada com conteúdo diferente',
  'A mesma chave com payload diferente é rejeitada'
);

INSERT INTO capture_test_ids(kind,id)
VALUES ('visit2', public.obras_campo_registar_visita(
  'd9200000-0000-4000-8000-000000000001',
  'e9200000-0000-4000-8000-000000000002',
  '{"notas":"Segunda visita"}'::jsonb
));
SELECT lives_ok(
  $$SELECT public.obras_campo_registar_ocorrencia(
    'd9200000-0000-4000-8000-000000000001',
    NULL,
    'e9200000-0000-4000-8000-000000000003',
    '{"titulo":"Ocorrência independente","gravidade":"media"}'::jsonb
  )$$,
  'Campo pode registar ocorrência sem visita prévia'
);
SELECT lives_ok(
  $$SELECT public.obras_campo_registar_ocorrencia(
    'd9200000-0000-4000-8000-000000000001',
    (SELECT id FROM capture_test_ids WHERE kind='visit'),
    'e9200000-0000-4000-8000-000000000004',
    '{"titulo":"Ocorrência durante visita","gravidade":"alta"}'::jsonb
  )$$,
  'Campo pode associar ocorrência a visita da mesma acção'
);
SELECT set_config('request.jwt.claim.sub','a9200000-0000-4000-8000-000000000001',true);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_historico_eventos
   WHERE workspace_id='b9200000-0000-4000-8000-000000000001'
     AND entidade IN ('obras_visitas','obras_ocorrencias')),
  4,
  'As quatro capturas usam os triggers de histórico existentes'
);
SELECT ok(
  public.obras_campo_revogar_acesso(
    'b9200000-0000-4000-8000-000000000001',
    'a9200000-0000-4000-8000-000000000002'
  ),
  'Owner revoga acesso Campo'
);
SELECT set_config('request.jwt.claim.sub','a9200000-0000-4000-8000-000000000002',true);
SELECT throws_ok(
  $$SELECT public.obras_campo_registar_visita(
    'd9200000-0000-4000-8000-000000000001',
    'e9200000-0000-4000-8000-000000000005',
    '{"notas":"Após revogação"}'::jsonb
  )$$,
  '42501',
  'Acção não atribuída, não executável ou acesso Campo inactivo',
  'Revogação bloqueia novas capturas no servidor'
);

SELECT * FROM finish();
ROLLBACK;
