-- Align the approved-budget version FAQ with the server-side versioning rules.
UPDATE public.fkt_support_faq
SET answer = 'Na lista de orçamentos da obra, junto da versão em estado «Aprovado», escolha «Criar nova versão». A aplicação carrega os dados da versão anterior para edição e, ao guardar, cria uma nova versão em rascunho, preservando a versão aprovada no histórico. Alterações comerciais — incluindo título, entidade proponente, quantidades, preços, descontos, modo ou taxa de IVA e linhas — exigem nova submissão e aprovação. Apenas alterações limitadas à referência ou à rubrica das linhas podem herdar a aprovação anterior, desde que a versão de origem esteja aprovada. Se a versão contiver decomposição de custos internos, esta operação de edição não está disponível: o servidor bloqueia a gravação até existir suporte integrado para editar esses custos. A regra de materialidade e a herança da aprovação são verificadas no servidor.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = '85e29564-d64c-4148-9dc0-cb96a9379917'
  AND module = 'works'
  AND question = 'Como crio uma nova versão de um orçamento aprovado?'
  AND is_published = false;