-- Align published Core module-access guidance with the current activation flow.
-- Content-only update: preserve publication state and editorial review metadata.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Abra «Módulos» no menu da aplicação e seleccione o módulo para consultar o respectivo âmbito e estado de acesso. A presença no catálogo não significa que esteja activo no seu workspace. Para o FKT Works, pode apresentar um pedido de acesso a piloto na página do módulo; o pedido não activa o módulo automaticamente. A activação é efectuada pelo Administrador Global, após validação.'
WHERE module = 'core'
  AND question = 'Como abro ou activo um módulo?';

UPDATE public.fkt_support_faq
SET answer = 'Só pode seleccionar um módulo que já esteja activo no workspace. Quando existir mais do que um módulo activo, utilize o selector de módulos na navegação da aplicação. Para pedir acesso a um módulo ainda não activo, consulte a respectiva página no catálogo e siga o procedimento indicado. A activação é efectuada pelo Administrador Global; não é necessário criar outro workspace.'
WHERE module = 'core'
  AND question = 'Como escolho ou altero o módulo activo?';

UPDATE public.fkt_support_faq
SET answer = 'A activação dos módulos especializados não é feita directamente pelos membros do workspace. O Owner, o Editor e o Viewer utilizam os módulos que já estejam activos e de acordo com as permissões atribuídas. Para pedir acesso a um módulo ainda não activo, consulte a respectiva página no catálogo. A activação depende da validação e autorização do Administrador Global.'
WHERE module = 'core'
  AND question = 'Porque não consigo activar outro módulo?';

COMMIT;
