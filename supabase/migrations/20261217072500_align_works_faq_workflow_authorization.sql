-- Align Works FAQ drafts with the current Core workspace authorization model.
-- The old Empreiteiro/Fiscal role checks were superseded for measurements/execution:
-- create requires workspace write access; submission is author-only; decisions
-- require an explicitly assigned approver who also has workspace write access.
-- Budget approval setup is restricted to workspace owner / Global Administrator;
-- the selected approver may be any other workspace member, including a viewer.
-- Keep all affected FAQ as drafts and leave reviewed_at NULL pending browser validation.

BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Qualquer membro autenticado com permissão de escrita no workspace pode criar uma medição ou registar execução, desde que seleccione uma versão contratual aprovada. O autor do rascunho é o único que o pode submeter. A decisão cabe ao membro designado como aprovador da obra, desde que também tenha permissão de escrita. A autorização actual não depende dos antigos perfis profissionais «Empreiteiro» e «Fiscal».',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = '8671a700-8dd4-491b-8cab-47e62720882a'
  AND module = 'works'
  AND question = 'Quem pode criar uma medição ou registar execução?'
  AND is_published = false;

UPDATE public.fkt_support_faq
SET answer = 'O autor do registo pode editar apenas o seu próprio registo enquanto estiver em «rascunho» e mantiver permissão de escrita no workspace. Depois de submetido, aprovado, confirmado ou rejeitado, o registo deixa de estar disponível para edição por este percurso. Cada edição do rascunho acrescenta um evento de histórico com os dados anteriores e novos. Um registo rejeitado permanece no histórico; o período pode ser usado por um novo registo corrigido.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = 'ba513645-e836-42a7-a3ee-4731f6d5c670'
  AND module = 'works'
  AND question = 'Posso editar uma medição ou execução depois de a guardar?'
  AND is_published = false;

UPDATE public.fkt_support_faq
SET answer = 'Na secção «Aprovação da obra» do separador «Orçamentos», o proprietário do workspace ou o Administrador Global pode designar o aprovador. Seleccione outro membro do workspace; a auto-designação não é permitida. Depois, um membro com permissão de escrita pode submeter o orçamento em estado «rascunho». O aprovador designado passa a poder decidir quando o orçamento estiver pendente de aprovação.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = 'e80c7ee9-4c6d-4957-bba7-c3e0bf9a7606'
  AND module = 'works'
  AND question = 'Como envio um orçamento para aprovação?'
  AND is_published = false;

UPDATE public.fkt_support_faq
SET answer = 'A decisão cabe apenas ao membro designado como aprovador da obra, desde que tenha também permissão de escrita no workspace. Quando o orçamento está pendente de aprovação, o aprovador designado pode escolher «Aprovar» ou «Rejeitar» e acrescentar uma observação opcional. A autorização é novamente verificada no servidor; os restantes membros não recebem os controlos de decisão.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = 'e72ddca8-8ec1-407d-8d82-da4387a9e9ed'
  AND module = 'works'
  AND question = 'Quem pode aprovar ou rejeitar um orçamento?'
  AND is_published = false;

COMMIT;
