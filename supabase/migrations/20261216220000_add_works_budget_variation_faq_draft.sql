-- Add a draft FAQ for the Works additional/less work variation flow.
-- Kept unpublished pending editorial and authenticated browser validation.
INSERT INTO public.fkt_support_faq (
  id, module, category, question, answer, is_published, sort_order,
  reviewed_at, created_at, updated_at
)
VALUES (
  'b39b31f5-cc0f-4f3d-b8bd-9bbf97a3d8e1',
  'Works',
  'Orçamentos',
  'Como registo trabalhos adicionais ou trabalhos a menos?',
  'Na obra, abra «FKT Works» > «Obras» > «Orçamentos» e escolha o tipo «Trabalhos adicionais» ou «Trabalhos a menos». Seleccione a versão contratual actualmente aprovada, indique o título e a justificação (obrigatória, até 4000 caracteres), preencha uma ou mais linhas e associe pelo menos um documento de evidência já arquivado na mesma obra. Termine em «Criar rascunho». A variação fica ligada à versão contratual seleccionada; a versão original não é alterada. Para produzir efeitos no contrato, a variação tem de seguir o circuito de submissão e decisão pelo aprovador designado. A decisão é registada sobre a própria variação. É necessária permissão de escrita na obra.',
  false,
  641,
  NULL,
  now(),
  now()
)
ON CONFLICT (id) DO NOTHING;
