-- FKT Inspect — lot capability RPC contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(12);

SELECT has_function(
  'public','inspect_get_lot_capabilities',ARRAY['uuid'],
  'RPC de capacidades de operações de lote'
);
SELECT ok(
  has_function_privilege('authenticated','public.inspect_get_lot_capabilities(uuid)','EXECUTE'),
  'authenticated pode consultar as próprias capacidades'
);
SELECT ok(
  NOT has_function_privilege('anon','public.inspect_get_lot_capabilities(uuid)','EXECUTE'),
  'anon não pode consultar capacidades'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.inspect_establishment_memberships','SELECT'),
  'RPC não exige nem concede leitura directa de memberships'
);
SELECT ok(
  (SELECT pg_get_functiondef('public.inspect_get_lot_capabilities(uuid)'::regprocedure) LIKE '%private.inspect_can_read_establishment_history%'
   AND pg_get_functiondef('public.inspect_get_lot_capabilities(uuid)'::regprocedure) LIKE '%ARRAY[''staff'']%'),
  'Leitura aceita os mesmos perfis da RPC de rastreabilidade'
);
SELECT ok(
  (SELECT pg_get_functiondef('public.inspect_get_lot_capabilities(uuid)'::regprocedure) LIKE '%ARRAY[''manager'',''haccp_responsible'',''staff'']%'),
  'Utilização e abertura seguem os papéis operacionais'
);
SELECT ok(
  (SELECT pg_get_functiondef('public.inspect_get_lot_capabilities(uuid)'::regprocedure) LIKE '%ARRAY[''manager'',''haccp_responsible'']%'),
  'Devolução e eliminação exigem gestão ou responsável HACCP'
);
SELECT ok(
  (SELECT pg_get_functiondef('public.inspect_get_lot_capabilities(uuid)'::regprocedure) LIKE '%origin_type = ''supplier''%'
   AND pg_get_functiondef('public.inspect_get_lot_capabilities(uuid)'::regprocedure) LIKE '%supplier_id IS NOT NULL%'),
  'Devolução só aparece para lotes de fornecedor'
);
SELECT ok(
  (SELECT pg_get_functiondef('public.inspect_get_lot_capabilities(uuid)'::regprocedure) LIKE '%v_lot.status = ''active''%'),
  'Capacidades de escrita dependem do estado activo do lote'
);
SELECT ok(
  (SELECT pg_get_functiondef('public.inspect_get_lot_capabilities(uuid)'::regprocedure) LIKE '%auth.uid()%'
   AND pg_get_functiondef('public.inspect_get_lot_capabilities(uuid)'::regprocedure) NOT LIKE '%_user_id%'
   AND pg_get_functiondef('public.inspect_get_lot_capabilities(uuid)'::regprocedure) NOT LIKE '%_role%'),
  'Actor e papel não são fornecidos pelo cliente'
);
SELECT ok(
  (SELECT pg_get_functiondef('public.inspect_get_lot_capabilities(uuid)'::regprocedure) LIKE '%Sem acesso ao histórico deste lote%'),
  'Sem autorização de leitura a RPC não revela capacidades do lote'
);
SELECT ok(
  (SELECT pg_get_functiondef('public.inspect_get_lot_capabilities(uuid)'::regprocedure) LIKE '%SET search_path = ''''%'),
  'RPC privilegiada usa search_path vazio'
);

SELECT * FROM finish();
ROLLBACK;
