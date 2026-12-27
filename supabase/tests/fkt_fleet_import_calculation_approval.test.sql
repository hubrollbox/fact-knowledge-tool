CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(11);

SELECT ok(
  EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='fleet_import_calculations'
      AND column_name='finance_item_id'),
  'A proposta guarda o compromisso Tesouraria associado'
);
SELECT ok(
  EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='fleet_import_calculations'
      AND column_name='reviewed_by')
  AND EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='fleet_import_calculations'
      AND column_name='reviewed_at'),
  'A decisão de revisão identifica autor e data'
);
SELECT ok(
  has_function('public','fkt_fleet_review_import_calculation',ARRAY['uuid','uuid','text']),
  'Existe RPC para aprovar ou rejeitar uma proposta'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc
   WHERE oid='public.fkt_fleet_review_import_calculation(uuid,uuid,text)'::regprocedure),
  'O RPC de revisão usa SECURITY DEFINER'
);
SELECT ok(
  has_function_privilege('authenticated',
    'public.fkt_fleet_review_import_calculation(uuid,uuid,text)','EXECUTE')
  AND NOT has_function_privilege('anon',
    'public.fkt_fleet_review_import_calculation(uuid,uuid,text)','EXECUTE'),
  'Só utilizadores autenticados podem rever propostas'
);
SELECT ok(
  position('manage_fleet' in pg_get_functiondef(
    'public.fkt_fleet_review_import_calculation(uuid,uuid,text)'::regprocedure))>0
  AND position('view_economics' in pg_get_functiondef(
    'public.fkt_fleet_review_import_calculation(uuid,uuid,text)'::regprocedure))>0,
  'A revisão exige permissões Fleet e acesso económico'
);
SELECT ok(
  position('manage_items' in pg_get_functiondef(
    'public.fkt_fleet_review_import_calculation(uuid,uuid,text)'::regprocedure))>0,
  'A aprovação exige permissão de gestão de compromissos financeiros'
);
SELECT ok(
  position('finance_items' in pg_get_functiondef(
    'public.fkt_fleet_review_import_calculation(uuid,uuid,text)'::regprocedure))>0
  AND position('source_record_id' in pg_get_functiondef(
    'public.fkt_fleet_review_import_calculation(uuid,uuid,text)'::regprocedure))>0,
  'A aprovação cria um compromisso Tesouraria ligado à proposta'
);
SELECT ok(
  position('ON CONFLICT' in pg_get_functiondef(
    'public.fkt_fleet_review_import_calculation(uuid,uuid,text)'::regprocedure))>0,
  'A aprovação é protegida contra duplicação'
);
SELECT ok(
  position('status=''pending_review''' in pg_get_functiondef(
    'public.fkt_fleet_review_import_calculation(uuid,uuid,text)'::regprocedure))>0,
  'Só propostas pendentes podem receber uma nova decisão'
);
SELECT ok(
  position('finance_transactions' in pg_get_functiondef(
    'public.fkt_fleet_review_import_calculation(uuid,uuid,text)'::regprocedure))=0,
  'A aprovação não regista recebimentos ou pagamentos'
);

SELECT * FROM finish();
