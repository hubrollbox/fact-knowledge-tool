-- Corrige a FAQ sobre a aprovação herdada em novas versões de orçamento.
-- A função só herda a aprovação quando a versão anterior está aprovada
-- e a alteração se limita a referência, rubrica ou custos internos.
UPDATE public.fkt_support_faq
SET answer = 'No separador «Orçamentos» da obra, localize o orçamento aprovado e escolha «Criar nova versão». A aplicação cria uma cópia editável do conteúdo e preserva a versão anterior no histórico. Se alterar elementos comerciais — por exemplo, título, entidade proponente, quantidades, preços, descontos, modo ou taxa de IVA, ou linhas — a nova versão fica em rascunho e tem de ser submetida novamente ao aprovador designado. Se a versão anterior estiver aprovada e as únicas alterações forem a referência, a rubrica ou os custos internos, a aplicação herda a aprovação anterior e não exige nova decisão. A regra é aplicada no servidor.'
WHERE id = '85e29564-d64c-4148-9dc0-cb96a9379917'
  AND module = 'Works'
  AND question = 'Como crio uma nova versão de um orçamento aprovado?'
  AND is_published = false;
