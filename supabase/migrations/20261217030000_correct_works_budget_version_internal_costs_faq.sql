-- Correct the approved-budget version FAQ against the later internal-cost
-- migration, which supersedes the earlier version-edit restriction.
UPDATE public.fkt_support_faq
SET answer = 'Na lista de orçamentos da obra, junto da versão em estado «Aprovado», escolha «Criar nova versão». A aplicação carrega os dados da versão anterior para edição e, ao guardar, cria uma nova versão, preservando a versão aprovada no histórico. Alterações comerciais — incluindo título, entidade proponente, quantidades, preços, descontos, modo ou taxa de IVA e linhas — exigem nova submissão e aprovação. Se a versão anterior estiver aprovada, alterações limitadas à referência, à rubrica ou à decomposição de custos internos podem herdar a aprovação anterior. A gestão dos custos internos na edição está reservada ao membro com permissão de escrita e perfil «Empreiteiro» atribuído à obra; as linhas e os custos são guardados em conjunto. Os custos internos não integram o orçamento comercial nem o PDF A4. A regra de materialidade e as permissões são verificadas no servidor.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = '85e29564-d64c-4148-9dc0-cb96a9379917'
  AND module = 'works'
  AND question = 'Como crio uma nova versão de um orçamento aprovado?'
  AND is_published = false;