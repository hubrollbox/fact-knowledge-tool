-- Correct the internal-cost FAQ navigation and profile assignment authority.
UPDATE public.fkt_support_faq
SET answer = 'Sim. Abra «FKT Works» > «Obras», seleccione a obra e, na secção «Orçamentos», localize o cartão «Aprovação da obra». Dentro desse cartão encontra «Perfis profissionais da obra». Apenas o proprietário do workspace ou o Administrador Global pode atribuir ou retirar estes perfis, escolhendo outro membro do workspace; não é possível atribuir o perfil a si próprio. Para gerir custos internos, o membro tem também de ter permissão de escrita na obra e o perfil «Empreiteiro». Pode registar custos por linha nas categorias materiais, mão-de-obra, equipamentos e outros. O perfil «Fiscal» não tem acesso à decomposição. Os custos internos são guardados separadamente, não alteram os valores comerciais e não aparecem no PDF A4 destinado à contraparte.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = '9cec563a-9ef7-43e2-87f5-4aeca870e382'
  AND module = 'works'
  AND question = 'Já posso registar a decomposição dos custos internos?'
  AND is_published = false;
