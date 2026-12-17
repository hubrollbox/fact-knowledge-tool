-- Complete the Works budget creation FAQ with the server-side required fields.
UPDATE public.fkt_support_faq
SET answer = 'Para criar um orçamento, precisa de permissão de escrita na obra, indicar um título e acrescentar pelo menos uma linha válida. Cada linha exige uma descrição e uma taxa de IVA activa e vigente; numa linha por quantidade, indique quantidade, unidade e preço unitário, ou escolha uma verba global e indique o respectivo valor. A aplicação só disponibiliza a criação quando existe pelo menos uma taxa de IVA portuguesa activa e vigente configurada. Se surgir a mensagem «Não existem taxas de IVA portuguesas activas e vigentes configuradas», contacte o Administrador Global: só este perfil pode configurar as taxas. Para trabalhos adicionais ou a menos existem ainda requisitos próprios de versão contratual aprovada, justificação e documento de evidência.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = '2d46aac6-934f-49db-b084-b3096bb8e744'
  AND module = 'works'
  AND question = 'Porque não consigo criar um orçamento?'
  AND is_published = false;