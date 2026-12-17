-- Align the published Works offline FAQ with the implemented queue and snapshot TTL.
UPDATE public.fkt_support_faq
SET answer = 'O FKT Works tem suporte offline limitado, não funcionamento integral sem Internet. A fila local permite criar e editar registos de visitas e ocorrências e guardar fotografias novas para envio posterior. Não permite criar ou editar acções offline. Documentos, planeamento, formulários e fotografias já enviadas para o servidor exigem ligação à Internet. Os dados de leitura previamente consultados — obra, visitas, ocorrências e acções — podem ser consultados neste dispositivo durante um máximo de 24 horas desde a gravação do snapshot local; depois desse prazo deixam de ser apresentados até serem novamente obtidos online. Quando a ligação regressa, a aplicação revalida o acesso ao espaço de trabalho e tenta sincronizar as operações pendentes. Um erro ou conflito pode impedir a sincronização: confirme no indicador de estado que aparece «Tudo sincronizado» antes de considerar o trabalho concluído. A instalação da aplicação como PWA não significa que todas as funcionalidades estejam disponíveis offline.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = 'e1bf49ee-e813-467c-b2be-4459bd3b3683'
  AND module = 'works'
  AND question = 'O que fica disponível no FKT Works sem Internet?';
