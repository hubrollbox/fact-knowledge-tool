-- Structural checks for reviewable variable Fleet calculations.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(12);

SELECT has_table('public','fleet_import_calculations',
  'Existe a tabela de propostas de cálculo Fleet');
SELECT ok(
  (SELECT relrowsecurity FROM pg_class
   WHERE oid='public.fleet_import_calculations'::regclass),
  'As propostas têm RLS activa'
);
SELECT ok(
  has_table_privilege('authenticated','public.fleet_import_calculations','SELECT')
  AND NOT has_table_privilege('authenticated','public.fleet_import_calculations','INSERT')
  AND NOT has_table_privilege('authenticated','public.fleet_import_calculations','UPDATE')
  AND NOT has_table_privilege('authenticated','public.fleet_import_calculations','DELETE'),
  'Utilizadores só consultam propostas; a criação é feita pelo RPC'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_policy
    WHERE polrelid='public.fleet_import_calculations'::regclass
      AND polname='fleet_import_calculations_select'),
  'A leitura tem política explícita'
);
SELECT ok(
  has_function('public','fkt_fleet_calculate_import_row',
    ARRAY['uuid','uuid','uuid','uuid']),
  'Existe o RPC de cálculo por linha e componente'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc
   WHERE oid='public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure),
  'O RPC executa com SECURITY DEFINER'
);
SELECT ok(
  has_function_privilege('authenticated',
    'public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon',
    'public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)','EXECUTE'),
  'Só utilizadores autenticados podem solicitar cálculos'
);
SELECT ok(
  position('manage_fleet' in pg_get_functiondef(
    'public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0
  AND position('view_economics' in pg_get_functiondef(
    'public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0,
  'O RPC exige permissões de gestão Fleet e acesso económico'
);
SELECT ok(
  position('row_status <> ''accepted''' in pg_get_functiondef(
    'public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0,
  'Só linhas previamente aceites podem ser calculadas'
);
SELECT ok(
  position('gross_amount' in pg_get_functiondef(
    'public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0
  AND position('net_payout' in pg_get_functiondef(
    'public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0,
  'A base pode ser receita bruta ou valor líquido'
);
SELECT ok(
  position('pending_review' in pg_get_functiondef(
    'public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0
  AND position('ON CONFLICT' in pg_get_functiondef(
    'public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))>0,
  'O cálculo fica pendente de revisão e é idempotente por linha/componente'
);
SELECT ok(
  position('finance_items' in pg_get_functiondef(
    'public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)'::regprocedure))=0,
  'O cálculo não cria movimentos na Tesouraria'
);

SELECT * FROM finish();
