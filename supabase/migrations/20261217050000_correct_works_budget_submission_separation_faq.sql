-- Clarify Works budget submission permissions and separation of duties.
UPDATE public.fkt_support_faq
SET answer = 'Na secção «Aprovação da obra», o proprietário do workspace ou o Administrador Global designa o aprovador entre os membros com perfil «Proprietário» ou «Editor» apresentados; não pode designar-se a si próprio. Depois, um membro com permissão de escrita na obra pode submeter a versão em estado «rascunho» através da opção «Submeter», desde que o aprovador designado não seja quem criou o orçamento ou a versão, nem quem efectuou alterações nessa versão. O aprovador não pode submeter, criar ou editar o orçamento: a sua função é decidir sobre a versão submetida. Estas regras são verificadas no servidor.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = 'e80c7ee9-4c6d-4957-bba7-c3e0bf9a7606'
  AND module = 'works'
  AND question = 'Como envio um orçamento para aprovação?'
  AND is_published = false;