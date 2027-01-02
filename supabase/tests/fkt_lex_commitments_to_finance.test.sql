CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a2943000-0000-4000-8000-000000000001','authenticated','authenticated',
  'lex-finance-owner@example.test','{}'::jsonb,now(),now()),
 ('a2943000-0000-4000-8000-000000000002','authenticated','authenticated',
  'lex-finance-viewer@example.test','{}'::jsonb,now(),now());

INSERT INTO public.fkt_account_approvals
  (user_id,status,reviewed_at,reviewed_by,review_note)
VALUES
 ('a2943000-0000-4000-8000-000000000001','approved',now(),
  'a2943000-0000-4000-8000-000000000001','Lex Finance integration test'),
 ('a2943000-0000-4000-8000-000000000002','approved',now(),
  'a2943000-0000-4000-8000-000000000001','Lex Finance integration test')
ON CONFLICT (user_id) DO UPDATE SET status='approved',reviewed_at=now(),
  reviewed_by=EXCLUDED.reviewed_by,review_note=EXCLUDED.review_note;

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b2943000-0000-4000-8000-000000000001',
  'a2943000-0000-4000-8000-000000000001','juridico','Lex Finance integration test');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b2943000-0000-4000-8000-000000000001','a2943000-0000-4000-8000-000000000002','viewer')
ON CONFLICT (workspace_id,user_id) DO NOTHING;

INSERT INTO public.workspace_modules
  (workspace_id,module_slug,is_active,activated_at,activated_by)
VALUES ('b2943000-0000-4000-8000-000000000001','juridico',true,now(),
  'a2943000-0000-4000-8000-000000000001');

INSERT INTO public.fkt_global_admin_module_audit
  (workspace_id,module_slug,action,actor_user_id,note)
VALUES ('b2943000-0000-4000-8000-000000000001','juridico','activated',
  'a2943000-0000-4000-8000-000000000001',
  'FKT Lex controlled test activation v1 — CI fixture');

INSERT INTO public.core_entities (id,workspace_id,entity_type,name,created_by)
VALUES
 ('c2943000-0000-4000-8000-000000000001','b2943000-0000-4000-8000-000000000001',
  'organization','Cliente Jurídico de teste','a2943000-0000-4000-8000-000000000001'),
 ('c2943000-0000-4000-8000-000000000002','b2943000-0000-4000-8000-000000000001',
  'organization','Entidade não associada','a2943000-0000-4000-8000-000000000001');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2943000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a2943000-0000-4000-8000-000000000001","role":"authenticated"}',true);

INSERT INTO public.juridico_conflito_pesquisas
  (id,workspace_id,termo_pesquisa,resultados,decisao,nota_revisao,created_by)
VALUES ('d2943000-0000-4000-8000-000000000001',
  'b2943000-0000-4000-8000-000000000001','Dossier de teste','[]'::jsonb,
  'sem_correspondencia','Verificação humana de teste',
  'a2943000-0000-4000-8000-000000000001');

INSERT INTO public.juridico_processos
  (id,workspace_id,titulo,verificacao_conflito_id)
VALUES ('e2943000-0000-4000-8000-000000000001',
  'b2943000-0000-4000-8000-000000000001','Dossier Jurídico de teste',
  'd2943000-0000-4000-8000-000000000001');

INSERT INTO public.juridico_partes
  (processo_id,workspace_id,tipo,nome,core_entity_id)
VALUES ('e2943000-0000-4000-8000-000000000001',
  'b2943000-0000-4000-8000-000000000001','cliente',
  'Cliente Jurídico de teste','c2943000-0000-4000-8000-000000000001');

SELECT plan(12);

SELECT has_table('public','juridico_finance_commitments',
  'Existe registo jurídico tipado para compromissos financeiros');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger
  WHERE tgrelid='public.juridico_finance_commitments'::regclass
    AND tgname='juridico_commitment_create_finance_item' AND NOT tgisinternal
), 'O trigger de integração com a Tesouraria existe');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_constraint
  WHERE conrelid='public.finance_items'::regclass
    AND conname='finance_items_source_pair_check'
    AND pg_get_constraintdef(oid) LIKE '%juridico%'
), 'Finance aceita a origem tipada Jurídico');

SELECT lives_ok($sql$
  INSERT INTO public.juridico_finance_commitments
    (id,workspace_id,processo_id,entity_id,commitment_type,description,amount,asset_code,due_date)
  VALUES ('f2943000-0000-4000-8000-000000000001',
    'b2943000-0000-4000-8000-000000000001',
    'e2943000-0000-4000-8000-000000000001',
    'c2943000-0000-4000-8000-000000000001',
    'honorario','Honorários acordados',500,'EUR','2027-02-15')
$sql$, 'O Owner regista honorários associados ao cliente e dossier');

SELECT is((SELECT count(*)::integer FROM public.finance_items
  WHERE workspace_id='b2943000-0000-4000-8000-000000000001'
    AND source_module='juridico'
    AND source_record_id='f2943000-0000-4000-8000-000000000001'),1,
  'É criado exactamente um compromisso na Tesouraria');
SELECT is((SELECT item_type FROM public.finance_items
  WHERE source_module='juridico'
    AND source_record_id='f2943000-0000-4000-8000-000000000001'),'receivable',
  'Honorários geram um valor a receber, não um recebimento');
SELECT is((SELECT entity_id FROM public.finance_items
  WHERE source_module='juridico'
    AND source_record_id='f2943000-0000-4000-8000-000000000001'),
  'c2943000-0000-4000-8000-000000000001'::uuid,
  'O compromisso preserva a entidade cliente');
SELECT is((SELECT count(*)::integer FROM public.finance_transactions
  WHERE item_id=(SELECT id FROM public.finance_items
    WHERE source_module='juridico'
      AND source_record_id='f2943000-0000-4000-8000-000000000001')),0,
  'Criar honorários não cria movimento de caixa');

SELECT lives_ok($sql$
  INSERT INTO public.juridico_finance_commitments
    (id,workspace_id,processo_id,commitment_type,description,amount,asset_code)
  VALUES ('f2943000-0000-4000-8000-000000000002',
    'b2943000-0000-4000-8000-000000000001',
    'e2943000-0000-4000-8000-000000000001',
    'despesa','Despesa jurídica acordada',75,'EUR')
$sql$, 'O Owner regista uma despesa jurídica');

SELECT is((SELECT item_type FROM public.finance_items
  WHERE source_module='juridico'
    AND source_record_id='f2943000-0000-4000-8000-000000000002'),'payable',
  'Despesas geram um valor a pagar');
SELECT throws_ok($sql$
  INSERT INTO public.juridico_finance_commitments
    (workspace_id,processo_id,entity_id,commitment_type,description,amount,asset_code)
  VALUES ('b2943000-0000-4000-8000-000000000001',
    'e2943000-0000-4000-8000-000000000001',
    'c2943000-0000-4000-8000-000000000002',
    'honorario','Entidade sem ligação',50,'EUR')
$sql$, '23514', NULL,
  'Não é possível associar um compromisso a entidade que não seja parte do dossier');

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2943000-0000-4000-8000-000000000002',true);
SELECT throws_ok($sql$
  INSERT INTO public.juridico_finance_commitments
    (workspace_id,processo_id,commitment_type,description,amount,asset_code)
  VALUES ('b2943000-0000-4000-8000-000000000001',
    'e2943000-0000-4000-8000-000000000001',
    'honorario','Sem permissões',10,'EUR')
$sql$, '42501', NULL,
  'Viewer não pode criar compromissos jurídicos/financeiros');

SELECT * FROM finish();
ROLLBACK;
