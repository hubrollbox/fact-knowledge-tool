CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(15);

SELECT has_table('public','fleet_import_calculations','Existe a tabela de cálculos de importação Fleet');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_import_calculations'::regclass),'RLS activa nos cálculos');
SELECT ok(
  has_table_privilege('authenticated','public.fleet_import_calculations','SELECT')
  AND NOT has_table_privilege('authenticated','public.fleet_import_calculations','INSERT')
  AND NOT has_table_privilege('authenticated','public.fleet_import_calculations','UPDATE')
  AND NOT has_table_privilege('authenticated','public.fleet_import_calculations','DELETE'),
  'Clientes só podem consultar os cálculos directamente'
);
SELECT ok(has_function('public','fkt_fleet_calculate_import_row',ARRAY['uuid','uuid','uuid','uuid']),'RPC de cálculo por linha existe');
SELECT ok(has_function('public','fkt_fleet_review_import_calculation',ARRAY['uuid','uuid','text','text']),'RPC de aprovação/rejeição existe');
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='public.fkt_fleet_review_import_calculation(uuid,uuid,text,text)'::regprocedure),
  'Ambos os RPC executam com SECURITY DEFINER'
);
SELECT ok(
  has_function_privilege('authenticated','public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)','EXECUTE')
  AND has_function_privilege('authenticated','public.fkt_fleet_review_import_calculation(uuid,uuid,text,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_fleet_review_import_calculation(uuid,uuid,text,text)','EXECUTE'),
  'Só utilizadores autenticados podem chamar os RPC'
);
SELECT ok(
  position('manage_fleet' in pg_get_functiondef('public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0
  AND position('view_economics' in pg_get_functiondef('public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0,
  'O cálculo exige permissões Fleet e económicas'
);
SELECT ok(position('row_status <> ''accepted''' in pg_get_functiondef('public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0,'Só linhas aceites podem ser calculadas');
SELECT ok(
  position('gross_amount' in pg_get_functiondef('public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0
  AND position('net_payout' in pg_get_functiondef('public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0,
  'Suporta bases bruta e líquida'
);
SELECT ok(
  position('pending_review' in pg_get_functiondef('public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0
  AND position('ON CONFLICT' in pg_get_functiondef('public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0,
  'Cálculo fica pendente de revisão e é idempotente'
);
SELECT ok(position('finance_items' in pg_get_functiondef('public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))=0,'Calcular não cria compromisso financeiro');
SELECT ok(
  position('finance_items' in pg_get_functiondef('public.fkt_fleet_review_import_calculation(uuid,uuid,text,text)'::regprocedure))>0
  AND position('manage_items' in pg_get_functiondef('public.fkt_fleet_review_import_calculation(uuid,uuid,text,text)'::regprocedure))>0,
  'A aprovação cria compromisso apenas com permissão Tesouraria'
);
SELECT ok(
  position('ON CONFLICT' in pg_get_functiondef('public.fkt_fleet_review_import_calculation(uuid,uuid,text,text)'::regprocedure))>0
  AND position('source_record_id' in pg_get_functiondef('public.fkt_fleet_review_import_calculation(uuid,uuid,text,text)'::regprocedure))>0,
  'A aprovação impede compromissos duplicados'
);
SELECT ok(
  position('receivable' in pg_get_functiondef('public.fkt_fleet_review_import_calculation(uuid,uuid,text,text)'::regprocedure))>0
  AND position('payable' in pg_get_functiondef('public.fkt_fleet_review_import_calculation(uuid,uuid,text,text)'::regprocedure))>0,
  'A aprovação respeita a direcção a receber ou a pagar'
);

SELECT * FROM finish();
