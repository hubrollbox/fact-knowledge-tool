-- Align public FAQ with the FKT Core V1 account approval, trial and module activation rules.
-- This migration updates existing public answers only; it does not change account access or module activation.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = CASE question
  WHEN 'Como crio uma conta no FKT?' THEN
    'Crie a conta com o endereço de email e a palavra-passe que pretende utilizar e confirme o endereço através da ligação enviada por email. A confirmação valida o endereço, mas não aprova o acesso à plataforma. Depois da confirmação, a conta fica pendente até decisão do Administrador Global. Só após aprovação é permitido entrar no FKT Core e concluir a configuração inicial. Não crie uma segunda conta para contornar este processo.'
  WHEN 'Como inicio sessão no FKT?' THEN
    '1. Abra a página «Entrar». 2. Introduza o email associado à conta. 3. Introduza a palavra-passe. 4. Seleccione «Entrar». O endereço de email tem de estar confirmado e a conta tem de ter sido aprovada pelo Administrador Global. Se a conta estiver pendente, o acesso ao FKT Core continua bloqueado até à decisão administrativa.'
  WHEN 'O que devo fazer no primeiro acesso ao FKT?' THEN
    'Depois de a conta ser aprovada pelo Administrador Global, conclua a configuração inicial. Indique o tipo de utilizador e os dados obrigatórios apresentados para esse perfil; defina o nome do workspace e a preferência Campo/Escritório. O FKT cria o workspace com o Core. No passo opcional de módulos, o Owner pode pedir a activação de um módulo elegível ou continuar apenas com o Core. O pedido fica pendente até decisão do Administrador Global.'
  WHEN 'Como configuro o meu primeiro workspace e escolho um módulo?' THEN
    'Depois da aprovação da conta, a configuração inicial é feita por etapas: identifica o tipo de utilizador, preenche os campos obrigatórios aplicáveis, define o nome do workspace e escolhe a preferência Campo/Escritório. O FKT cria o workspace com o Core. O pedido de activação de módulos é opcional: pode pedir um módulo elegível no passo próprio ou continuar apenas com o Core. A activação só acontece depois da decisão do Administrador Global.'
  WHEN 'Como escolho ou altero o módulo activo?' THEN
    'Pode abrir os módulos que já estejam efectivamente activos no workspace, mantendo as permissões atribuídas. Quando vários módulos estiverem activos, ficam disponíveis na mesma navegação; não existe um módulo exclusivo. Se pretender um módulo que ainda não esteja activo, o Owner pode apresentar um pedido de activação na página de configuração de módulos. O pedido fica pendente e não concede acesso até ser aprovado e activado pelo Administrador Global.'
  WHEN 'Porque não consigo activar outro módulo?' THEN
    'A escolha de um módulo não o activa automaticamente. Na V1, o Owner pode pedir a activação de Works, Inspect, Perito, Lex ou Vet; cada pedido é analisado pelo Administrador Global e só a activação efectiva concede acesso. Não é necessário desactivar um módulo que já esteja activo para pedir outro. Em caso de dúvida, consulte Ajuda e Suporte. O Compliance não integra actualmente a lista de módulos que podem ser pedidos. O FKT Core é a base da plataforma e não conta como módulo operacional activo.'
  WHEN 'Como abro ou activo um módulo?' THEN
    'Abra «Módulos» para consultar os módulos activos no workspace. A página de cada módulo apresenta a informação disponível, mas a consulta do catálogo não activa o módulo automaticamente. Para pedir outro módulo elegível, o Owner deve utilizar a página de configuração de módulos e escolher «Pedir activação». Na V1, os pedidos possíveis são Works, Inspect, Perito, Lex e Vet. O pedido só fica activo depois da aprovação e activação pelo Administrador Global; o Compliance não está actualmente disponível para pedido de activação.'
  WHEN 'Quem pode criar ou alterar perguntas frequentes?' THEN
    'A gestão das FAQ está reservada ao Administrador Global. Os utilizadores com os papéis Owner, Editor e Viewer podem consultar as respostas publicadas, mas não podem criar, editar, ordenar, publicar ou retirar FAQ.'
  ELSE answer
END,
reviewed_at = now()
WHERE module = 'core'
  AND is_published
  AND question IN (
    'Como crio uma conta no FKT?',
    'Como inicio sessão no FKT?',
    'O que devo fazer no primeiro acesso ao FKT?',
    'Como configuro o meu primeiro workspace e escolho um módulo?',
    'Como escolho ou altero o módulo activo?',
    'Porque não consigo activar outro módulo?',
    'Como abro ou activo um módulo?',
    'Quem pode criar ou alterar perguntas frequentes?'
  );

UPDATE public.fkt_support_faq
SET answer = CASE question
  WHEN 'O que é o FKT Compliance?' THEN
    'O FKT Compliance é um módulo do catálogo FKT concebido para ajudar uma organização a estruturar informação sobre requisitos, controlos internos, evidências, avaliações humanas, decisões e acções de acompanhamento. A informação publicada descreve o âmbito do módulo; não representa funcionalidades operacionais disponíveis.'
  WHEN 'O FKT Compliance já está disponível?' THEN
    'O FKT Compliance integra o catálogo público, mas não está actualmente disponível para pedido de activação ou utilização geral na V1. A informação publicada descreve o âmbito do módulo e não constitui instrução operacional, nem confirma que os fluxos estejam activados ou validados.'
  ELSE answer
END,
reviewed_at = now()
WHERE module = 'compliance'
  AND is_published
  AND question IN ('O que é o FKT Compliance?', 'O FKT Compliance já está disponível?');

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT 'core', v.category, v.question, v.answer, true, v.sort_order, now()
FROM (VALUES
  ('Conta e acesso', 'Como funciona a aprovação do acesso ao FKT?', 'Depois de confirmar o endereço de email, a conta fica pendente até decisão do Administrador Global. A confirmação do email não concede acesso ao FKT Core. Só depois da aprovação administrativa é possível entrar no Core e concluir a configuração inicial.', 210),
  ('Conta e utilização', 'Durante quanto tempo posso utilizar o FKT Core gratuitamente?', 'O período gratuito do FKT Core é de 12 meses e começa quando termina a configuração inicial do workspace. No fim desse prazo, o Core mantém-se desbloqueado se existir pelo menos um módulo operacional diferente do Core efectivamente activado pelo Administrador Global. Se não existir, o acesso ao Core é bloqueado, salvo prorrogação concedida pelo Administrador Global. O próprio Core não conta como módulo operacional activo.', 220)
) AS v(category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq existing
  WHERE existing.module = 'core' AND existing.question = v.question
);

COMMIT;
