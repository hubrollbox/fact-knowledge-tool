-- Align the published first-access FAQ with the current Core-only onboarding flow.
-- Content-only update: preserve publication state and editorial review metadata.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Depois de iniciar sessão, se ainda não tiver um espaço de trabalho, será encaminhado para «Configuração inicial». Indique o nome do espaço e seleccione «Criar espaço gratuito»; é criado um workspace com o FKT Core. Esta etapa não activa módulos especializados. A activação de um módulo é feita separadamente pelo Administrador Global; um pedido de acesso não o activa automaticamente. Se a sua conta tiver acesso a vários workspaces, seleccione aquele em que pretende trabalhar. Se já tiver um workspace, a página apresenta os módulos activos ou, quando ainda não existir nenhum módulo operacional, a opção para pedir acesso ao FKT Works.'
WHERE module = 'core'
  AND question = 'O que devo fazer no primeiro acesso ao FKT?';

COMMIT;
