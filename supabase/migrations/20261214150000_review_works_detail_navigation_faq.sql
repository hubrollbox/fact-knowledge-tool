-- Align the published Works navigation FAQs with the current work-detail tabs.
-- The two entries were checked against src/modules/obras/pages/ObraDetail.tsx.
-- Record the actual editorial review time; do not backdate it.

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e seleccione a obra. O detalhe está organizado nos separadores «Indicadores», «Diário», «Ocorrências», «Ações», «Planeamento», «Documentos», «Recepção», «Orçamentos» e «Medições e execução». Na área «Medições e execução», as medições físicas e a execução reportada são registos distintos; a reconciliação automática entre ambos não está disponível nesta versão. A consulta e as operações disponíveis dependem das permissões do seu espaço de trabalho.',
    reviewed_at = now(),
    updated_at = now()
WHERE module = 'works'
  AND question = 'Como entro no detalhe de uma obra?'
  AND is_published = true
  AND answer <> 'Abra «FKT Works» > «Obras» e seleccione a obra. O detalhe está organizado nos separadores «Indicadores», «Diário», «Ocorrências», «Ações», «Planeamento», «Documentos», «Recepção», «Orçamentos» e «Medições e execução». Na área «Medições e execução», as medições físicas e a execução reportada são registos distintos; a reconciliação automática entre ambos não está disponível nesta versão. A consulta e as operações disponíveis dependem das permissões do seu espaço de trabalho.';

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e seleccione a obra. No detalhe, consulte as áreas disponíveis: «Indicadores», «Diário», «Ocorrências», «Ações», «Planeamento», «Documentos», «Recepção», «Orçamentos» e «Medições e execução». O separador «Diário» reúne registos dos tipos «Diário de obra», «Visita», «Reunião» e «Fiscalização»; não existe um separador autónomo «Visitas». Na área «Medições e execução», medições físicas e execução reportada são registos distintos e a reconciliação automática entre ambos não está disponível nesta versão. A consulta e as operações dependem das permissões do espaço de trabalho.',
    reviewed_at = now(),
    updated_at = now()
WHERE module = 'works'
  AND question = 'Como abro uma obra e consulto a sua informação?'
  AND is_published = true
  AND answer <> 'Abra «FKT Works» > «Obras» e seleccione a obra. No detalhe, consulte as áreas disponíveis: «Indicadores», «Diário», «Ocorrências», «Ações», «Planeamento», «Documentos», «Recepção», «Orçamentos» e «Medições e execução». O separador «Diário» reúne registos dos tipos «Diário de obra», «Visita», «Reunião» e «Fiscalização»; não existe um separador autónomo «Visitas». Na área «Medições e execução», medições físicas e execução reportada são registos distintos e a reconciliação automática entre ambos não está disponível nesta versão. A consulta e as operações dependem das permissões do espaço de trabalho.';
