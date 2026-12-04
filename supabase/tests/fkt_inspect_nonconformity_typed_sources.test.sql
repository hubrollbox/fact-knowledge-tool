-- FKT Inspect: typed NC source links, scope FKs and least privilege.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;

BEGIN;
SELECT plan(31);

SELECT has_table('public','inspect_nonconformity_sources','Tabela de origens tipadas existe');

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_nonconformity_sources'::regclass),
  'RLS activa nas origens tipadas'
);

SELECT ok(NOT has_table_privilege('anon','public.inspect_nonconformity_sources','SELECT')
 AND NOT has_table_privilege('anon','public.inspect_nonconformity_sources','INSERT'),
 'anon não tem acesso');

SELECT ok(has_table_privilege('authenticated','public.inspect_nonconformity_sources','SELECT')
 AND has_any_column_privilege('authenticated','public.inspect_nonconformity_sources','INSERT'),
 'authenticated tem leitura e inserção por colunas');

SELECT ok(NOT has_table_privilege('authenticated','public.inspect_nonconformity_sources','UPDATE')
 AND NOT has_table_privilege('authenticated','public.inspect_nonconformity_sources','DELETE'),
 'ligações não podem ser alteradas nem apagadas directamente');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_sources'::regclass AND conname='inspect_nonconformity_sources_nc_scope_fk' AND contype='f'),
 'FK composta para a NC');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_sources'::regclass AND conname='inspect_nonconformity_sources_audit_scope_fk' AND contype='f'),
 'FK composta para auditoria e estabelecimento');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_sources'::regclass AND conname='inspect_nonconformity_sources_audit_result_fk' AND contype='f'),
 'FK composta para resultado de auditoria');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_sources'::regclass AND conname='inspect_nonconformity_sources_monitoring_fk' AND contype='f'),
 'FK composta para registo de monitorização');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_sources'::regclass AND conname='inspect_nonconformity_sources_cleaning_fk' AND contype='f'),
 'FK composta para registo de higienização');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_sources'::regclass AND conname='inspect_nonconformity_sources_receipt_fk' AND contype='f'),
 'FK composta para linha de recepção');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_sources'::regclass AND conname='inspect_nonconformity_sources_lot_event_fk' AND contype='f'),
 'FK composta para evento de lote');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_lot_events'::regclass AND conname='inspect_lot_events_id_scope_unique' AND contype='u'),
 'evento de lote tem chave candidata composta');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_sources'::regclass AND conname='inspect_nonconformity_sources_exactly_one_source_check' AND contype='c'),
 'cada ligação exige exactamente uma origem coerente');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_sources'::regclass AND conname='inspect_nonconformity_sources_source_kind_check' AND contype='c'),
 'tipo de origem limitado ao catálogo');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_nonconformity_sources_audit_result_unique'),
 'resultado de auditoria só pode ser ligado uma vez');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_nonconformity_sources_monitoring_unique'),
 'registo de monitorização só pode ser ligado uma vez');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_nonconformity_sources_cleaning_unique'),
 'registo de higienização só pode ser ligado uma vez');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_nonconformity_sources_receipt_unique'),
 'linha de recepção só pode ser ligada uma vez');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_nonconformity_sources_lot_event_unique'),
 'evento de lote só pode ser ligado uma vez');

SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='inspect_nonconformity_sources' AND policyname='inspect_nonconformity_sources_select_management' AND cmd='SELECT'),
 'leitura limitada a manager/responsável HACCP');

SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='inspect_nonconformity_sources' AND policyname='inspect_nonconformity_sources_insert_management' AND cmd='INSERT'),
 'criação limitada a manager/responsável HACCP');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_events'::regclass AND conname='inspect_nonconformity_events_event_type_check' AND pg_get_constraintdef(oid) LIKE '%source_linked%'),
 'histórico reconhece evento de origem ligada');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformity_sources'::regclass AND tgname='inspect_nonconformity_sources_event' AND NOT tgisinternal),
 'ligação de origem cria evento de histórico');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='private.inspect_record_nonconformity_source_link()'::regprocedure)
 AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.inspect_record_nonconformity_source_link()'::regprocedure)
 AND NOT has_function_privilege('anon','private.inspect_record_nonconformity_source_link()','EXECUTE')
 AND NOT has_function_privilege('authenticated','private.inspect_record_nonconformity_source_link()','EXECUTE'),
 'trigger privilegiado tem search_path vazio e não é invocável pelo cliente');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformity_sources'::regclass AND tgname='inspect_nonconformity_sources_immutable' AND NOT tgisinternal),
 'origens ligadas são imutáveis mesmo fora das operações normais da API');


SELECT has_function(
  'public',
  'inspect_create_nonconformity_from_source',
  ARRAY['uuid','uuid','text','text','text','text','timestamp with time zone','text','uuid','text'],
  'RPC transaccional de criação de NC e origem existe'
);

SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid =
    'public.inspect_create_nonconformity_from_source(uuid,uuid,text,text,text,text,timestamp with time zone,text,uuid,text)'::regprocedure),
  'RPC usa SECURITY INVOKER'
);

SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid =
    'public.inspect_create_nonconformity_from_source(uuid,uuid,text,text,text,text,timestamp with time zone,text,uuid,text)'::regprocedure),
  'RPC usa search_path vazio'
);

SELECT ok(
  has_function_privilege('authenticated',
    'public.inspect_create_nonconformity_from_source(uuid,uuid,text,text,text,text,timestamp with time zone,text,uuid,text)',
    'EXECUTE')
  AND NOT has_function_privilege('anon',
    'public.inspect_create_nonconformity_from_source(uuid,uuid,text,text,text,text,timestamp with time zone,text,uuid,text)',
    'EXECUTE'),
  'RPC executável apenas por authenticated e não por anon'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f',p.proowner))) a
    WHERE p.oid = 'public.inspect_create_nonconformity_from_source(uuid,uuid,text,text,text,text,timestamp with time zone,text,uuid,text)'::regprocedure
      AND a.grantee = 0
      AND a.privilege_type = 'EXECUTE'
  ),
  'PUBLIC não tem EXECUTE na RPC'
);

SELECT * FROM finish();
ROLLBACK;
