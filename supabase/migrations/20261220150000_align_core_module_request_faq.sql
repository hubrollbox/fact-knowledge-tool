-- Reconcile published Core FAQs with current workspace roles and module request gates.
-- Preserve publication state, review timestamps and FAQ history.
BEGIN;

DO $$
DECLARE
  _updated integer;
BEGIN
  UPDATE public.fkt_support_faq
  SET answer = CASE question
    WHEN 'Como abro ou activo um módulo?' THEN
      'Na navegação lateral, expanda o grupo «Módulos» para consultar e abrir os módulos activos no workspace e para os quais tem permissões. Nesta fase, nenhum módulo especializado está aberto a pedido de activação durante a configuração inicial. Obras, Inspect, Perito, Vet, Conformidade e Frotas permanecem em preparação e só poderão ser solicitados ou activados depois de cumpridos os critérios de validação aplicáveis e de existir autorização do Administrador Global. O FKT Lex está em avaliação exclusivamente por convite; uma avaliação não concede acesso operacional. Pode continuar a utilizar o FKT Core, que é gratuito.'
    WHEN 'Como configuro o meu primeiro workspace e escolho um módulo?' THEN
      'Depois de criar e confirmar a conta, quando exigido, e aceitar os Termos aplicáveis, inicie sessão e configure o seu workspace. O FKT Core fica disponível sem aprovação manual da conta. Os módulos especializados são opcionais e têm critérios próprios de validação e acesso. Nesta fase, nenhum módulo está aberto a pedido de activação; pode continuar a utilizar o Core. O FKT Lex permanece em avaliação exclusivamente por convite.'
    WHEN 'Como funciona a aprovação da activação de um módulo?' THEN
      'Quando um módulo estiver formalmente aberto a pedidos, o Owner do workspace pode apresentar o pedido no percurso próprio. O Administrador Global analisa e aprova ou rejeita, com registo da decisão. O pedido, por si só, não concede acesso: é necessária a activação efectiva e a autorização aplicável. Nesta fase, nenhum módulo está aberto a pedido de activação. O FKT Lex permanece em avaliação exclusivamente por convite.'
    WHEN 'O que devo fazer no primeiro acesso ao FKT?' THEN
      'Depois de confirmar o endereço de email, quando exigido, e aceitar os Termos aplicáveis, inicie sessão e conclua a configuração inicial. Defina o nome do workspace e as preferências apresentadas. A conta pode utilizar o FKT Core sem aprovação manual do Administrador Global. Nesta fase, nenhum módulo especializado está aberto a pedido de activação; consulte o estado de cada módulo para acompanhar a disponibilidade. O FKT Lex permanece em avaliação exclusivamente por convite.'
    WHEN 'Como escolho ou altero o módulo activo?' THEN
      'Os módulos activados no workspace aparecem no grupo «Módulos» da navegação lateral. Pode abrir qualquer um deles, desde que tenha as permissões necessárias; não precisa de desactivar outro módulo. A selecção do módulo de contexto, quando apresentada, não activa módulos nem altera permissões. Nesta fase, não existem módulos especializados abertos a pedido de activação. Consulte a página de cada módulo para conhecer o respectivo estado de acesso.'
    WHEN 'Porque não consigo activar outro módulo?' THEN
      'A selecção de um módulo já activo não activa outros módulos nem altera permissões. Cada módulo especializado só pode ser activado depois de cumprir os critérios funcionais, de segurança e de privacidade aplicáveis e de existir autorização do Administrador Global. Nesta fase, nenhum módulo está aberto a pedido de activação. O FKT Lex permanece em avaliação exclusivamente por convite e não concede acesso operacional. O FKT Core é a base gratuita da plataforma, não um módulo operacional.'
    WHEN 'Como estão organizadas as ferramentas do FKT?' THEN
      'O FKT utiliza uma única conta de utilizador para autenticação. A mesma conta pode participar em vários espaços de trabalho, cada um com os seus próprios dados e permissões. Trabalha num workspace de cada vez; quando tem acesso a vários, pode escolher o workspace activo no selector do cabeçalho. Em cada workspace, o papel é Owner, Editor ou Viewer. Os módulos e as operações disponíveis dependem das autorizações desse workspace.'
    WHEN 'Tenho acesso a vários workspaces. Como escolho onde trabalhar?' THEN
      'Quando a conta tem acesso a mais do que um workspace e ainda não existe uma selecção válida, a página «Escolha o workspace» apresenta os espaços disponíveis. Seleccione o nome do espaço em que pretende trabalhar. A lista identifica se tem o papel de Owner, Editor ou Viewer. A selecção determina o contexto de trabalho activo; não altera o seu papel nem as permissões atribuídas nesse workspace.'
    WHEN 'Porque não vejo uma opção ou não consigo executar uma operação?' THEN
      'As operações dependem do papel atribuído no workspace e das permissões aplicadas no servidor. Se uma opção não estiver disponível, peça ao Owner do workspace que confirme o seu papel e o acesso ao recurso. Não tente contornar as permissões através de ligações directas.'
    WHEN 'Como está organizada a plataforma FKT?' THEN
      'O FKT é uma plataforma modular. O FKT Core reúne a conta, os espaços de trabalho, os membros, os papéis, as permissões e os elementos transversais. Cada módulo mantém os seus processos e dados próprios. A mesma conta pode participar em vários workspaces, mas trabalha num de cada vez. Em cada workspace, o acesso depende do papel Owner, Editor ou Viewer e das permissões atribuídas. O Dashboard Core agrega informação e pendências dos módulos activos a que o utilizador tem acesso.'
    ELSE answer
  END
  WHERE module = 'core'
    AND question IN (
      'Como abro ou activo um módulo?',
      'Como configuro o meu primeiro workspace e escolho um módulo?',
      'Como funciona a aprovação da activação de um módulo?',
      'O que devo fazer no primeiro acesso ao FKT?',
      'Como escolho ou altero o módulo activo?',
      'Porque não consigo activar outro módulo?',
      'Como estão organizadas as ferramentas do FKT?',
      'Tenho acesso a vários workspaces. Como escolho onde trabalhar?',
      'Porque não vejo uma opção ou não consigo executar uma operação?',
      'Como está organizada a plataforma FKT?'
    );

  GET DIAGNOSTICS _updated = ROW_COUNT;
  IF _updated <> 10 THEN
    RAISE EXCEPTION 'Expected to update exactly 10 Core FAQs; updated %', _updated;
  END IF;
END;
$$;

COMMIT;
