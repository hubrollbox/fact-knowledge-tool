-- Reconcile Core FAQ with the approved V1 access and workspace-role model.
-- Content-only update: preserve publication flags and editorial review timestamps.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'O FKT Core é gratuito e transversal. Depois de criar a conta e iniciar sessão, configure o seu workspace. O FKT Works é o primeiro módulo especializado disponível. Os restantes módulos serão disponibilizados quando estiverem concluídos; a sua presença no catálogo não significa que já estejam activos na sua conta. Para esclarecer o acesso ao seu workspace, utilize «Ajuda e Suporte».'
WHERE module = 'core'
  AND question = 'Como configuro o meu primeiro workspace e escolho um módulo?';

UPDATE public.fkt_support_faq
SET answer = 'O FKT Core é gratuito e transversal. Actualmente, apenas o FKT Works está disponível para utilização. Quando existir mais do que um módulo activo no workspace, seleccione o pretendido na navegação da plataforma; não é necessário criar outro workspace para mudar de módulo. O acesso aos restantes módulos será disponibilizado quando estiverem concluídos.'
WHERE module = 'core'
  AND question = 'Como escolho ou altero o módulo activo?';

UPDATE public.fkt_support_faq
SET answer = 'A existência de um módulo no catálogo não significa que esteja disponível para a sua conta. O FKT Core é gratuito e transversal. Os módulos especializados são disponibilizados quando estiverem concluídos e o acesso correspondente estiver activo no workspace. Se considera que já deveria ter acesso, abra um pedido em «Ajuda e Suporte».'
WHERE module = 'core'
  AND question = 'Porque não consigo activar outro módulo?';

UPDATE public.fkt_support_faq
SET answer = 'Consulte o catálogo para conhecer o âmbito de cada módulo. O FKT Core é gratuito e transversal. A página de um módulo apresenta a informação disponível, mas não significa que o módulo esteja activo no seu workspace. O acesso é disponibilizado quando o módulo estiver concluído e a activação estiver confirmada.'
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
