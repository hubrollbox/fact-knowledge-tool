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
      'Na navegação lateral, expanda o grupo «Módulos» para consultar e abrir os módulos activos no workspace e para os quais tem permissões. A página de cada módulo apresenta a informação disponível. A página de configuração de módulos (/onboarding/modulos) só apresenta «Pedir activação» quando um módulo está elegível para pedido. Neste momento, nenhum módulo especializado está aberto a pedido de activação. Consultar o catálogo ou a página de um módulo não activa o módulo automaticamente; a activação efectiva depende da decisão do Administrador Global. O FKT Lex está em avaliação exclusivamente por convite e não concede acesso operacional. Pode continuar a utilizar o FKT Core, que é gratuito.'
    WHEN 'Como configuro o meu primeiro workspace e escolho um módulo?' THEN
      'Depois de criar e confirmar a conta, quando exigido, e aceitar os Termos aplicáveis, inicie sessão e configure o seu workspace principal. O FKT Core fica disponível sem aprovação manual da conta. A activação de um módulo especializado é o passo seguinte, opcional e separado; pode continuar apenas com o Core, que é gratuito. Nesta fase, nenhum módulo especializado está aberto a pedido de activação. Quando existir um pedido elegível, o Owner apresenta-o e o Administrador Global decide; o pedido não concede acesso por si só e não activa o módulo. O FKT Lex permanece em avaliação exclusivamente por convite.'
    WHEN 'Como funciona a aprovação da activação de um módulo?' THEN
      'A criação da conta e o acesso inicial ao FKT Core não dependem de aprovação manual. A aprovação administrativa aplica-se à activação de módulos especializados: quando um módulo estiver aberto a pedido, o Owner apresenta o pedido por workspace e o Administrador Global aprova ou rejeita, com registo da decisão. O pedido, por si só, não concede acesso; é necessária a activação efectiva. Nesta fase, nenhum módulo está aberto a pedido de activação. O FKT Lex permanece em avaliação exclusivamente por convite.'
    WHEN 'O que devo fazer no primeiro acesso ao FKT?' THEN
      'Depois de confirmar o endereço de email, quando exigido, e aceitar os Termos aplicáveis, inicie sessão e conclua a configuração inicial. Seleccione o tipo de utilização: Empresa, Profissional ou Particular. Para Empresa, indique o NIF e o nome do responsável legal, quando aplicável. Para Profissional, indique o NIF, o nome profissional, a categoria profissional ou actividade e, se aplicável, a certificação profissional (opcional). Defina o nome do workspace e escolha o modo Campo ou Escritório. O FKT Core é criado gratuitamente e fica disponível sem aprovação manual do Administrador Global. Depois da criação do workspace, o Core gratuito fica disponível. Conclua a orientação inicial para chegar ao Dashboard e confirmar o modo Campo ou Escritório. Nesta fase, nenhum módulo especializado está aberto a pedido de activação. O FKT Lex permanece em avaliação exclusivamente por convite.'
    WHEN 'Como escolho ou altero o módulo activo?' THEN
      'Quando vários módulos estiverem activos no workspace, aparecem no grupo «Módulos» da navegação lateral. Pode abrir qualquer um para o qual tenha permissões; não existe um módulo exclusivo nem precisa de desactivar outro. A selecção do módulo de contexto, quando apresentada, não activa módulos nem altera permissões. O pedido de activação não concede acesso por si só; a activação depende da decisão do Administrador Global. Neste momento, nenhum módulo especializado está aberto a pedido de activação.'
    WHEN 'Porque não consigo activar outro módulo?' THEN
      'Não é necessário desactivar um módulo já activo para utilizar outro. A activação de módulos especializados depende dos critérios funcionais, de segurança e de privacidade aplicáveis e da decisão do Administrador Global. Quando existir um pedido elegível, este será analisado pelo Administrador Global. Nesta fase, nenhum módulo está aberto a pedido de activação. O FKT Lex permanece em avaliação exclusivamente por convite e não concede acesso operacional. Se considerar que existe um problema de permissões, consulte «Ajuda e Suporte». O Owner gere os membros e os acessos do workspace; o Administrador Global gere o acesso à plataforma.'
    WHEN 'Como estão organizadas as ferramentas do FKT?' THEN
      'O FKT utiliza uma única conta de utilizador para autenticação. A mesma conta pode participar em vários espaços de trabalho, cada um com os seus próprios dados e permissões. Trabalha num workspace de cada vez; quando tem acesso a vários, pode escolher o workspace activo no selector do cabeçalho. Em cada workspace, o papel é Owner, Editor ou Viewer. O Administrador Global é o único papel de administração da plataforma. Os módulos e as operações disponíveis dependem das autorizações desse workspace.'
    WHEN 'Tenho acesso a vários workspaces. Como escolho onde trabalhar?' THEN
      'Quando a conta tem acesso a mais do que um workspace e ainda não existe uma selecção válida, a página «Escolha o workspace» apresenta os espaços disponíveis. Seleccione o nome do espaço em que pretende trabalhar. Os papéis possíveis são Owner, Editor e Viewer; a lista identifica o papel atribuído à sua conta em cada workspace. A selecção determina o contexto de trabalho activo; não altera as permissões nem o papel atribuído nesse workspace.'
    WHEN 'Porque não vejo uma opção ou não consigo executar uma operação?' THEN
      'As operações dependem do papel atribuído no workspace e das permissões aplicadas no servidor. O Owner gere os membros e confirma os acessos atribuídos no workspace. Se uma opção continuar indisponível, consulte «Ajuda e Suporte»; o Administrador Global trata das questões de acesso à plataforma. Não tente contornar as permissões através de ligações directas.'
    WHEN 'Como está organizada a plataforma FKT?' THEN
      'O FKT é uma plataforma modular. O FKT Core reúne a conta, os espaços de trabalho, os membros, os papéis, as permissões e os elementos transversais. Cada módulo mantém os seus processos e dados próprios. A mesma conta pode participar em vários workspaces, mas trabalha num de cada vez. Em cada workspace, o acesso depende do papel Owner, Editor ou Viewer e das permissões atribuídas. O Administrador Global é o único papel de administração da plataforma. O Dashboard Core agrega informação e pendências dos módulos activos a que o utilizador tem acesso.'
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
