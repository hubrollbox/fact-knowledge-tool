-- FKT Vet: prepare FAQ for clinical follow-up editing as unpublished drafts.
INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT 'vet', v.category, v.question, v.answer, false, v.sort_order, NULL
FROM (VALUES
  ('Historial clínico', 'Como edito um registo clínico?', 'Na ficha do animal, abra «Historial clínico» e utilize o botão de edição do registo. Pode corrigir o tipo, descrição, datas, produto, veterinário e custo. A edição exige permissão de escrita.', 610),
  ('Historial clínico', 'Como assinalo um acompanhamento como concluído?', 'Na edição do registo clínico, altere «Estado do acompanhamento» para «Concluído» e indique a data de conclusão. A data prevista originalmente fica preservada para consulta; o acompanhamento deixa de aparecer na lista de pendentes.', 620),
  ('Agenda', 'Onde vejo cuidados vencidos?', 'O dashboard e a «Agenda diária» apresentam uma secção de cuidados vencidos. A data prevista é comparada com a data local do dispositivo. A aplicação não determina quais os cuidados clinicamente necessários.', 630),
  ('Agenda', 'Onde vejo os próximos cuidados?', 'O dashboard apresenta cuidados pendentes vencidos ou previstos nos próximos 30 dias. A agenda distingue os vencidos dos próximos e destaca os previstos para os sete dias seguintes.', 640),
  ('Historial clínico', 'Posso cancelar um acompanhamento?', 'Sim. Na edição do registo, seleccione «Cancelado». O registo continua no historial, mas deixa de aparecer nos alertas de acompanhamento pendente.', 650)
) AS v(category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq f
  WHERE f.module='vet' AND f.question=v.question
);
