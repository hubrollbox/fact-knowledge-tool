-- Align public Core FAQ with the multi-module workspace model.
-- A workspace may have several active modules; users navigate directly between them.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'O FKT é uma plataforma modular. O FKT Core reúne a conta, o espaço de trabalho, os membros, os papéis, as permissões e os elementos transversais. Cada módulo mantém os seus processos e dados próprios. Um único workspace pode ter vários módulos activos em simultâneo. As áreas desses módulos ficam disponíveis na mesma navegação; não é necessário seleccionar um módulo exclusivo para alternar entre tarefas.'
WHERE module = 'core'
  AND question = 'Como está organizada a plataforma FKT?';

UPDATE public.fkt_support_faq
SET answer = 'Um workspace pode ter vários módulos activos em simultâneo. Utilize a navegação da aplicação para abrir directamente a área do módulo pretendido; não existe um módulo exclusivo que tenha de seleccionar para todo o workspace. A activação de cada módulo é gerida separadamente pelo Administrador Global e as permissões continuam a ser verificadas em cada área.'
WHERE module = 'core'
  AND question = 'Como escolho ou altero o módulo activo?';

UPDATE public.fkt_support_faq
SET answer = 'Não é necessário desactivar um módulo para utilizar outro. Um workspace pode reunir vários módulos activos em simultâneo e pode alternar entre as respectivas áreas através da navegação. Se um módulo ainda não estiver activo no workspace, solicite o acesso através da respectiva página no catálogo; a activação depende da autorização do Administrador Global. Se já deveria ter acesso, contacte «Ajuda e Suporte».'
WHERE module = 'core'
  AND question = 'Porque não consigo activar outro módulo?';

COMMIT;
