-- Align public Core activation FAQs with the verified production activation rules.
-- Works is the only module currently enabled for normal self-service activation.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Depois de criar e confirmar a conta e iniciar sessão, prepare o workspace e consulte os módulos disponíveis. Actualmente, o FKT Works é o único módulo aberto à activação normal. Os restantes módulos ainda não estão disponíveis para utilização geral.'
WHERE module = 'core'
  AND question = 'Como configuro o meu primeiro workspace e escolho um módulo?';

UPDATE public.fkt_support_faq
SET answer = 'Abra «Módulos» no menu da aplicação. Actualmente, apenas o FKT Works está aberto à activação normal. Os restantes módulos podem ser consultados, mas ainda não podem ser activados para utilização geral. A activação também depende das permissões de escrita no workspace.'
WHERE module = 'core'
  AND question = 'Como escolho ou altero o módulo activo?';

UPDATE public.fkt_support_faq
SET answer = 'Actualmente, o FKT Works é o único módulo aberto à activação normal. Não é possível mudar para um módulo que ainda não esteja disponível. Quando existir mais do que um módulo activo no workspace, poderá seleccionar um módulo já activo sem criar outro workspace.'
WHERE module = 'core'
  AND question = 'Como mudo o módulo activo do meu workspace?';

UPDATE public.fkt_support_faq
SET answer = 'A activação depende da disponibilidade do módulo e das permissões da sua conta no workspace. Actualmente, apenas o FKT Works está aberto à activação normal. Os restantes módulos ainda não estão disponíveis para utilização geral; ter permissões de owner, admin ou editor não altera essa restrição.'
WHERE module = 'core'
  AND question = 'Porque não consigo activar outro módulo?';

UPDATE public.fkt_support_faq
SET answer = 'Abra «Módulos» no menu lateral. Em telemóvel, abra «Mais» e depois «Módulos». Seleccione o módulo para consultar a página de detalhe. Actualmente, apenas o FKT Works pode ser activado para utilização geral; os restantes módulos estão indisponíveis para activação normal.'
WHERE module = 'core'
  AND question = 'Como abro ou activo um módulo?';

COMMIT;
