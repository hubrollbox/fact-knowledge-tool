-- FKT Lex: distinguish manually entered deadlines from externally calculated proposals.
-- No statutory deadline is calculated by this migration or by this schema.
ALTER TABLE public.juridico_prazos
  ADD COLUMN IF NOT EXISTS origem_tipo text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS data_inicio_contagem date,
  ADD COLUMN IF NOT EXISTS regra_contagem text,
  ADD COLUMN IF NOT EXISTS fundamento_legal text,
  ADD COLUMN IF NOT EXISTS data_limite_proposta date,
  ADD COLUMN IF NOT EXISTS estado_validacao text NOT NULL DEFAULT 'nao_aplicavel',
  ADD COLUMN IF NOT EXISTS validado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS validado_em timestamptz,
  ADD COLUMN IF NOT EXISTS notas_calculo text,
  ADD COLUMN IF NOT EXISTS responsavel_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.juridico_prazos
  ADD CONSTRAINT juridico_prazos_origem_tipo_check
    CHECK (origem_tipo IN ('manual','calculo_externo')),
  ADD CONSTRAINT juridico_prazos_regra_contagem_check
    CHECK (regra_contagem IS NULL OR regra_contagem IN ('dias_corridos','dias_uteis','meses','anos','especial')),
  ADD CONSTRAINT juridico_prazos_estado_validacao_check
    CHECK (estado_validacao IN ('nao_aplicavel','por_validar','confirmado','rejeitado')),
  ADD CONSTRAINT juridico_prazos_external_calculation_metadata_check
    CHECK (
      origem_tipo = 'manual'
      OR (
        data_inicio_contagem IS NOT NULL
        AND regra_contagem IS NOT NULL
        AND fundamento_legal IS NOT NULL
        AND length(btrim(fundamento_legal)) > 0
        AND data_limite_proposta IS NOT NULL
        AND estado_validacao <> 'nao_aplicavel'
      )
    ),
  ADD CONSTRAINT juridico_prazos_validation_audit_check
    CHECK (
      estado_validacao <> 'confirmado'
      OR (validado_por IS NOT NULL AND validado_em IS NOT NULL)
    );

CREATE INDEX juridico_prazos_responsavel_idx
  ON public.juridico_prazos(workspace_id, responsavel_id, data_limite)
  WHERE estado = 'pendente';
CREATE INDEX juridico_prazos_validation_idx
  ON public.juridico_prazos(workspace_id, estado_validacao, data_limite)
  WHERE estado = 'pendente';
