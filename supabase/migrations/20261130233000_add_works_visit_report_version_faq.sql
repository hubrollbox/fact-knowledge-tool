-- Clarify server-issued, versioned visit-report snapshots in the Works knowledge base.
UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras», seleccione a obra e entre no separador «Ocorrências». Escolha a ocorrência para abrir o dossier. Pode consultar e, conforme as permissões, editar os dados, fotografias, factos, análise, referências técnicas, classificação, documentos associados, ocorrências relacionadas, acções, acompanhamento da eficácia e histórico. Se a ocorrência estiver ligada a uma visita, pode também consultar os formulários dessa visita. Sem visita associada, não existe o bloco de formulários.'
WHERE module = 'works'
  AND question = 'Como consulto uma ocorrência?';

UPDATE public.fkt_support_faq
SET reviewed_at = NULL
WHERE module = 'works'
  AND question = 'Como consulto uma ocorrência?';

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT 'works', v.category, v.question, v.answer, true, v.sort_order, NULL
FROM (VALUES
  ('Relatórios',
   'O que acontece quando emito o relatório de uma visita?',
   'Ao escolher «Emitir relatório», o servidor cria um snapshot dos dados guardados da obra, visita, ocorrências, acções associadas, fotografias, formulários concluídos e análise técnica disponível. O registo fica identificado com número de versão, data e autor. A emissão cria uma nova versão; não substitui a anterior. Alterações posteriores aos registos não actualizam o snapshot já emitido. Para obter uma cópia em PDF, utilize separadamente «Imprimir / Guardar PDF».',
   620),
  ('Relatórios',
   'Como consulto versões anteriores de um relatório de visita?',
   'Na página do relatório da visita, consulte a área «Versões emitidas». Cada emissão fica registada com o respectivo número de versão e estado. Abra «Consultar snapshot desta versão» para consultar os dados que ficaram registados nessa emissão. Se precisar de reflectir alterações posteriores aos registos, emita uma nova versão; a versão anterior mantém-se no histórico.',
   630)
) AS v(category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.fkt_support_faq AS existing
  WHERE existing.module = 'works'
    AND existing.question = v.question
);
