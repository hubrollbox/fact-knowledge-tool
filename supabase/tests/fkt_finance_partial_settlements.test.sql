-- FKT Finance: partial and total settlement RPC tests.
-- All fixtures are isolated and rolled back; never run against production data.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('f9100000-0000-4000-8000-000000000001','authenticated','authenticated','finance-settle-owner@example.test','{}'::jsonb,now(),now()),
 ('f9100000-0000-4000-8000-000000000002','authenticated','authenticated','finance-settle-member@example.test','{}'::jsonb,now(),now());

INSERT INTO public.fkt_account_approvals (user_id,status,reviewed_at,reviewed_by,review_note)
VALUES
 ('f9100000-0000-4000-8000-000000000001','approved',now(),'f9100000-0000-4000-8000-000000000001','pgTAP Finance settlement'),
 ('f9100000-0000-4000-8000-000000000002','approved',now(),'f9100000-0000-4000-8000-000000000001','pgTAP Finance settlement')
ON CONFLICT (user_id) DO UPDATE SET status='approved',reviewed_at=now(),
  reviewed_by='f9100000-0000-4000-8000-000000000001',review_note='pgTAP Finance settlement';

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('f9200000-0000-4000-8000-000000000001',
 'f9100000-0000-4000-8000-000000000001','obras','Finance settlement test');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES ('f9200000-0000-4000-8000-000000000001',
 'f9100000-0000-4000-8000-000000000002','viewer');

SELECT plan(18);

SELECT ok(to_regclass('public.finance_allocations') IS NOT NULL,
  'Tabela de alocações de liquidações existe');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.finance_allocations'::regclass),
  'RLS está activo nas alocações');
SELECT ok(NOT has_table_privilege('authenticated','public.finance_allocations','INSERT'),
  'Clientes authenticated não podem inserir alocações directamente');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','f9100000-0000-4000-8000-000000000001',true);

SELECT lives_ok($sql$
  INSERT INTO public.finance_accounts
    (id,workspace_id,name,account_type,asset_code,opening_balance,created_by)
  VALUES
    ('f9300000-0000-4000-8000-000000000001','f9200000-0000-4000-8000-000000000001',
     'Conta EUR','bank','EUR',0,'f9100000-0000-4000-8000-000000000001'),
    ('f9300000-0000-4000-8000-000000000002','f9200000-0000-4000-8000-000000000001',
     'Conta USD','bank','USD',0,'f9100000-0000-4000-8000-000000000001')
$sql$, 'Owner consegue criar contas de teste para os activos suportados');

SELECT lives_ok($sql$
  INSERT INTO public.finance_items
    (id,workspace_id,item_type,description,asset_code,amount,due_date,created_by)
  VALUES
    ('f9400000-0000-4000-8000-000000000001','f9200000-0000-4000-8000-000000000001',
     'receivable','Serviço de teste','EUR',100,'2026-12-31',
     'f9100000-0000-4000-8000-000000000001'),
    ('f9400000-0000-4000-8000-000000000002','f9200000-0000-4000-8000-000000000001',
     'payable','Fornecedor de teste','EUR',75,'2026-12-31',
     'f9100000-0000-4000-8000-000000000001')
$sql$, 'Owner consegue criar compromissos de teste');

SELECT lives_ok($sql$
  SELECT public.fkt_finance_settle_item(
    'f9200000-0000-4000-8000-000000000001',
    'f9400000-0000-4000-8000-000000000001',
    'f9300000-0000-4000-8000-000000000001',
    40,'2026-12-15',NULL
  )
$sql$, 'Primeira liquidação parcial é aceite');

SELECT is((SELECT count(*)::integer FROM public.finance_allocations
  WHERE item_id='f9400000-0000-4000-8000-000000000001'),1,
  'Primeira liquidação cria uma alocação');
SELECT is((SELECT sum(amount) FROM public.finance_allocations
  WHERE item_id='f9400000-0000-4000-8000-000000000001'),40::numeric,
  'A alocação guarda exactamente o montante recebido');
SELECT is((SELECT count(*)::integer FROM public.finance_transactions
  WHERE item_id='f9400000-0000-4000-8000-000000000001'
    AND transaction_type='income' AND amount=40),1,
  'A liquidação cria um movimento de receita ligado ao compromisso');

SELECT lives_ok($sql$
  SELECT public.fkt_finance_settle_item(
    'f9200000-0000-4000-8000-000000000001',
    'f9400000-0000-4000-8000-000000000001',
    'f9300000-0000-4000-8000-000000000001',
    60,'2026-12-16',NULL
  )
$sql$, 'Liquidação final do saldo remanescente é aceite');

SELECT is((SELECT sum(amount) FROM public.finance_allocations
  WHERE item_id='f9400000-0000-4000-8000-000000000001'),100::numeric,
  'A soma das liquidações corresponde ao compromisso');
SELECT throws_ok($sql$
  SELECT public.fkt_finance_settle_item(
    'f9200000-0000-4000-8000-000000000001',
    'f9400000-0000-4000-8000-000000000001',
    'f9300000-0000-4000-8000-000000000001',
    0.01,'2026-12-17',NULL
  )
$sql$, '22023', NULL, 'A RPC bloqueia uma sobreliquidação');

SELECT throws_ok($sql$
  SELECT public.fkt_finance_settle_item(
    'f9200000-0000-4000-8000-000000000001',
    'f9400000-0000-4000-8000-000000000001',
    'f9300000-0000-4000-8000-000000000002',
    1,'2026-12-17',NULL
  )
$sql$, '22023', NULL, 'A RPC bloqueia uma conta com activo incompatível');

SELECT throws_ok($sql$
  SELECT public.fkt_finance_settle_item(
    'f9200000-0000-4000-8000-000000000001',
    'f9400000-0000-4000-8000-000000000002',
    'f9300000-0000-4000-8000-000000000001',
    -1,'2026-12-17',NULL
  )
$sql$, '22023', NULL, 'A RPC rejeita montantes nulos ou não positivos');

SELECT lives_ok($sql$
  SELECT public.fkt_finance_settle_item(
    'f9200000-0000-4000-8000-000000000001',
    'f9400000-0000-4000-8000-000000000002',
    'f9300000-0000-4000-8000-000000000001',
    25,'2026-12-17',NULL
  )
$sql$, 'Pagamento parcial de compromisso a pagar é aceite');
SELECT is((SELECT count(*)::integer FROM public.finance_transactions
  WHERE item_id='f9400000-0000-4000-8000-000000000002'
    AND transaction_type='expense' AND amount=25),1,
  'A liquidação de compromisso a pagar cria movimento de despesa');

SELECT lives_ok($sql$
  SELECT public.fkt_finance_grant_capability(
    'f9200000-0000-4000-8000-000000000001',
    'f9100000-0000-4000-8000-000000000002',
    'manage_transactions',
    'Teste: falta manage_items'
  )
$sql$, 'Owner consegue conceder uma capacidade financeira específica');

SELECT set_config('request.jwt.claim.sub','f9100000-0000-4000-8000-000000000002',true);
SELECT throws_ok($sql$
  SELECT public.fkt_finance_settle_item(
    'f9200000-0000-4000-8000-000000000001',
    'f9400000-0000-4000-8000-000000000001',
    'f9300000-0000-4000-8000-000000000001',
    1,'2026-12-17',NULL
  )
$sql$, '42501', NULL, 'Membro sem capacidades não pode liquidar compromissos');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
