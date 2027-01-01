-- Distinguish an asserted fact from an inference without conflating
-- epistemic status (confirmed/contested/unverified) with its nature.
ALTER TABLE public.juridico_factos
  ADD COLUMN natureza text NOT NULL DEFAULT 'facto';

ALTER TABLE public.juridico_factos
  ADD CONSTRAINT juridico_factos_natureza_check
  CHECK (natureza IN ('facto', 'inferencia'));

COMMENT ON COLUMN public.juridico_factos.natureza IS
  'Distinguishes an asserted fact from an inference; estado records its validation status.';
