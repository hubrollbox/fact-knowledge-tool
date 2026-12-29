-- FKT Vet: enforce clinical date and cost invariants for new/changed rows.
-- NOT VALID avoids blocking rollout on legacy rows; PostgreSQL still enforces
-- these checks for every INSERT and UPDATE after the migration is applied.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.canil_registos_clinicos'::regclass
      AND conname = 'canil_clinico_data_proxima_nao_anterior_check'
  ) THEN
    ALTER TABLE public.canil_registos_clinicos
      ADD CONSTRAINT canil_clinico_data_proxima_nao_anterior_check
      CHECK (data_proxima IS NULL OR data_proxima >= data_registo)
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.canil_registos_clinicos'::regclass
      AND conname = 'canil_clinico_data_conclusao_nao_anterior_check'
  ) THEN
    ALTER TABLE public.canil_registos_clinicos
      ADD CONSTRAINT canil_clinico_data_conclusao_nao_anterior_check
      CHECK (data_conclusao IS NULL OR data_conclusao >= data_registo)
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.canil_registos_clinicos'::regclass
      AND conname = 'canil_clinico_custo_nao_negativo_check'
  ) THEN
    ALTER TABLE public.canil_registos_clinicos
      ADD CONSTRAINT canil_clinico_custo_nao_negativo_check
      CHECK (custo IS NULL OR custo >= 0)
      NOT VALID;
  END IF;
END;
$$;

COMMENT ON CONSTRAINT canil_clinico_data_proxima_nao_anterior_check
  ON public.canil_registos_clinicos IS
  'Impede novas datas previstas anteriores à data do registo.';
COMMENT ON CONSTRAINT canil_clinico_data_conclusao_nao_anterior_check
  ON public.canil_registos_clinicos IS
  'Impede novas datas de conclusão anteriores à data do registo.';
COMMENT ON CONSTRAINT canil_clinico_custo_nao_negativo_check
  ON public.canil_registos_clinicos IS
  'Impede custos negativos em novos registos e alterações.';

COMMIT;
