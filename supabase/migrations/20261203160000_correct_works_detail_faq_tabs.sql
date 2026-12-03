-- Correct the Works FAQ navigation map after the detail view gained
-- budgeting and measurement/execution tabs. Keep publication/review metadata
-- unchanged: this migration proposes copy only and does not constitute a
-- functional review in the deployed application.

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e seleccione a obra. O detalhe está organizado nos separadores «Indicadores», «Diário», «Ocorrências», «Ações», «Planeamento», «Documentos», «Recepção», «Orçamentos» e «Medições e execução». Os separadores permitem consultar os registos e acompanhar o trabalho dessa obra, de acordo com as permissões do seu espaço de trabalho.',
    updated_at = now()
WHERE module = 'works'
  AND question = 'Como entro no detalhe de uma obra?'
  AND answer <> 'Abra «FKT Works» > «Obras» e seleccione a obra. O detalhe está organizado nos separadores «Indicadores», «Diário», «Ocorrências», «Ações», «Planeamento», «Documentos», «Recepção», «Orçamentos» e «Medições e execução». Os separadores permitem consultar os registos e acompanhar o trabalho dessa obra, de acordo com as permissões do seu espaço de trabalho.';
