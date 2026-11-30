-- Draft FAQ for the recently integrated Works budget lifecycle.
-- Keep unpublished until the corresponding application version and database
-- migration are deployed and the flows are checked in the live application.
INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT v.module, v.category, v.question, v.answer, false, v.sort_order, NULL
FROM (VALUES
  ('works', 'Orçamentos',
   'Como edito um orçamento que ainda está em rascunho?',
   'Abra «FKT Works» > «Obras», seleccione a obra e entre em «Orçamentos». Na lista «Orçamentos desta obra», localize o orçamento com estado «rascunho» e escolha «Editar rascunho». Altere o título, a entidade proponente ou as linhas e termine em «Guardar alterações». Os totais são recalculados no servidor. A edição exige permissão de escrita na obra.',
   580),
  ('works', 'Orçamentos',
   'Como crio uma nova versão de um orçamento aprovado?',
   'No separador «Orçamentos» da obra, localize o orçamento aprovado e escolha «Criar nova versão». A aplicação abre uma cópia editável do conteúdo actual. Depois de guardar, é criada uma nova versão em rascunho; a versão anteriormente aprovada e a respectiva decisão permanecem no histórico. A nova versão tem de ser submetida novamente ao aprovador designado.',
   590),
  ('works', 'Orçamentos',
   'Como comparo duas versões de um orçamento?',
   'Na lista «Orçamentos desta obra», expanda «Histórico e comparação de versões». O histórico apresenta cada versão e o seu estado. Entre versões consecutivas, a comparação mostra alterações ao título, entidade proponente, linhas, quantidades, unidades, preços, descontos, taxas de IVA e totais. A comparação é informativa; não substitui a decisão do aprovador.',
   600),
  ('works', 'Orçamentos',
   'Como guardo uma versão do orçamento em PDF A4?',
   'Na lista «Orçamentos desta obra», escolha «PDF A4» junto da versão que pretende consultar. A página de pré-visualização apresenta a obra, o orçamento, as linhas, os descontos, o IVA, os totais e a decisão registada. Escolha «Imprimir / Guardar PDF A4» e, na janela de impressão do navegador, seleccione «Guardar como PDF». Pode repetir o processo para versões anteriores no histórico.',
   610),
  ('works', 'Orçamentos',
   'Como duplico um orçamento para criar uma alternativa?',
   'Na lista «Orçamentos desta obra», escolha «Duplicar alternativa» no orçamento que pretende usar como base. O formulário é preenchido com uma cópia das linhas, quantidades, preços/verbas, descontos e taxas. Reveja os dados e escolha «Criar alternativa». É criado um novo orçamento independente, em rascunho e do tipo «alternativo»; o orçamento original e as suas aprovações não são alterados.',
   620),
  ('works', 'Orçamentos',
   'Onde vejo a base tributável e o IVA por taxa?',
   'Na lista «Orçamentos desta obra», junto à versão actual, consulte a base tributável, o IVA e o total com IVA. Expanda «IVA por taxa» para ver a base, o IVA e o total de cada taxa aplicada às linhas dessa versão.',
   630),
  ('works', 'Orçamentos',
   'Já posso registar a decomposição dos custos internos?',
   'Ainda não. A criação e edição da decomposição de custos internos por materiais, mão-de-obra, equipamentos e outros componentes não está disponível na interface. Não introduza estes valores como linhas comerciais destinadas ao cliente; aguarde pela disponibilização do editor específico de custos internos.',
   640)
) AS v(module, category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.fkt_support_faq existing
  WHERE existing.module = v.module
    AND existing.question = v.question
);
