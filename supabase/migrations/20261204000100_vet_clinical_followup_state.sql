-- FKT Vet: explicit state for planned clinical follow-up.
BEGIN;

ALTER TABLE public.canil_registos_clinicos
  ADD COLUMN IF NOT EXISTS estado_acompanhamento text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS data_conclusao date;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.canil_registos_clinicos'::regclass
      AND conname='canil_registos_clinicos_estado_acompanhamento_check'
  ) THEN
    ALTER TABLE public.canil_registos_clinicos
      ADD CONSTRAINT canil_registos_clinicos_estado_acompanhamento_check
      CHECK (estado_acompanhamento IN ('pending', 'completed', 'cancelled'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.canil_registos_clinicos'::regclass
      AND conname='canil_registos_clinicos_data_conclusao_check'
  ) THEN
    ALTER TABLE public.canil_registos_clinicos
      ADD CONSTRAINT canil_registos_clinicos_data_conclusao_check
      CHECK (
        (estado_acompanhamento = 'completed' AND data_conclusao IS NOT NULL)
        OR (estado_acompanhamento <> 'completed' AND data_conclusao IS NULL)
      );
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_canil_clinico_followup_pending
  ON public.canil_registos_clinicos (workspace_id, data_proxima)
  WHERE estado_acompanhamento = 'pending' AND data_proxima IS NOT NULL;

COMMENT ON COLUMN public.canil_registos_clinicos.estado_acompanhamento IS
  'Estado do acompanhamento associado à data_proxima: pending, completed ou cancelled.';
COMMENT ON COLUMN public.canil_registos_clinicos.data_conclusao IS
  'Data em que o acompanhamento previsto foi assinalado como concluído.';

COMMIT;
