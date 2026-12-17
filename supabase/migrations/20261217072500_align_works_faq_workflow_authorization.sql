-- Align Works FAQ drafts with the current Core workspace authorization model.
-- The old Empreiteiro/Fiscal role checks were superseded for measurements/execution:
-- create requires workspace write access; submission is author-only; decisions
-- require an explicitly assigned approver who also has workspace write access.
-- Budget approval setup is restricted to workspace owner / Global Administrator;
-- the selected approver may be any other workspace member, including a viewer.
-- Preserve each article's publication state; leave reviewed_at NULL pending browser validation.

BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Qualquer membro autenticado com permissão de escrita no workspace pode criar uma medição ou registar execução, desde que seleccione uma versão contratual aprovada. O autor do rascunho é o único que o pode submeter. A decisão cabe ao membro designado como aprovador da obra, desde que também tenha permissão de escrita. A autorização actual não depende dos antigos perfis profissionais «Empreiteiro» e «Fiscal».',
    reviewed_at = NULL,
    updated_at = now()
WHERE module = 'works'
  AND question = 'Quem pode criar uma medição ou registar execução?'
  AND is_published = false;

UPDATE public.fkt_support_faq
SET answer = 'O autor do registo pode editar apenas o seu registo enquanto estiver em rascunho e mantiver permissão de escrita no workspace. Depois de submetido, aprovado, confirmado ou rejeitado, o registo deixa de estar disponível para edição por este percurso. Cada edição do rascunho acrescenta um evento de histórico com os dados anteriores e novos. Um registo rejeitado permanece no histórico; o período pode ser usado por um novo registo corrigido.',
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

-- Campo can queue photographs offline, but its visit/occurrence creation RPCs
-- require connectivity. Keep this distinction explicit in the published FAQs.
UPDATE public.fkt_support_faq
SET answer = 'Sem Internet, no modo Escritório a fila local permite criar e editar registos de visitas e ocorrências, além de guardar novas fotografias pendentes. Dados de leitura previamente consultados — obra, visitas, ocorrências e acções — podem estar disponíveis em cache neste dispositivo durante, no máximo, 24 horas desde a sua gravação local. Isto não permite criar ou editar acções offline. No modo Campo, registar visitas e ocorrências exige ligação à Internet; fotografias podem ficar pendentes no dispositivo quando associadas a uma visita ou ocorrência já registada e são enviadas quando a ligação regressar, após revalidação do acesso. Fotografias já submetidas ao servidor não ficam disponíveis offline. Documentos, planeamento e formulários não devem ser considerados disponíveis para utilização offline.',
    reviewed_at = NULL,
    updated_at = now()
WHERE module = 'works'
  AND question = 'O que fica disponível no FKT Works sem Internet?'
  AND is_published = true;

UPDATE public.fkt_support_faq
SET answer = 'No modo Escritório, quando a ligação à Internet regressa, a aplicação tenta sincronizar a fila pendente; também volta a tentar quando recupera o foco ou fica novamente visível. Pode iniciar uma tentativa manual no painel de estado de sincronização, através de «Sincronizar agora». No modo Campo, as fotografias associadas a uma visita ou ocorrência já registada podem ficar pendentes e são sincronizadas automaticamente quando a ligação regressa ou a aplicação volta a estar activa, após revalidação do acesso; o painel Campo também permite «Tentar sincronizar». A criação de visitas e ocorrências no percurso Campo exige ligação à Internet. Se surgir um conflito ou erro, a operação permanece pendente até ser resolvida; não assuma que os dados já chegaram ao servidor.',
    reviewed_at = NULL,
    updated_at = now()
WHERE module = 'works'
  AND question = 'Como sincronizo os registos feitos sem Internet?'
  AND is_published = true;

UPDATE public.fkt_support_faq
SET answer = 'A disponibilidade offline depende do percurso. No modo Escritório, a fila local abrange registos de visitas e ocorrências e novas fotografias pendentes de envio. No modo Campo, a criação de visitas e ocorrências exige ligação à Internet, mas fotografias associadas a uma visita ou ocorrência já registada podem ficar pendentes no dispositivo e ser sincronizadas depois. No modo Escritório, os dados de leitura previamente consultados têm cache temporária, até 24 horas; fotografias já submetidas ao servidor, documentos, acções, planeamento e formulários não devem ser considerados disponíveis offline.',
    reviewed_at = NULL,
    updated_at = now()
WHERE module = 'works'
  AND question = 'Que operações do FKT Works posso realizar sem Internet?'
  AND is_published = false;

-- The initial free-text responsible field does not assign a workspace member.
-- Actual member assignment is a separate operation in the action queue.
UPDATE public.fkt_support_faq
SET answer = 'Abra a obra e escolha «Nova ação» no cabeçalho. Preencha «Ação» (obrigatório). Pode indicar responsável em texto livre, prazo e prioridade (Baixa, Normal, Alta ou Urgente), e associar a visita de origem e/ou uma ocorrência. Atenção: o texto introduzido em «Responsável» não atribui a acção a um membro da equipa. Para atribuir um membro, abra «Obras» > «Fila de acções» e utilize «Atribuir a membro». A criação depende da sua permissão de escrita na obra.',
    reviewed_at = NULL,
    updated_at = now()
WHERE module = 'works'
  AND question = 'Como crio uma ação para acompanhar um problema?'
  AND is_published = true;

UPDATE public.fkt_support_faq
SET answer = 'Abra «Obras» > «Fila de acções». Na acção pretendida, use «Atribuir a membro» e escolha um membro elegível do workspace. A lista inclui apenas membros com papel «owner» ou «editor»; é necessária permissão de escrita para alterar a atribuição. Para retirar a atribuição, escolha «Sem atribuição». O campo de responsável preenchido ao criar a acção é texto livre e não substitui esta atribuição. A lista apresenta um identificador abreviado e o papel no workspace; confirme que selecciona a pessoa correcta antes de guardar.',
    reviewed_at = NULL,
    updated_at = now()
WHERE module = 'works'
  AND question = 'Como atribuo uma ação a um membro da equipa?'
  AND is_published = true;

UPDATE public.fkt_support_faq
SET answer = 'Sim. Na obra, abra «Orçamentos» e consulte «Perfis profissionais da obra». Apenas o proprietário do workspace ou o Administrador Global pode gerir estes perfis. Atribua «Empreiteiro» ao membro que também tenha permissão de edição no workspace; esse membro pode registar custos internos por linha nas categorias materiais, mão-de-obra, equipamentos e outros. O perfil «Fiscal» não tem acesso à decomposição. Os custos internos são guardados separadamente, não alteram os valores comerciais e não aparecem no PDF A4 destinado à contraparte. A edição de uma versão com custos exige que o utilizador seja o Empreiteiro designado e tenha permissão de edição; a versão anterior mantém-se preservada no histórico.',
    reviewed_at = NULL,
    updated_at = now()
WHERE module = 'works'
  AND question = 'Já posso registar a decomposição dos custos internos?'
  AND is_published = false;

COMMIT;
