-- Align the published Core workspace FAQ with the current onboarding screen.
-- Workspace creation provisions Core only; specialized module activation is separate.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Na página «Configuração inicial», indique o «Nome do espaço de trabalho» e seleccione «Criar espaço gratuito». É criado um workspace com o FKT Core, que é gratuito e transversal. A criação do workspace não activa módulos especializados. A activação é feita separadamente pelo Administrador Global. Se já tiver um workspace, a página apresenta os módulos activos; quando ainda não existir nenhum módulo operacional, pode pedir acesso ao FKT Works. O pedido não activa automaticamente o módulo.'
WHERE module = 'core'
  AND question = 'Como configuro o meu primeiro workspace e escolho um módulo?';

COMMIT;
