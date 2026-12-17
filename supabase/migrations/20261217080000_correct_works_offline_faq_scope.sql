-- Align the published Works offline FAQ with the implemented queue and snapshot TTL.
UPDATE public.fkt_support_faq
SET answer = 'O FKT Works tem suporte offline limitado, não funcionamento integral sem Internet. A fila local permite criar e editar registos de visitas e ocorrências e guardar fotografias novas para envio posterior. Não permite criar ou editar acções offline. Documentos, planeamento, formulários e fotografias já enviadas para o servidor exigem ligação à Internet. Os dados de leitura previamente consultados — obra, visitas, ocorrências e acções — podem ser consultados neste dispositivo durante um máximo de 24 horas desde a gravação do snapshot local; depois desse prazo deixam de ser apresentados até serem novamente obtidos online. Quando a ligação regressa, a aplicação revalida o acesso ao espaço de trabalho e tenta sincronizar as operações pendentes. Um erro ou conflito pode impedir a sincronização: confirme no indicador de estado que aparece «Tudo sincronizado» antes de considerar o trabalho concluído. A instalação da aplicação como PWA não significa que todas as funcionalidades estejam disponíveis offline.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = 'e1bf49ee-e813-467c-b2be-4459bd3b3683'
  AND module = 'works'
  AND question = 'O que fica disponível no FKT Works sem Internet?';

-- Describe synchronization triggers and the actual manual control without
-- referring to the not-yet-global Campo/Escritório experience.
UPDATE public.fkt_support_faq
SET answer = 'Quando a ligação à Internet regressa, o FKT Works tenta sincronizar automaticamente as operações pendentes. Também volta a tentar quando a aplicação recupera o foco ou fica novamente visível e quando é aberta com ligação disponível. Antes de enviar, revalida a sessão e o acesso ao espaço de trabalho. Se existirem operações pendentes e não houver um bloqueio ou conflito, pode iniciar uma tentativa através de «Sincronizar agora», no painel de estado da sincronização. Se surgir um conflito, compare as versões «Neste dispositivo» e «Servidor» e escolha conscientemente qual deve prevalecer. Se a autorização não puder ser confirmada ou ocorrer um erro, as operações permanecem neste dispositivo e não devem ser consideradas sincronizadas. Aguarde pelo estado «Tudo sincronizado» antes de considerar o trabalho concluído.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = 'cfecc8ef-6777-4b37-acaf-24ad753e15d9'
  AND module = 'works'
  AND question = 'Como sincronizo os registos feitos sem Internet?';
