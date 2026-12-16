-- Correct the Works budget FAQ to match the actual approver selector.
-- Only workspace owners/global administrators can configure it; eligible members are owners and editors.
UPDATE public.fkt_support_faq
SET answer = 'No separador «Orçamentos» da obra, na secção «Aprovação da obra», o proprietário do workspace ou o Administrador Global pode designar um aprovador entre os membros com perfil «Proprietário» ou «Editor» apresentados. O aprovador não pode ser a própria pessoa que faz a designação. Depois de existir um aprovador designado, submeta o orçamento em estado «rascunho» através da opção «Submeter».',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = 'e80c7ee9-4c6d-4957-bba7-c3e0bf9a7606'
  AND module = 'works';
