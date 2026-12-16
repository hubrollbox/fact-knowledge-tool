-- FKT Finance: staged CSV imports, duplicate protection and explicit reconciliation.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('f9500000-0000-4000-8000-000000000001','authenticated','authenticated','finance-import-owner@example.test','{}'::jsonb,now(),now()),
 ('f9500000-0000-4000-8000-000000000002','authenticated','authenticated','finance-import-member@example.test','{}'::jsonb,now(),now());

INSERT INTO public.fkt_account_approvals(user_id,status,reviewed_at,reviewed_by,review_note)
VALUES
 ('f9500000-0000-4000-8000-000000000001','approved',now(),'f9500000-0000-4000-8000-000000000001','pgTAP bank import'),
 ('f9500000-0000-4000-8000-000000000002','approved',now(),'f9500000-0000-4000-8000-000000000001','pgTAP bank import')
ON CONFLICT(user_id) DO UPDATE SET status='approved',reviewed_at=now(),
 reviewed_by='f9500000-0000-4000-8000-000000000001',review_note='pgTAP bank import';

INSERT INTO public.workspaces(id,user_id,modulo,name)
VALUES ('f9600000-0000-4000-8000-000000000001','f9500000-0000-4000-8000-000000000001','obras','Finance bank import test');

INSERT INTO public.workspace_members(workspace_id,user_id,role)
VALUES ('f9600000-0000-4000-8000-000000000001','f9500000-0000-4000-8000-000000000002','viewer');

SELECT plan(28);

SELECT ok(to_regclass('public.finance_import_batches') IS NOT NULL,'Tabela de lotes de importação criada');
SELECT ok(to_regclass('public.finance_import_rows') IS NOT NULL,'Tabela de linhas de importação criada');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.finance_import_rows'::regclass),'RLS activo nas linhas importadas');
SELECT ok(NOT has_table_privilege('authenticated','public.finance_import_rows','INSERT'),'Cliente não pode inserir linhas directamente');

INSERT INTO public.finance_accounts(id,workspace_id,name,account_type,asset_code,opening_balance,created_by)
VALUES ('f9700000-0000-4000-8000-000000000001','f9600000-0000-4000-8000-000000000001',
 'Conta de teste','bank','EUR',0,'f9500000-0000-4000-8000-000000000001');

INSERT INTO public.finance_items(id,workspace_id,item_type,description,asset_code,amount,due_date,created_by)
VALUES ('f9800000-0000-4000-8000-000000000001','f9600000-0000-4000-8000-000000000001',
 'receivable','Serviço teste','EUR',100,'2026-12-20','f9500000-0000-4000-8000-000000000001');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','f9500000-0000-4000-8000-000000000001',true);

INSERT INTO public.finance_accounts(id,workspace_id,name,account_type,asset_code,opening_balance,created_by)
VALUES ('f9700000-0000-4000-8000-000000000001','f9600000-0000-4000-8000-000000000001',
 'Conta de teste','bank','EUR',0,'f9500000-0000-4000-8000-000000000001');

INSERT INTO public.finance_items(id,workspace_id,item_type,description,asset_code,amount,due_date,created_by)
VALUES ('f9800000-0000-4000-8000-000000000001','f9600000-0000-4000-8000-000000000001',
 'receivable','Serviço teste','EUR',100,'2026-12-20','f9500000-0000-4000-8000-000000000001');

SELECT ok((SELECT can_import AND can_reconcile FROM public.fkt_finance_bank_permissions('f9600000-0000-4000-8000-000000000001')),
 'Owner pode importar e reconciliar');

SELECT set_config('test.batch_id',public.fkt_finance_stage_import(
 'f9600000-0000-4000-8000-000000000001',
 'f9700000-0000-4000-8000-000000000001',
 'extrato.csv',
 '[{"row_number":2,"transaction_date":"2026-12-15","description":"Transferência cliente","transaction_type":"income","amount":50,"external_reference":"REF-001"}]'::jsonb,
 0
)::text,true);
SELECT is((SELECT status FROM public.finance_import_batches WHERE id=current_setting('test.batch_id')::uuid),'staged',
 'Importação fica em pré-visualização sem criar movimento');
SELECT is((SELECT status FROM public.finance_import_rows WHERE batch_id=current_setting('test.batch_id')::uuid AND row_number=2),'ready',
 'Linha validada fica pronta para confirmação');

SELECT set_config('test.confirm_result',public.fkt_finance_confirm_import(
 'f9600000-0000-4000-8000-000000000001',current_setting('test.batch_id')::uuid
)::text,true);
SELECT is((current_setting('test.confirm_result')::jsonb->>'imported')::integer,1,
 'Confirmação cria exactamente um movimento');
SELECT is((SELECT count(*)::integer FROM public.finance_transactions
 WHERE account_id='f9700000-0000-4000-8000-000000000001' AND external_reference='REF-001'),1,
 'Movimento importado fica associado à conta seleccionada');
SELECT is((SELECT status FROM public.finance_import_batches WHERE id=current_setting('test.batch_id')::uuid),'confirmed',
 'Lote fica marcado como confirmado');

SELECT set_config('test.duplicate_batch_id',public.fkt_finance_stage_import(
 'f9600000-0000-4000-8000-000000000001',
 'f9700000-0000-4000-8000-000000000001',
 'extrato-repetido.csv',
 '[{"row_number":2,"transaction_date":"2026-12-15","description":"Transferência cliente","transaction_type":"income","amount":50,"external_reference":"REF-001"}]'::jsonb,
 0
)::text,true);
SELECT is((SELECT status FROM public.finance_import_rows WHERE batch_id=current_setting('test.duplicate_batch_id')::uuid),'duplicate',
 'Fingerprint já importada é sinalizada como duplicada');
SELECT set_config('test.duplicate_result',public.fkt_finance_confirm_import(
 'f9600000-0000-4000-8000-000000000001',current_setting('test.duplicate_batch_id')::uuid
)::text,true);
SELECT is((current_setting('test.duplicate_result')::jsonb->>'imported')::integer,0,
 'Duplicado não cria segundo movimento');
SELECT is((current_setting('test.duplicate_result')::jsonb->>'duplicates')::integer,1,
 'A resposta contabiliza duplicados já detectados na pré-visualização');

SELECT set_config('test.no_reference_batch_id',public.fkt_finance_stage_import(
 'f9600000-0000-4000-8000-000000000001',
 'f9700000-0000-4000-8000-000000000001',
 'extrato-sem-referencias.csv',
 '[{"row_number":2,"transaction_date":"2026-12-17","description":"Compra repetida","transaction_type":"expense","amount":7},{"row_number":3,"transaction_date":"2026-12-17","description":"Compra repetida","transaction_type":"expense","amount":7}]'::jsonb,
 0
)::text,true);
SELECT is((public.fkt_finance_confirm_import(
 'f9600000-0000-4000-8000-000000000001',current_setting('test.no_reference_batch_id')::uuid
)->>'imported')::integer,2,
 'Movimentos idênticos sem referência bancária não são descartados automaticamente');
SELECT is((SELECT count(*)::integer FROM public.finance_transactions
 WHERE account_id='f9700000-0000-4000-8000-000000000001'
   AND description='Compra repetida' AND external_reference IS NULL),2,
 'As duas linhas sem referência ficam preservadas como movimentos distintos');

SELECT set_config('test.cancel_batch_id',public.fkt_finance_stage_import(
 'f9600000-0000-4000-8000-000000000001',
 'f9700000-0000-4000-8000-000000000001',
 'extrato-a-cancelar.csv',
 '[{"row_number":2,"transaction_date":"2026-12-16","description":"Pagamento a cancelar","transaction_type":"expense","amount":12,"external_reference":"REF-CANCEL"}]'::jsonb,
 0
)::text,true);
SELECT lives_ok($sql$
 SELECT public.fkt_finance_cancel_import(
  'f9600000-0000-4000-8000-000000000001',current_setting('test.cancel_batch_id')::uuid
 )
$sql$, 'Owner pode cancelar um lote ainda não confirmado');
SELECT is((SELECT status FROM public.finance_import_batches WHERE id=current_setting('test.cancel_batch_id')::uuid),'cancelled',
 'Lote cancelado não pode ser confirmado');
SELECT is((SELECT status FROM public.finance_import_rows WHERE batch_id=current_setting('test.cancel_batch_id')::uuid),'ignored',
 'Linhas de um lote cancelado ficam ignoradas');

SELECT lives_ok($sql$
 SELECT public.fkt_finance_reconcile_transaction(
  'f9600000-0000-4000-8000-000000000001',
  (SELECT transaction_id FROM public.finance_import_rows WHERE batch_id=current_setting('test.batch_id')::uuid),
  'f9800000-0000-4000-8000-000000000001',50
 )
$sql$, 'Reconciliação explícita associa o movimento ao compromisso');
SELECT is((SELECT sum(amount) FROM public.finance_allocations
 WHERE item_id='f9800000-0000-4000-8000-000000000001'),50::numeric,
 'Reconciliação guarda o montante confirmado pelo utilizador');

SELECT set_config('test.precision_batch_id',public.fkt_finance_stage_import(
 'f9600000-0000-4000-8000-000000000001',
 'f9700000-0000-4000-8000-000000000001',
 'extrato-precisao.csv',
 '[{"row_number":2,"transaction_date":"2026-12-18","description":"Recebimento precisão","transaction_type":"income","amount":20,"external_reference":"REF-PRECISION"}]'::jsonb,
 0
)::text,true);
SELECT public.fkt_finance_confirm_import(
 'f9600000-0000-4000-8000-000000000001',current_setting('test.precision_batch_id')::uuid
);
SELECT set_config('test.precision_tx',(
 SELECT transaction_id::text FROM public.finance_import_rows
 WHERE batch_id=current_setting('test.precision_batch_id')::uuid
),true);
SELECT throws_ok($sql$
 SELECT public.fkt_finance_reconcile_transaction(
  'f9600000-0000-4000-8000-000000000001',
  current_setting('test.precision_tx')::uuid,
  'f9800000-0000-4000-8000-000000000001',1.001
 )
$sql$,'22023',NULL,'Reconciliação respeita a precisão decimal do activo');
SELECT is((SELECT count(*)::integer FROM public.finance_allocations
 WHERE transaction_id=current_setting('test.precision_tx')::uuid),0,
 'Valor com precisão inválida não cria alocação');

SELECT set_config('request.jwt.claim.sub','f9500000-0000-4000-8000-000000000001',true);
SELECT lives_ok($sql$
 SELECT public.fkt_finance_grant_capability(
  'f9600000-0000-4000-8000-000000000001','f9500000-0000-4000-8000-000000000002','manage_imports',NULL
 )
$sql$, 'Owner pode delegar importação separadamente');
SELECT lives_ok($sql$
 SELECT public.fkt_finance_grant_capability(
  'f9600000-0000-4000-8000-000000000001','f9500000-0000-4000-8000-000000000002','reconcile_transactions',NULL
 )
$sql$, 'Owner pode delegar reconciliação separadamente');
SELECT set_config('request.jwt.claim.sub','f9500000-0000-4000-8000-000000000002',true);
SELECT ok(NOT (SELECT can_import FROM public.fkt_finance_bank_permissions('f9600000-0000-4000-8000-000000000001')),
 'Importação também exige a capacidade Consultar Finance');
SELECT ok(NOT (SELECT can_reconcile FROM public.fkt_finance_bank_permissions('f9600000-0000-4000-8000-000000000001')),
 'Reconciliação também exige a capacidade Consultar Finance');
SELECT throws_ok($sql$
 SELECT public.fkt_finance_stage_import(
  'f9600000-0000-4000-8000-000000000001',
  'f9700000-0000-4000-8000-000000000001','sem-acesso.csv',
  '[{"row_number":2,"transaction_date":"2026-12-15","description":"X","transaction_type":"income","amount":1}]'::jsonb,0
 )
$sql$,'42501',NULL,'Membro sem capacidade não pode importar');
SELECT throws_ok($sql$
 SELECT public.fkt_finance_reconcile_transaction(
  'f9600000-0000-4000-8000-000000000001',
  (SELECT transaction_id FROM public.finance_import_rows WHERE batch_id=current_setting('test.batch_id')::uuid),
  'f9800000-0000-4000-8000-000000000001',1
 )
$sql$,'42501',NULL,'Membro sem capacidade não pode reconciliar');

SELECT * FROM finish();
ROLLBACK;
