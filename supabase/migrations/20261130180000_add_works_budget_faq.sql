-- FKT Works budget guidance. Keep unpublished until the database and application are deployed and validated.
INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT v.module, v.category, v.question, v.answer, false, v.sort_order, NULL
FROM (VALUES
  ('works', 'Orçamentos', 'Onde encontro os orçamentos de uma obra?', 'Abra «FKT Works» > «Obras» e seleccione a obra. No detalhe da obra, entre no separador «Orçamentos». Aí encontra a criação de novos rascunhos, a configuração do aprovador e a lista dos orçamentos existentes, com a respectiva versão, estado e total.', 530),
  ('works', 'Orçamentos', 'Como crio um orçamento no FKT Works?', 'Abra «FKT Works» > «Obras», seleccione a obra e entre em «Orçamentos». Na secção «Novo orçamento», indique o título. A entidade proponente é opcional. Escolha o modo de preço predefinido (com ou sem IVA) e a taxa de IVA. Em «Linhas do orçamento», adicione uma ou mais linhas e preencha a descrição. Pode usar «Quantidade × preço unitário» ou «Verba global», configurar descontos e escolher o modo e a taxa de IVA de cada linha. Termine em «Criar rascunho». Os totais são calculados no servidor.', 540),
  ('works', 'Orçamentos', 'Como envio um orçamento para aprovação?', 'No separador «Orçamentos» da obra, localize o orçamento em estado «rascunho». Antes de o submeter, na secção «Aprovação da obra», designe um aprovador entre os administradores e editores apresentados para o mesmo espaço de trabalho. Depois escolha «Submeter» no orçamento. O aprovador designado passa a poder decidir.', 550),
  ('works', 'Orçamentos', 'Quem pode aprovar ou rejeitar um orçamento?', 'A decisão cabe apenas ao aprovador designado para a obra. Quando o orçamento está «pendente_aprovacao», o aprovador designado pode escolher «Aprovar» ou «Rejeitar» e acrescentar uma observação opcional. A autorização é novamente verificada no servidor. Os restantes membros não recebem os controlos de decisão.', 560),
  ('works', 'Orçamentos', 'Porque não consigo criar um orçamento?', 'A criação exige permissão de escrita na obra e pelo menos uma taxa de IVA portuguesa activa e vigente configurada. Se aparecer a mensagem «Não existem taxas de IVA portuguesas activas e vigentes configuradas», a criação fica indisponível. A configuração das taxas é reservada ao Administrador Global; contacte-o para regularizar a configuração.', 570)
) AS v(module, category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq existing
  WHERE existing.module = v.module
    AND existing.question = v.question
);
