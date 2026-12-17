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
WHERE module = 'works'
  AND question = 'Quem pode criar uma medição ou registar execução?'
  AND is_published = false;

UPDATE public.fkt_support_faq
SET answer = 'O autor do registo pode editar apenas o seu próprio registo enquanto estiver em «rascunho» e mantiver permissão de escrita no workspace. Depois de submetido, aprovado, confirmado ou rejeitado, o registo deixa de estar disponível para edição por este percurso. Cada edição do rascunho acrescenta um evento de histórico com os dados anteriores e novos. Um registo rejeitado permanece no histórico; o período pode ser usado por um novo registo corrigido.',
    reviewed_at = NULL,
    updated_at = now()
WHERE module = 'works'
  AND question = 'Posso editar uma medição ou execução depois de a guardar?'
  AND is_published = false;

UPDATE public.fkt_support_faq
SET answer = 'Na secção «Aprovação da obra» do separador «Orçamentos», o proprietário do workspace ou o Administrador Global pode designar o aprovador. Seleccione outro membro do workspace; a auto-designação não é permitida. Depois, um membro com permissão de escrita pode submeter o orçamento em estado «rascunho». O aprovador designado passa a poder decidir quando o orçamento estiver pendente de aprovação.',
    reviewed_at = NULL,
    updated_at = now()
WHERE module = 'works'
  AND question = 'Como envio um orçamento para aprovação?'
  AND is_published = false;

UPDATE public.fkt_support_faq
SET answer = 'A decisão cabe apenas ao membro designado como aprovador da obra, desde que tenha também permissão de escrita no workspace. Quando o orçamento está pendente de aprovação, o aprovador designado pode escolher «Aprovar» ou «Rejeitar» e acrescentar uma observação opcional. A autorização é novamente verificada no servidor; os restantes membros não recebem os controlos de decisão.',
    reviewed_at = NULL,
    updated_at = now()
WHERE module = 'works'
  AND question = 'Quem pode aprovar ou rejeitar um orçamento?'
  AND is_published = false;

UPDATE public.fkt_support_faq
SET answer = 'A medição física regista quantidades medidas no local; a execução reportada regista quantidades comunicadas pelo autor do registo. São fluxos separados: a medição fica sujeita à decisão do aprovador designado e a execução à confirmação desse mesmo aprovador. Nenhum dos registos equivale, por si só, a factura, certificação ou pagamento.',
    reviewed_at = NULL,
    updated_at = now()
WHERE module = 'works'
  AND question = 'Qual é a diferença entre medição física e execução reportada?'
  AND is_published = false;

UPDATE public.fkt_support_faq
SET answer = 'No registo de execução reportada, escolha «Relatório / PDF». O relatório identifica as quantidades comunicadas pelo autor do registo e o estado da decisão do aprovador designado. Se o registo ainda não estiver confirmado, o relatório assinala esse estado. A cópia PDF é obtida através de «Imprimir / Guardar PDF».',
    reviewed_at = NULL,
    updated_at = now()
WHERE module = 'works'
  AND question = 'Como obtenho o relatório de execução reportada?'
  AND is_published = false;

UPDATE public.fkt_support_faq
SET answer = 'A reconciliação e o controlo de desvios entre medições físicas e execução reportada não estão disponíveis nesta versão. Os dois tipos de registo mantêm-se separados; não existe ainda um total físico reconciliado validado. Não interprete estes registos como facturação, certificação ou pagamento.',
    reviewed_at = NULL,
    updated_at = now()
WHERE module = 'works'
  AND question = 'O que mostra o controlo de desvios?'
  AND is_published = false;

COMMIT;
