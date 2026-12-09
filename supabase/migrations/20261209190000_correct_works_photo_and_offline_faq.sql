-- Keep the published FKT Works help content aligned with the implemented
-- photo upload and offline queue behaviour. Preserve reviewed_at: this migration
-- corrects copy but does not constitute a functional review of the live UI.

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e seleccione a obra. No cabeçalho, escolha «Nova ocorrência». O campo «O que encontrou?» (título) é obrigatório. Pode acrescentar descrição, localização, gravidade e, em «Classificação técnica», tipo e especialidade. Para juntar evidência, escolha «Tirar fotografia» ou «Escolher foto» e, opcionalmente, escreva uma legenda. O ficheiro tem de ser uma imagem e não pode exceder 20 MB. O FKT não comprime automaticamente a fotografia: envia o ficheiro seleccionado. Se não houver ligação, a fotografia pode ficar pendente no dispositivo e será enviada quando a ligação regressar. Termine em «Guardar ocorrência».'
WHERE module = 'works'
  AND question = 'Como registo uma ocorrência numa obra?';

UPDATE public.fkt_support_faq
SET answer = 'Pode tirar uma fotografia com a câmara do dispositivo ou escolher uma imagem existente. Só são aceites ficheiros de imagem até 20 MB. O FKT não comprime automaticamente a fotografia: envia o ficheiro seleccionado. Pode acrescentar uma legenda. Sem ligação à Internet, a nova fotografia pode ficar pendente no dispositivo e será enviada quando a ligação regressar. Se surgir uma mensagem de erro, leia-a antes de repetir o envio.'
WHERE module = 'works'
  AND question = 'Que fotografias posso anexar a uma ocorrência?';

UPDATE public.fkt_support_faq
SET answer = 'Sem ligação à Internet, a fila local permite criar e editar registos do Diário/visitas e ocorrências, além de guardar novas fotografias pendentes de envio. Dados de leitura previamente consultados — obra, visitas, ocorrências e acções — podem estar disponíveis em cache neste dispositivo durante, no máximo, 24 horas desde a sua gravação local. Isto não permite criar ou editar acções offline. Documentos, planeamento e formulários não devem ser considerados disponíveis para utilização offline. As fotografias já submetidas ao servidor também exigem ligação à Internet. Consulte o indicador de sincronização antes de considerar o trabalho concluído.'
WHERE module = 'works'
  AND question = 'O que fica disponível no FKT Works sem Internet?';

UPDATE public.fkt_support_faq
SET answer = 'Quando a ligação à Internet regressa, a aplicação tenta sincronizar a fila pendente. Também volta a tentar quando recupera o foco ou fica novamente visível. Pode iniciar uma tentativa manual no painel de estado de sincronização, abaixo da barra superior, através de «Sincronizar agora». Aguarde pelo estado «Tudo sincronizado». Se surgir um conflito ou erro, a operação permanece pendente até ser resolvida; consulte a mensagem apresentada e não assuma que os dados já chegaram ao servidor.'
WHERE module = 'works'
  AND question = 'Como sincronizo os registos feitos sem Internet?';

-- Retire apenas as duas perguntas redundantes; os registos são preservados.
UPDATE public.fkt_support_faq
SET is_published = false
WHERE module = 'works'
  AND question IN (
    'Que operações do FKT Works posso realizar sem Internet?',
    'Como sincronizo os registos quando a ligação à Internet regressa?'
  );
