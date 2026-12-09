-- Distinguish the Works Office offline queue from the online-only Campo capture flow.
UPDATE public.fkt_support_faq
SET answer = 'No modo Escritório do FKT Works, a fila local permite criar e editar registos de visitas e ocorrências, além de guardar novas fotografias pendentes de envio. Dados de leitura previamente consultados — obra, visitas, ocorrências e acções — podem estar disponíveis em cache neste dispositivo durante, no máximo, 24 horas desde a sua gravação local. Isto não permite criar ou editar acções offline. Documentos, planeamento e formulários não devem ser considerados disponíveis para utilização offline. As fotografias já submetidas ao servidor também exigem ligação à Internet. No modo Campo, o registo de visitas, ocorrências e a submissão de fotografias exigem ligação à Internet; não confunda esse percurso com a fila offline do modo Escritório. Consulte o indicador de sincronização antes de considerar o trabalho concluído.'
WHERE module = 'works'
  AND question = 'O que fica disponível no FKT Works sem Internet?';

UPDATE public.fkt_support_faq
SET answer = 'No modo Escritório, quando a ligação à Internet regressa, a aplicação tenta sincronizar a fila pendente. Também volta a tentar quando recupera o foco ou fica novamente visível. Pode iniciar uma tentativa manual no painel de estado de sincronização, abaixo da barra superior, através de «Sincronizar agora». Aguarde pelo estado «Tudo sincronizado». Se surgir um conflito ou erro, a operação permanece pendente até ser resolvida; consulte a mensagem apresentada e não assuma que os dados já chegaram ao servidor. O modo Campo não utiliza esta fila para registar visitas, ocorrências ou submeter fotografias: essas operações exigem ligação à Internet.'
WHERE module = 'works'
  AND question = 'Como sincronizo os registos feitos sem Internet?';
