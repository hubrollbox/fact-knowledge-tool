-- Align the budget comparison FAQ with the fields compared by the UI.
UPDATE public.fkt_support_faq
SET answer = 'Na lista «Orçamentos desta obra», expanda «Histórico e comparação de versões». O histórico apresenta as versões e os respectivos estados. A comparação entre versões consecutivas identifica alterações ao título e à entidade proponente, bem como às linhas: referência, rubrica, descrição, tipo, quantidade, unidade, preço unitário ou verba global, desconto, taxa e modo de IVA, base tributável, IVA e total com IVA. Também apresenta as diferenças nos totais globais. A comparação é informativa e não substitui a decisão do aprovador.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = '51df759d-9c10-460d-a6a3-2215a9d18e82'
  AND module = 'works';