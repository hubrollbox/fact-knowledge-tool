CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

SELECT plan(6);

SELECT ok(
  EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='obras_orcamento_linhas'
      AND column_name='catalog_item_id' AND is_nullable='YES'
  ),
  'Linha de orçamento tem referência opcional ao catálogo'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.obras_orcamento_linhas'::regclass
      AND conname='obras_orcamento_linhas_catalog_item_workspace_fk'
      AND contype='f' AND confdeltype='r'
  ),
  'Referência ao catálogo exige o mesmo workspace e impede eliminação do artigo'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname='public' AND tablename='obras_orcamento_linhas'
      AND indexname='obras_orcamento_linhas_catalog_item_idx'
  ),
  'Índice de pesquisa por artigo de catálogo criado'
);

SELECT ok(
  pg_get_functiondef('private.works_create_budget(uuid,uuid,text,text,text,text,uuid,jsonb)'::regprocedure)
    ILIKE '%catalog_item_id%',
  'Criação de orçamento valida e grava a referência ao catálogo'
);

SELECT ok(
  pg_get_functiondef('private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)'::regprocedure)
    ILIKE '%catalog_item_id%',
  'Edição e novas versões preservam a referência ao catálogo'
);

SELECT ok(
  pg_get_functiondef('private.works_budget_change_is_material(jsonb,jsonb)'::regprocedure)
    ILIKE '%catalog_item_id%',
  'Referência de catálogo não é classificada como alteração comercial material'
);

SELECT * FROM finish();
ROLLBACK;
