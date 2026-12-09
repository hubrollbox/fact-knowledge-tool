-- Reconcile Core FAQ with the approved V1 access and workspace-role model.
-- Content-only update: preserve publication flags and editorial review timestamps.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'O FKT Core é gratuito e transversal. Depois de criar a conta e iniciar sessão, configure o seu workspace. O acesso aos módulos especializados é separado: depende do estado de cada módulo, do cumprimento do respectivo gate e da confirmação de acesso ao piloto. A presença de um módulo no catálogo não significa que esteja activado na sua conta. Na V1 não existem checkout, pagamentos ou activação comercial automática.'
WHERE module = 'core'
  AND question = 'Como configuro o meu primeiro workspace e escolho um módulo?';

UPDATE public.fkt_support_faq
SET answer = 'O FKT Core é gratuito e transversal. Os módulos especializados só podem ser abertos quando o acesso correspondente tiver sido autorizado e activado no workspace. O acesso a um piloto não equivale a lançamento comercial. Depois de o módulo estar activo, utilize a navegação da plataforma para o abrir. Não é necessário criar outro workspace apenas para mudar de módulo.'
WHERE module = 'core'
  AND question = 'Como escolho ou altero o módulo activo?';

UPDATE public.fkt_support_faq
SET answer = 'A existência de um módulo no catálogo não significa que esteja disponível para a sua conta. O FKT Core é gratuito; os módulos especializados dependem do respectivo estado, do cumprimento do gate de piloto e da confirmação de acesso. Na V1, a activação de acesso a pilotos é feita manualmente pelo Administrador Global, não por checkout ou pagamento automático. Se considera que já deveria ter acesso, consulte a confirmação que recebeu ou abra um pedido em «Ajuda e Suporte».'
WHERE module = 'core'
  AND question = 'Porque não consigo activar outro módulo?';

UPDATE public.fkt_support_faq
SET answer = 'Consulte o catálogo para conhecer o âmbito de cada módulo. O FKT Core é gratuito e transversal. O acesso aos módulos especializados depende do respectivo estado e da confirmação de acesso ao piloto, quando aplicável. Ver a página de um módulo não garante que esteja activo no seu workspace. Na V1 não existem checkout, pagamentos ou activação comercial automática.'
WHERE module = 'core'
  AND question = 'Como abro ou activo um módulo?';

UPDATE public.fkt_support_faq
SET answer = 'A conta pode ter acesso a um ou mais workspaces. Num workspace de que é titular, o utilizador tem o papel Owner. Os restantes membros têm um dos papéis disponíveis: Editor, com permissões de edição, ou Viewer, com permissões de consulta. O Administrador Global é um papel da plataforma, não um papel de workspace. Só trabalha num workspace de cada vez; quando tem acesso a vários, pode escolher o workspace activo no selector apresentado no cabeçalho.'
WHERE module = 'core'
  AND question = 'Como estão organizadas as ferramentas do FKT?';

UPDATE public.fkt_support_faq
SET answer = 'Quando a conta tem acesso a mais do que um workspace e ainda não existe uma selecção válida, a página «Escolha o workspace» apresenta os espaços disponíveis. Seleccione o nome do espaço em que pretende trabalhar. A lista identifica se é titular do workspace («Proprietário») ou se acede como membro («Membro»); esta indicação não substitui o papel efectivo do membro. Os papéis de workspace são Owner, Editor e Viewer. A selecção determina o contexto de trabalho activo, mas não altera as permissões atribuídas nesse workspace.'
WHERE module = 'core'
  AND question = 'Tenho acesso a vários workspaces. Como escolho onde trabalhar?';

UPDATE public.fkt_support_faq
SET answer = 'As operações dependem do papel atribuído no workspace e das permissões aplicadas no servidor. O Owner gere os membros do seu workspace e pode confirmar o papel atribuído. O Editor pode executar operações de edição autorizadas; o Viewer tem acesso de consulta. O Administrador Global gere a plataforma, não é um papel de workspace. Se a opção continuar indisponível, abra um pedido em «Ajuda e Suporte» e indique o workspace, a operação e a mensagem apresentada.'
WHERE module = 'core'
  AND question = 'Porque não vejo uma opção ou não consigo executar uma operação?';

UPDATE public.fkt_support_faq
SET answer = 'A gestão das FAQ está reservada ao Administrador Global. Os utilizadores e os membros dos workspaces — Owner, Editor e Viewer — podem consultar as respostas publicadas, mas não podem criar, editar, ordenar, publicar ou retirar FAQ.'
WHERE module = 'core'
  AND question = 'Quem pode criar ou alterar perguntas frequentes?';

COMMIT;
