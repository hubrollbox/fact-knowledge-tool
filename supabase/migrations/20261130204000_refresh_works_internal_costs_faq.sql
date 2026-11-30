-- Refresh the internal-cost FAQ after the editor was integrated.
-- Keep it unpublished until the matching database migration and application are deployed
-- and authenticated user flows are validated.
UPDATE public.fkt_support_faq
SET answer = 'Sim. Na obra, abra «Orçamentos» e consulte «Perfis profissionais da obra». Atribua o perfil «Empreiteiro» ao membro que também tenha permissão de edição no workspace. Esse membro passa a poder registar custos internos por linha, nas categorias materiais, mão-de-obra, equipamentos e outros. O perfil «Fiscal» não tem acesso à decomposição. Os custos internos são guardados separadamente, não alteram os valores comerciais e não aparecem no PDF A4 destinado à contraparte. A edição de uma versão com custos exige que o utilizador seja o empreiteiro designado; a versão anterior mantém-se preservada no histórico.',
    is_published = false,
    reviewed_at = NULL
WHERE module = 'works'
  AND question = 'Já posso registar a decomposição dos custos internos?';
