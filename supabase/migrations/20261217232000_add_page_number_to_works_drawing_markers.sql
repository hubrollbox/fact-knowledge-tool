-- Preserve the PDF page on which a drawing occurrence marker was placed.
ALTER TABLE public.obras_planta_marcacoes
  ADD COLUMN pagina integer NOT NULL DEFAULT 1
  CHECK (pagina >= 1);

CREATE INDEX obras_planta_marcacoes_versao_pagina_idx
  ON public.obras_planta_marcacoes(documento_versao_id, pagina);
