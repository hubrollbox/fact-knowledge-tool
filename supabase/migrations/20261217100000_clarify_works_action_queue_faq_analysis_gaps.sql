-- Clarify every condition counted by the Works action-queue analysis-gap indicator.
UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e escolha «Fila de acções», na área «Acompanhamento operacional». No topo encontra indicadores de acções abertas, atrasadas, com prazo nos próximos três dias e ocorrências com lacunas de análise. Estas lacunas incluem ocorrências sem análise, sem conclusão ou sem recomendação. Use os filtros por pesquisa, estado, responsável (incluindo «Atribuídas a mim» e «Sem responsável»), prazo e obra. Cada acção permite consultar comentários e anexos; quando está ligada a uma ocorrência, também apresenta a verificação de eficácia e a ligação para abrir o dossier.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = '2ca6d991-2dc0-4952-9409-7c67c89c7e78'
  AND module = 'works'
  AND question = 'Onde vejo as ações pendentes?';
