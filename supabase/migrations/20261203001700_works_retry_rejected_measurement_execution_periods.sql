-- FKT Works #139: a rejected/cancelled record must remain in the audit history
-- without permanently reserving its period. Active records still have a
-- database-enforced unique period per work and approved contract version.
ALTER TABLE public.obras_medicoes
  DROP CONSTRAINT IF EXISTS obras_medicoes_period_unique;

ALTER TABLE public.obras_execucoes
  DROP CONSTRAINT IF EXISTS obras_execucoes_period_unique;

CREATE UNIQUE INDEX IF NOT EXISTS obras_medicoes_active_period_unique
  ON public.obras_medicoes (
    workspace_id, obra_id, versao_contratual_id, periodo_inicio, periodo_fim
  )
  WHERE estado NOT IN ('rejeitada', 'cancelada');

CREATE UNIQUE INDEX IF NOT EXISTS obras_execucoes_active_period_unique
  ON public.obras_execucoes (
    workspace_id, obra_id, versao_contratual_id, periodo_inicio, periodo_fim
  )
  WHERE estado NOT IN ('rejeitada', 'cancelada');
