-- Align public Core FAQs with the 13-12-2026 separation of account access and module activation.
-- Account approval is not required for initial Core access; module activation remains administrative.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = CASE question
  WHEN 'Como crio uma conta no FKT?' THEN
    'Crie a conta com o endereço de email e a palavra-passe que pretende utilizar e confirme o endereço através da ligação enviada por email, quando exigido. Depois, aceite os Termos aplicáveis, inicie sessão e conclua a configuração inicial. A conta não depende de aprovação manual do Administrador Global para aceder ao FKT Core. A activação de módulos especializados é um processo separado, solicitado por workspace.'
  WHEN 'Como inicio sessão no FKT?' THEN
    '1. Abra a página «Entrar». 2. Introduza o email associado à conta. 3. Introduza a palavra-passe. 4. Seleccione «Entrar». O endereço de email tem de estar confirmado quando a configuração de autenticação o exigir. O acesso inicial ao FKT Core não depende de aprovação manual; uma conta explicitamente rejeitada é bloqueada. A activação de módulos é verificada separadamente.'
  WHEN 'O que devo fazer no primeiro acesso ao FKT?' THEN
    'Depois de confirmar o endereço de email, quando exigido, e aceitar os Termos aplicáveis, inicie sessão e conclua a configuração inicial. Defina o nome do workspace e as preferências apresentadas. A conta pode utilizar o FKT Core sem aprovação manual do Administrador Global. Se pretender um módulo especializado, o Owner pode solicitar a activação no percurso próprio; o pedido depende de decisão administrativa e não concede acesso por si só.'
  WHEN 'Como configuro o meu primeiro workspace e escolho um módulo?' THEN
    'Depois de criar e confirmar a conta, quando exigido, e aceitar os Termos aplicáveis, inicie sessão e configure o workspace principal. O FKT Core fica disponível sem aprovação manual da conta. A activação de um módulo especializado é opcional e separada: o Owner pode pedir a activação de um módulo elegível no passo próprio ou continuar apenas com o Core. O pedido só concede acesso depois da aprovação e activação pelo Administrador Global.'
  ELSE answer
END,
reviewed_at = now()
WHERE module = 'core'
  AND is_published
  AND question IN (
    'Como crio uma conta no FKT?',
    'Como inicio sessão no FKT?',
    'O que devo fazer no primeiro acesso ao FKT?',
    'Como configuro o meu primeiro workspace e escolho um módulo?'
  );

UPDATE public.fkt_support_faq
SET question = 'Como funciona a aprovação da activação de um módulo?',
    answer = 'A criação da conta e o acesso inicial ao FKT Core não dependem de aprovação manual do Administrador Global. A aprovação administrativa aplica-se à activação de módulos especializados por workspace: o Owner apresenta o pedido de um módulo elegível e o Administrador Global aprova ou rejeita, com registo da decisão. O pedido, por si só, não concede acesso.',
    reviewed_at = now()
WHERE module = 'core'
  AND is_published
  AND question = 'Como funciona a aprovação do acesso ao FKT?';

COMMIT;
