-- Clarify the role restriction when editing draft budgets with internal costs.
UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras», seleccione a obra e entre em «Orçamentos». Na lista «Orçamentos desta obra», localize o orçamento em estado «rascunho» e escolha «Editar rascunho». Altere o título, a entidade proponente ou as linhas e termine em «Guardar alterações». Os totais são recalculados no servidor. Se a versão tiver decomposição de custos internos, a edição das linhas e dos custos em conjunto está reservada ao membro com permissão de escrita e perfil «Empreiteiro» atribuído à obra. As permissões são verificadas no servidor.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = '9ed7349d-0028-45a6-889d-6f099573045e'
  AND module = 'works'
  AND question = 'Como edito um orçamento que ainda está em rascunho?'
  AND is_published = false;