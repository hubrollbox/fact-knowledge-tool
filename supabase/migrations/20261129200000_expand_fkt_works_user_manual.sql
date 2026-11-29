-- FKT Works user manual: align existing guidance with current screens and document core workflows.
UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e seleccione a obra. O detalhe está organizado nos separadores «Indicadores», «Diário», «Ocorrências», «Ações», «Planeamento», «Documentos» e «Recepção». Os separadores disponíveis permitem consultar os registos e acompanhar o trabalho dessa obra.'
WHERE module='works' AND question='Como entro no detalhe de uma obra?';

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e seleccione a obra. No separador «Diário» consulta os registos. Pode filtrar por data inicial e final, tipo de registo (Diário de obra, Visita, Reunião ou Fiscalização) e pesquisar texto dos registos. Para criar um registo, utilize «Registar no diário».'
WHERE module='works' AND question='Onde encontro o Diário de uma obra?';

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e seleccione a obra. No separador «Diário», aplique, se necessário, os filtros de data e tipo de registo. Escolha «Relatório do período». Na página do relatório, utilize «Imprimir / Guardar PDF» e, na janela de impressão do dispositivo, escolha guardar como PDF. Antes de emitir, confirme se o período e os registos apresentados estão correctos.'
WHERE module='works' AND question='Como gero o relatório do Diário em PDF?';

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e seleccione a obra. No cabeçalho do detalhe, escolha «Registar no diário». Indique o tipo de registo (Diário de obra, Visita, Reunião ou Fiscalização), a data e o texto obrigatório em «O que aconteceu hoje?». A hora é opcional. Em «Informação complementar» pode acrescentar técnico/responsável, condições meteorológicas, equipas e intervenientes, equipamentos, materiais, condicionantes, atrasos e notas. Termine em «Guardar registo». Depois de guardar, a aplicação abre o detalhe do registo.'
WHERE module='works' AND question='Como registo uma entrada no Diário da obra?';

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e seleccione a obra. No cabeçalho, escolha «Nova ocorrência». O campo «O que encontrou?» (título) é obrigatório. Pode acrescentar descrição, localização, gravidade e, em «Classificação técnica», tipo e especialidade. Para juntar evidência, escolha «Tirar fotografia» ou «Escolher foto» e, opcionalmente, escreva uma legenda. O ficheiro tem de ser uma imagem e não pode exceder 20 MB; a aplicação prepara/comprime a fotografia antes do envio. Termine em «Guardar ocorrência». Se a ocorrência ficar guardada mas a fotografia falhar, a aplicação informa-o e permite tentar novamente o envio.'
WHERE module='works' AND question='Como registo uma ocorrência numa obra?';

UPDATE public.fkt_support_faq
SET answer = 'Abra a obra e escolha «Nova ação». Preencha a descrição da acção, que é obrigatória. Pode indicar responsável, prazo, prioridade (Baixa, Normal, Alta ou Urgente), visita de origem e ocorrência ligada. Termine em «Guardar acção». A associação à visita ou ocorrência é opcional.'
WHERE module='works' AND question='Como crio uma ação para acompanhar um problema?';

UPDATE public.fkt_support_faq
SET answer = 'No ecrã «Obras», abra «Modelos de formulários», na área «Acompanhamento operacional», e escolha «Novo modelo». Indique o nome, a descrição (opcional) e o tipo: Visita, Inspecção, Verificação ou Outro. Crie pelo menos uma secção e acrescente campos do tipo Texto, Número, Data, Escolha, Confirmação, Anexo ou Fotografia. Nos campos do tipo Escolha, defina as opções, uma por linha. Marque os campos obrigatórios quando necessário. Termine em «Guardar rascunho» para continuar mais tarde ou «Publicar versão» para disponibilizar a versão. É necessária permissão de escrita.'
WHERE module='works' AND question='Onde crio um modelo de formulário?';

UPDATE public.fkt_support_faq
SET answer = 'O FKT Works disponibiliza uma fila offline para operações suportadas: criação e edição de registos do Diário/visitas e ocorrências, bem como fotografias. A disponibilidade offline não significa que todas as páginas, documentos, ações, planeamento ou formulários estejam acessíveis sem Internet. Os dados previamente consultados e guardados em cache podem continuar disponíveis neste dispositivo. As operações suportadas ficam pendentes e são enviadas quando a ligação regressar. Consulte o estado de sincronização no topo da área Works e confirme que indica «Tudo sincronizado» antes de considerar o trabalho concluído.'
WHERE module='works' AND question='Como sincronizo os registos feitos sem Internet?';

UPDATE public.fkt_support_faq
SET reviewed_at = NULL
WHERE module='works'
  AND question IN (
    'Como entro no detalhe de uma obra?',
    'Onde encontro o Diário de uma obra?',
    'Como gero o relatório do Diário em PDF?',
    'Como registo uma entrada no Diário da obra?',
    'Como registo uma ocorrência numa obra?',
    'Como crio uma ação para acompanhar um problema?',
    'Onde crio um modelo de formulário?',
    'Como sincronizo os registos feitos sem Internet?'
  );

INSERT INTO public.fkt_support_faq (module,category,question,answer,is_published,sort_order,reviewed_at)
SELECT 'works', v.category, v.question, v.answer, true, v.sort_order, NULL
FROM (VALUES
 ('Diário','Que tipos de registo posso criar no Diário da obra?',
  'Ao escolher «Registar no diário», o campo «Tipo de registo» permite seleccionar «Diário de obra», «Visita», «Reunião» ou «Fiscalização». Todos ficam consultáveis no separador «Diário» da obra. Escolha o tipo que corresponde ao acto que está a documentar; não crie registos duplicados apenas para classificar o mesmo acontecimento.',470),
 ('Diário','Como filtro e procuro registos no Diário?',
  'Abra a obra e entre no separador «Diário». Pode definir «Desde» e «Até», escolher o tipo de registo (Todos, Diário de obra, Visita, Reunião ou Fiscalização) e escrever termos no campo «Pesquisar no diário». A pesquisa incide sobre os dados textuais do registo, como técnico, meteorologia, trabalhos executados, equipa, equipamentos, materiais, condicionantes, atrasos e notas. Se não surgirem resultados, confirme os filtros e experimente termos mais simples.',480),
 ('Ocorrências','Que fotografias posso anexar a uma ocorrência?',
  'Pode tirar uma fotografia com a câmara do dispositivo ou escolher uma imagem existente. Só são aceites ficheiros de imagem até 20 MB. A aplicação prepara/comprime a fotografia antes de a enviar. Pode acrescentar uma legenda. Se a ocorrência for guardada mas o envio da fotografia falhar, não precisa de criar outra ocorrência: siga a mensagem apresentada e tente novamente o envio da fotografia.',490),
 ('Ações','Como acompanho as ações de uma obra?',
  'No ecrã «Obras», abra «Fila de acções» na área «Acompanhamento operacional» para consultar a lista transversal. Também pode abrir uma obra e entrar no separador «Ações» para consultar as acções dessa obra. A partir do detalhe de uma acção pode consultar e acompanhar a informação associada. A fila não substitui a consulta do contexto da obra ou da ocorrência de origem.',500),
 ('Formulários','Que campos posso incluir num modelo de formulário?',
  'Cada modelo pode conter secções e campos. Os tipos de campo disponíveis são Texto, Número, Data, Escolha, Confirmação, Anexo e Fotografia. Pode definir se cada campo é obrigatório. Para campos do tipo Escolha, tem de configurar pelo menos uma opção. Um modelo tem de ter um nome com pelo menos dois caracteres, pelo menos uma secção e títulos de secção/campo preenchidos.',510),
 ('Trabalho offline','O que fica disponível no FKT Works sem Internet?',
  'O modo offline não corresponde a uma cópia integral da aplicação. A fila suporta operações de criação/edição de registos do Diário/visitas e ocorrências, além do envio posterior de fotografias. Alguns dados previamente consultados podem estar disponíveis em cache neste dispositivo. Outras áreas, como documentos, ações, planeamento e formulários, não devem ser consideradas utilizáveis offline sem confirmação específica. Consulte sempre o indicador de sincronização.',520),
 ('Trabalho offline','O que faço quando aparece um conflito de sincronização?',
  'Quando o servidor e o dispositivo têm alterações incompatíveis ao mesmo registo, o FKT assinala um conflito. Abra «Resolver conflito» no painel de sincronização e compare os campos apresentados nas colunas «Neste dispositivo» e «Servidor». Escolha «Manter versão do servidor» para descartar as alterações locais em conflito, ou «Manter versão local» para voltar a enviar a versão deste dispositivo (esta opção exige ligação à Internet). Se não tiver a certeza, não escolha ao acaso: compare os dados e confirme com os intervenientes antes de decidir.',530)
) AS v(category,question,answer,sort_order)
WHERE NOT EXISTS (
 SELECT 1 FROM public.fkt_support_faq f
 WHERE f.module='works' AND f.question=v.question
);
