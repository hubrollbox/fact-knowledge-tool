-- FKT Inspect — server-authoritative receiving creation RPC contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(9);

SELECT ok(
  to_regprocedure('public.inspect_create_receipt(uuid,uuid,uuid,timestamptz,text,text)') IS NOT NULL,
  'RPC de criação do cabeçalho da recepção existe'
);
SELECT ok(
  to_regprocedure('public.inspect_add_receipt_item(uuid,uuid,numeric,text,numeric,text,text,text,text)') IS NOT NULL,
  'RPC de criação da linha da recepção existe'
);
SELECT ok(
  has_function_privilege('authenticated','public.inspect_create_receipt(uuid,uuid,uuid,timestamptz,text,text)','EXECUTE')
  AND has_function_privilege('authenticated','public.inspect_add_receipt_item(uuid,uuid,numeric,text,numeric,text,text,text,text)','EXECUTE'),
  'Utilizador autenticado pode invocar as duas RPCs'
);
SELECT ok(
  NOT has_function_privilege('anon','public.inspect_create_receipt(uuid,uuid,uuid,timestamptz,text,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.inspect_add_receipt_item(uuid,uuid,numeric,text,numeric,text,text,text,text)','EXECUTE'),
  'Utilizador anónimo não pode invocar as RPCs'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.inspect_receipts','INSERT'),
  'Cliente não cria cabeçalhos directamente'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.inspect_receipt_items','INSERT'),
  'Cliente não cria linhas directamente'
);
SELECT ok(
  (SELECT prosecdef AND proconfig @> ARRAY['search_path=""']
   FROM pg_proc WHERE oid='public.inspect_create_receipt(uuid,uuid,uuid,timestamptz,text,text)'::regprocedure)
  AND
  (SELECT prosecdef AND proconfig @> ARRAY['search_path=""']
   FROM pg_proc WHERE oid='public.inspect_add_receipt_item(uuid,uuid,numeric,text,numeric,text,text,text,text)'::regprocedure),
  'As RPCs usam SECURITY DEFINER com search_path fixo'
);
SELECT ok(
  (SELECT pg_get_functiondef('public.inspect_create_receipt(uuid,uuid,uuid,timestamptz,text,text)'::regprocedure)
    LIKE '%inspect_has_active_establishment_role%')
  AND
  (SELECT pg_get_functiondef('public.inspect_add_receipt_item(uuid,uuid,numeric,text,numeric,text,text,text,text)'::regprocedure)
    LIKE '%inspect_has_active_establishment_role%'),
  'As RPCs verificam o papel operacional no servidor'
);
SELECT ok(
  (SELECT pg_get_functiondef('public.inspect_add_receipt_item(uuid,uuid,numeric,text,numeric,text,text,text,text)'::regprocedure)
    LIKE '%FOR UPDATE%'),
  'A criação de linhas bloqueia o cabeçalho contra finalização concorrente'
);

SELECT * FROM finish();
ROLLBACK;
