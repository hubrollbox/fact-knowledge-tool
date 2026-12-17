-- Issue #37: marker schema, revision binding, workspace isolation and immutability.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(10);

SELECT has_table('public', 'obras_planta_marcacoes',
  'Existe uma tabela própria para marcações persistentes em plantas.');
SELECT has_column('public', 'obras_planta_marcacoes', 'documento_versao_id',
  'Cada marcação identifica a revisão exacta do desenho.');
SELECT has_column('public', 'obras_planta_marcacoes', 'x',
  'A posição horizontal é guardada como coordenada normalizada.');
SELECT has_column('public', 'obras_planta_marcacoes', 'y',
  'A posição vertical é guardada como coordenada normalizada.');
SELECT has_index('public', 'obras_planta_marcacoes',
  'obras_planta_marcacoes_obra_versao_idx',
  'As marcações podem ser consultadas por obra e revisão.');
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.obras_planta_marcacoes'::regclass),
  'A tabela de marcações tem RLS activa.'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'obras_planta_marcacoes' AND policyname = 'obras_planta_marcacoes_select')
  AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'obras_planta_marcacoes' AND policyname = 'obras_planta_marcacoes_insert')
  AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'obras_planta_marcacoes' AND policyname = 'obras_planta_marcacoes_update')
  AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'obras_planta_marcacoes' AND policyname = 'obras_planta_marcacoes_delete'),
  'Leitura e escrita estão limitadas pelas permissões Works do workspace.'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.obras_planta_marcacoes'::regclass AND conname = 'obras_planta_marcacoes_documento_fkey')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.obras_planta_marcacoes'::regclass AND conname = 'obras_planta_marcacoes_versao_fkey')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.obras_planta_marcacoes'::regclass AND conname = 'obras_planta_marcacoes_ocorrencia_fkey'),
  'Desenho, revisão e ocorrência têm integridade referencial.'
);
SELECT ok(
  position('A revisão indicada não pertence ao desenho seleccionado' in pg_get_functiondef('private.validate_obras_planta_marcacao()'::regprocedure)) > 0
  AND position('v_documento_categoria <> ''desenho_tecnico''' in pg_get_functiondef('private.validate_obras_planta_marcacao()'::regprocedure)) > 0,
  'O servidor só aceita revisões do desenho técnico correspondente.'
);
SELECT ok(
  position('NEW.documento_versao_id <> OLD.documento_versao_id' in pg_get_functiondef('private.validate_obras_planta_marcacao()'::regprocedure)) > 0,
  'A revisão de origem da marcação não pode ser alterada.'
);

SELECT * FROM finish();
ROLLBACK;
