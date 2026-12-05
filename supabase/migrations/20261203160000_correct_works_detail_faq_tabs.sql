-- Correct the Works FAQ navigation map after the detail view gained
-- budgeting and measurement/execution tabs. Keep publication/review metadata
-- unchanged. State explicitly that reconciliation is not available yet.

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e seleccione a obra. O detalhe está organizado nos separadores «Indicadores», «Diário», «Ocorrências», «Ações», «Planeamento», «Documentos», «Recepção», «Orçamentos» e «Medições e execução». Na área «Medições e execução», as medições físicas e a execução reportada são registos distintos; a reconciliação automática entre ambos não está disponível nesta versão. A consulta e as operações disponíveis dependem das permissões do seu espaço de trabalho.',
    updated_at = now()
WHERE module = 'works'
  AND question = 'Como entro no detalhe de uma obra?'
  AND answer <> 'Abra «FKT Works» > «Obras» e seleccione a obra. O detalhe está organizado nos separadores «Indicadores», «Diário», «Ocorrências», «Ações», «Planeamento», «Documentos», «Recepção», «Orçamentos» e «Medições e execução». Na área «Medições e execução», as medições físicas e a execução reportada são registos distintos; a reconciliação automática entre ambos não está disponível nesta versão. A consulta e as operações disponíveis dependem das permissões do seu espaço de trabalho.';
