-- Add concise, code-verified guidance for navigating the public knowledge base.
INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT v.module, v.category, v.question, v.answer, true, v.sort_order, now()
FROM (VALUES
  ('core', 'Ajuda e Suporte', 'Como encontro uma resposta na Base de Conhecimento?', 'Abra «Ajuda e Suporte» e entre em «Base de conhecimento». Pode escrever uma palavra ou expressão no campo «O que procura?». Os resultados são pesquisados nas perguntas, respostas, categorias e nomes dos módulos. Também pode começar por escolher um cartão de módulo e consultar as perguntas desse tema.', 5),
  ('core', 'Ajuda e Suporte', 'Como filtro as perguntas por módulo ou categoria?', 'Na «Base de conhecimento», escolha o cartão do módulo que pretende consultar. Dentro do módulo, utilize os filtros de categoria para reduzir a lista. Para regressar à base completa, escolha «Ver toda a base». Se estiver a pesquisar, pode alterar o texto da pesquisa ou limpar os filtros para voltar a explorar os artigos.', 6),
  ('core', 'Ajuda e Suporte', 'Porque não encontro uma funcionalidade nas perguntas frequentes?', 'A Base de Conhecimento documenta funcionalidades confirmadas e disponíveis. Algumas áreas podem estar em preparação ou ainda não ter instruções publicadas. Se não encontrar a resposta, inicie sessão, abra «Ajuda e Suporte» e escolha «Novo pedido» para contactar a equipa. Indique o módulo e os passos que estava a tentar executar.', 7)
) AS v(module, category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.fkt_support_faq existing
  WHERE existing.module = v.module
    AND existing.question = v.question
);
