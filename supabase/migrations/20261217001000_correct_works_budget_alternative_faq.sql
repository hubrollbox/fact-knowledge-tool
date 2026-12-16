-- Clarify exactly which budget data is copied into an alternative.
UPDATE public.fkt_support_faq
SET answer = 'Na lista «Orçamentos desta obra», escolha «Duplicar alternativa» junto do orçamento pretendido. O formulário recebe uma cópia independente dos dados comerciais da versão actual: referência, rubrica, descrição, tipo de linha, quantidade/unidade ou verba global, preço, desconto e definições de IVA. O título recebe o sufixo «— alternativa» e pode ser alterado. Os custos internos só são carregados para membros com acesso a essa informação; são privados e não integram o orçamento comercial nem o PDF. Reveja os dados e escolha «Criar alternativa». É criado um novo orçamento em rascunho, do tipo «alternativo»; o orçamento de origem não é editado.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = '94aecdd3-f307-4746-933d-63299f43c991'
  AND module = 'works';