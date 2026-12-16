-- Align published Works FAQ with dynamic-form validation and the Campo photo queue.
-- Keep the more complete form-creation article and unpublish its duplicate.
-- No operational Works records or permissions are changed.

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e escolha «Modelos de formulários», na área «Acompanhamento operacional». Seleccione «Novo modelo». Indique um nome com pelo menos dois caracteres, uma descrição (opcional) e o tipo: Visita, Inspecção, Verificação ou Outro. Mantenha pelo menos uma secção e preencha o título da secção e o rótulo de cada campo. Pode acrescentar campos Texto, Número, Data, Escolha, Confirmação, Anexo ou Fotografia. Para «Escolha», introduza pelo menos uma opção, uma por linha. Marque os campos que têm de ser respondidos. Num campo «Confirmação» obrigatório, a resposta é booleana: marcado corresponde a «Sim» e desmarcado corresponde a «Não». A caixa começa desmarcada; não é necessário marcá-la para concluir. Termine em «Guardar rascunho» ou «Publicar versão». É necessária permissão de escrita.',
    reviewed_at = now(),
    updated_at = now()
WHERE id = '16d0e0f6-8bb0-4b42-bee0-e5bd2227a3ab'
  AND is_published = true;

UPDATE public.fkt_support_faq
SET is_published = false,
    reviewed_at = now(),
    updated_at = now()
WHERE id = '4c228cf3-3280-451d-8821-3a47cf93961d'
  AND is_published = true;

UPDATE public.fkt_support_faq
SET answer = 'No modo Escritório, quando a ligação à Internet regressa, abra o painel de estado de sincronização, abaixo da barra superior, e escolha «Sincronizar agora». Aguarde pelo estado «Tudo sincronizado». Se surgir um conflito ou erro, a operação permanece pendente até ser resolvida; consulte a mensagem apresentada e não assuma que os dados já chegaram ao servidor. No modo Campo, o registo de visitas e ocorrências requer ligação à Internet. As fotografias associadas a uma visita ou ocorrência podem, contudo, ficar guardadas na fila offline e ser sincronizadas posteriormente, após revalidação do acesso ao espaço de trabalho.',
    reviewed_at = now(),
    updated_at = now()
WHERE id = 'cfecc8ef-6777-4b37-acaf-24ad753e15d9'
  AND is_published = true;

UPDATE public.fkt_support_faq
SET answer = 'No modo Escritório do FKT Works, a fila local permite criar e editar registos de visitas e ocorrências, além de guardar fotografias pendentes de envio. Dados de leitura previamente consultados — obra, visitas, ocorrências e acções — podem estar disponíveis em cache neste dispositivo durante, no máximo, 24 horas desde a sua gravação local. Isto não permite criar ou editar acções offline. Documentos, planeamento e formulários não devem ser considerados disponíveis para utilização offline. As fotografias já submetidas ao servidor exigem ligação para serem consultadas. No modo Campo, o registo de visitas e ocorrências exige ligação à Internet; as fotografias associadas a esses registos podem ficar pendentes na fila offline e ser sincronizadas posteriormente, após revalidação do acesso ao espaço de trabalho. Consulte o indicador de sincronização antes de considerar o trabalho concluído.',
    reviewed_at = now(),
    updated_at = now()
WHERE id = 'e1bf49ee-e813-467c-b2be-4459bd3b3683'
  AND is_published = true;

UPDATE public.fkt_support_faq
SET answer = 'Abra a obra e escolha «Nova ação» no cabeçalho. Preencha o campo «Ação», que é obrigatório. O campo «Responsável» permite escrever uma identificação em texto livre; não atribui, por si só, a acção a uma conta ou membro do espaço de trabalho. Pode indicar prazo e prioridade (Baixa, Normal, Alta ou Urgente) e, se aplicável, associar a acção à visita de origem e/ou a uma ocorrência. Termine em «Guardar acção». Para atribuir a acção a um membro do espaço de trabalho, abra depois «FKT Works» > «Obras» > «Fila de acções» e utilize «Atribuir a membro». A criação e a atribuição dependem das permissões de escrita.',
    reviewed_at = now(),
    updated_at = now()
WHERE id = '09bd9779-f34d-42f3-bd23-7438033a1a82'
  AND is_published = true;

UPDATE public.fkt_support_faq
SET answer = 'A conclusão é validada pelo servidor. Verifique se os campos obrigatórios estão preenchidos e têm o tipo correcto. Texto, Data e Escolha têm de conter valores válidos; Número tem de ser numérico; Confirmação tem de conter um valor booleano (marcado = «Sim», desmarcado = «Não»); Anexo e Fotografia obrigatórios têm de ter pelo menos um documento ou fotografia associado à visita ou ocorrência. A caixa de Confirmação começa desmarcada, pelo que não tem de a marcar para concluir. Num campo Escolha, a resposta tem de corresponder a uma das opções definidas no modelo. Corrija os restantes campos e tente «Validar e concluir» novamente. Se a mensagem persistir, registe o texto exacto do erro para o suporte.',
    reviewed_at = now(),
    updated_at = now()
WHERE id = '0b2e861f-1f50-4576-a030-bacb9e82c97d'
  AND is_published = true;
