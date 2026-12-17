BEGIN;
SELECT plan(3);

SELECT has_function('private', 'validate_obras_ocorrencia_reference_version', ARRAY[]::text[],
  'Existe validação no servidor para a obra da versão documental.');
SELECT has_trigger('public', 'obras_ocorrencia_referencias',
  'obras_ocorrencia_referencias_validate_version',
  'A validação é aplicada em INSERT e nas alterações da versão/ocorrência/workspace.');
SELECT ok(
  position('v_version_obra_id <> v_occurrence_obra_id' in
    pg_get_functiondef('private.validate_obras_ocorrencia_reference_version()'::regprocedure)) > 0,
  'A validação compara a obra da versão com a obra da ocorrência.'
);

ROLLBACK;
