-- Generalise the legal workspace into typed dossiers without changing
-- the meaning or constraints of the existing judicial-proceeding nature field.
ALTER TABLE public.juridico_processos
  ADD COLUMN tipo_dossier text NOT NULL DEFAULT 'processo_judicial_administrativo';

ALTER TABLE public.juridico_processos
  ADD CONSTRAINT juridico_processos_tipo_dossier_check
  CHECK (tipo_dossier IN (
    'processo_judicial_administrativo',
    'contrato',
    'parecer_consulta',
    'investigacao_averiguacao',
    'due_diligence',
    'conformidade_regulatoria',
    'outro'
  ));

COMMENT ON COLUMN public.juridico_processos.tipo_dossier IS
  'Tipo funcional do dossier jurídico; tipo mantém a natureza do processo judicial/administrativo por compatibilidade.';
