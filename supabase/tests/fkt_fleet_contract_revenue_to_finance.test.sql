-- End-to-end Fleet contractual receivable -> Core Finance -> partial/total receipt.
-- Fixtures are isolated in a transaction and rolled back; never uses production data.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES ('f9950000-0000-4000-8000-000000000001','authenticated','authenticated',
  'fleet-revenue-owner@example.test','{}'::jsonb,now(),now());

INSERT INTO public.fkt_account_approvals
  (user_id,status,reviewed_at,reviewed_by,review_note)
VALUES ('f9950000-0000-4000-8000-000000000001','approved',now(),
  'f9950000-0000-4000-8000-000000000001','Fleet contractual revenue integration test')
ON CONFLICT (user_id) DO UPDATE SET status='approved',reviewed_at=now(),
  reviewed_by='f9950000-0000-4000-8000-000000000001',
  review_note='Fleet contractual revenue integration test';

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('f9960000-0000-4000-8000-000000000001',
  'f9950000-0000-4000-8000-000000000001','obras','Fleet revenue integration test');

INSERT INTO public.workspace_modules
  (workspace_id,module_slug,is_active,activated_at,activated_by)
VALUES ('f9960000-0000-4000-8000-000000000001','fleet',true,now(),
  'f9950000-0000-4000-8000-000000000001');

INSERT INTO public.core_entities (id,workspace_id,entity_type,name,created_by)
VALUES ('f9970000-0000-4000-8000-000000000001',
  'f9960000-0000-4000-8000-000000000001','organization',
  'Contraparte Fleet de teste','f9950000-0000-4000-8000-000000000001');

INSERT INTO public.fleet_contracts
  (id,workspace_id,counterparty_entity_id,contract_type,reference,status,created_by)
VALUES ('f9980000-0000-4000-8000-000000000001',
  'f9960000-0000-4000-8000-000000000001',
  'f9970000-0000-4000-8000-000000000001',
  'Contrato de exploração','FLEET-REV-TEST','active',
  'f9950000-0000-4000-8000-000000000001');

INSERT INTO public.fleet_contract_versions
  (id,workspace_id,contract_id,version_number,valid_from,terms,created_by)
VALUES ('f9990000-0000-4000-8000-000000000001',
  'f9960000-0000-4000-8000-000000000001',
  'f9980000-0000-4000-8000-000000000001',1,'2026-12-01',
  '{"summary":"Condições de teste"}'::jsonb,
  'f9950000-0000-4000-8000-000000000001');

INSERT INTO public.finance_accounts
  (id,workspace_id,name,account_type,asset_code,opening_balance,created_by)
VALUES ('f9940000-0000-4000-8000-000000000001',
  'f9960000-0000-4000-8000-000000000001',
  'Conta EUR Fleet teste','bank','EUR',0,
  'f9950000-0000-4000-8000-000000000001');

SELECT plan(15);

SELECT has_table('public','fleet_contract_revenue_commitments',
  'Tabela de compromissos de receita contratual existe');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger
  WHERE tgrelid='public.fleet_contract_revenue_commitments'::regclass
    AND tgname='fleet_contract_revenue_create_finance_item' AND NOT tgisinternal
), 'Trigger de integração Fleet -> Finance existe');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',
  'f9950000-0000-4000-8000-000000000001',true);

SELECT lives_ok($sql$
  INSERT INTO public.fleet_contract_revenue_commitments
    (id,workspace_id,contract_id,contract_version_id,description,amount,asset_code,due_date)
  VALUES (
    'f9930000-0000-4000-8000-000000000001',
    'f9960000-0000-4000-8000-000000000001',
    'f9980000-0000-4000-8000-000000000001',
    'f9990000-0000-4000-8000-000000000001',
    'Renda contratual acordada',100,'EUR','2027-12-31'
  )
$sql$, 'Owner regista um compromisso de receita a partir da versão contratual');

SELECT is((SELECT count(*)::integer FROM public.finance_items
  WHERE workspace_id='f9960000-0000-4000-8000-000000000001'
    AND source_module='fleet'
    AND source_record_id='f9930000-0000-4000-8000-000000000001'),1,
  'É criado exactamente um compromisso na Tesouraria');
SELECT is((SELECT item_type FROM public.finance_items
  WHERE source_module='fleet'
    AND source_record_id='f9930000-0000-4000-8000-000000000001'),'receivable',
  'O compromisso Fleet gera um recebível, não um recebimento');
SELECT is((SELECT amount FROM public.finance_items
  WHERE source_module='fleet'
    AND source_record_id='f9930000-0000-4000-8000-000000000001'),100::numeric,
  'O montante acordado é preservado');
SELECT is((SELECT entity_id FROM public.finance_items
  WHERE source_module='fleet'
    AND source_record_id='f9930000-0000-4000-8000-000000000001'),
  'f9970000-0000-4000-8000-000000000001'::uuid,
  'O recebível fica ligado à contraparte do contrato');
SELECT is((SELECT count(*)::integer FROM public.finance_transactions
  WHERE item_id=(SELECT id FROM public.finance_items
    WHERE source_module='fleet'
      AND source_record_id='f9930000-0000-4000-8000-000000000001')),0,
  'Criar o compromisso não cria movimento de caixa ou banco');

SELECT lives_ok($sql$
  SELECT public.fkt_finance_settle_item(
    'f9960000-0000-4000-8000-000000000001',
    (SELECT id FROM public.finance_items WHERE source_module='fleet'
      AND source_record_id='f9930000-0000-4000-8000-000000000001'),
    'f9940000-0000-4000-8000-000000000001',
    40,'2027-12-15',NULL
  )
$sql$, 'Recebimento parcial do compromisso contratual é aceite');

SELECT is((SELECT sum(amount) FROM public.finance_allocations
  WHERE item_id=(SELECT id FROM public.finance_items WHERE source_module='fleet'
    AND source_record_id='f9930000-0000-4000-8000-000000000001')),40::numeric,
  'A alocação regista o recebimento parcial de 40');
SELECT is((SELECT count(*)::integer FROM public.finance_transactions
  WHERE item_id=(SELECT id FROM public.finance_items WHERE source_module='fleet'
    AND source_record_id='f9930000-0000-4000-8000-000000000001')
    AND transaction_type='income' AND amount=40),1,
  'O recebimento parcial cria um movimento income ligado ao compromisso');

SELECT lives_ok($sql$
  SELECT public.fkt_finance_settle_item(
    'f9960000-0000-4000-8000-000000000001',
    (SELECT id FROM public.finance_items WHERE source_module='fleet'
      AND source_record_id='f9930000-0000-4000-8000-000000000001'),
    'f9940000-0000-4000-8000-000000000001',
    60,'2027-12-16',NULL
  )
$sql$, 'Recebimento final do saldo contratual é aceite');

SELECT is((SELECT sum(amount) FROM public.finance_allocations
  WHERE item_id=(SELECT id FROM public.finance_items WHERE source_module='fleet'
    AND source_record_id='f9930000-0000-4000-8000-000000000001')),100::numeric,
  'A soma dos recebimentos corresponde ao compromisso total');
SELECT is((SELECT count(*)::integer FROM public.finance_transactions
  WHERE item_id=(SELECT id FROM public.finance_items WHERE source_module='fleet'
    AND source_record_id='f9930000-0000-4000-8000-000000000001')
    AND transaction_type='income'),2,
  'Os dois recebimentos ficam registados como movimentos distintos');
SELECT throws_ok($sql$
  SELECT public.fkt_finance_settle_item(
    'f9960000-0000-4000-8000-000000000001',
    (SELECT id FROM public.finance_items WHERE source_module='fleet'
      AND source_record_id='f9930000-0000-4000-8000-000000000001'),
    'f9940000-0000-4000-8000-000000000001',
    0.01,'2027-12-17',NULL
  )
$sql$, '22023', NULL, 'A Tesouraria impede receber acima do valor contratual');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
