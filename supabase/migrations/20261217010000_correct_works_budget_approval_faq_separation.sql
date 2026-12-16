-- Clarify the separation-of-duties rule for Works budget decisions.
UPDATE public.fkt_support_faq
SET answer = 'A decisão cabe apenas ao aprovador designado para a obra. Quando o orçamento está «pendente_aprovacao», o aprovador designado pode escolher «Aprovar» ou «Rejeitar» e acrescentar uma observação opcional. Há uma regra de separação de funções: não pode decidir quem criou o orçamento ou a versão, quem submeteu a versão ou quem efectuou alterações nela. A autorização e estas restrições são novamente verificadas no servidor. Os restantes membros não recebem os controlos de decisão.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = 'e72ddca8-8ec1-407d-8d82-da4387a9e9ed'
  AND module = 'works';
