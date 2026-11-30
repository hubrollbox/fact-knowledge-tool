UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e seleccione a obra. No separador «Diário», utilize «Relatório do período». Este relatório apresenta os registos cronológicos do período escolhido, com identificação da obra e, quando disponíveis, fotografias e documentos associados. Na página do relatório, escolha «Imprimir / Guardar PDF» e, na janela de impressão do dispositivo, seleccione guardar como PDF. Este procedimento é diferente do relatório individual de uma visita.'
WHERE module='works' AND question='Como gero o relatório do Diário em PDF?';

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e seleccione a obra. No separador «Diário», abra o registo pretendido. Na página da visita, encontra o bloco «Formulários e listas de verificação», as ocorrências associadas, as fotografias e os documentos. Para emitir o relatório individual, escolha «Gerar relatório PDF». Na página do relatório, pode emitir uma versão registada através de «Emitir relatório» e também utilizar «Imprimir / Guardar PDF».'
WHERE module='works' AND question='Como consulto uma visita?';

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras», seleccione a obra e entre no separador «Ocorrências». Escolha a ocorrência para abrir o dossier. Pode consultar e, conforme as permissões, editar os dados, fotografias, factos, análise, referências técnicas, classificação, documentos associados, formulários ligados à visita, acções, acompanhamento da eficácia e histórico.'
WHERE module='works' AND question='Como consulto uma ocorrência?';

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e escolha «Modelos de formulários», na área «Acompanhamento operacional». Seleccione «Novo modelo». Indique um nome com pelo menos dois caracteres, descrição (opcional) e tipo: Visita, Inspecção, Verificação ou Outro. Mantenha pelo menos uma secção e dê um título à secção e a cada campo. Pode acrescentar campos Texto, Número, Data, Escolha, Confirmação, Anexo ou Fotografia. Para «Escolha», introduza pelo menos uma opção, uma por linha. Marque os campos obrigatórios. Termine em «Guardar rascunho» ou «Publicar versão». É necessária permissão de escrita.'
WHERE module='works' AND question='Onde crio um modelo de formulário?';

UPDATE public.fkt_support_faq
SET answer = 'Abra a obra e entre no separador «Documentos». Na área «Arquivar documento», preencha o título e escolha o ficheiro. Pode indicar categoria (Projecto, Norma / Regulamento, Ficha técnica, Relatório, Correspondência ou Outro), origem, número/código, data, notas e associar o documento a uma visita e/ou ocorrência. Os formatos aceites são PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, JPG, JPEG e PNG; o limite é 25 MB. Termine em «Guardar documento». Os ficheiros ficam privados.'
WHERE module='works' AND question='Como arquivo um documento na obra?';

UPDATE public.fkt_support_faq
SET answer = 'Na obra, abra «Documentos», localize o documento e escolha «Nova versão». Seleccione o ficheiro actualizado. A nova versão fica associada ao mesmo documento e o histórico anterior é preservado. São aceites PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, JPG, JPEG e PNG, até 25 MB.'
WHERE module='works' AND question='Como acrescento uma nova versão de um documento?';

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras» e escolha «Fila de acções», na área «Acompanhamento operacional». No topo encontra indicadores de acções abertas, atrasadas, com prazo nos próximos três dias e ocorrências sem análise/conclusão. Use os filtros por pesquisa, estado, responsável (incluindo «Atribuídas a mim» e «Sem responsável»), prazo e obra. Cada acção permite consultar comentários e anexos; quando está ligada a uma ocorrência, também apresenta a verificação de eficácia e a ligação para abrir o dossier.'
WHERE module='works' AND question='Onde vejo as ações pendentes?';

UPDATE public.fkt_support_faq
SET answer = 'Na «Fila de acções», localize a acção e, se tiver permissões de escrita, utilize «Atribuir a membro» para seleccionar um membro elegível do espaço de trabalho. Para retirar a atribuição, escolha «Sem atribuição». Também pode alterar o estado no selector da própria acção. A lista permite filtrar por responsável, estado, prazo e obra.'
WHERE module='works' AND question='Como acompanho as ações de uma obra?';

UPDATE public.fkt_support_faq
SET answer = 'O indicador de sincronização aparece na área Works. Pode apresentar «Tudo sincronizado», «A sincronizar alterações», «Sem ligação à Internet», «Armazenamento offline indisponível» ou a quantidade de registos/fotografias pendentes. Quando existe ligação, a fila tenta sincronizar automaticamente ao recuperar a ligação, ao regressar à janela ou ao tornar a página visível. Se existirem operações pendentes, pode escolher «Sincronizar agora». Não feche o trabalho nem considere os dados enviados enquanto existirem pendências ou erros.'
WHERE module='works' AND question='Como sincronizo os registos feitos sem Internet?';

UPDATE public.fkt_support_faq
SET answer = 'Quando existe um conflito, escolha «Resolver conflito» e compare os campos apresentados para «Neste dispositivo» e «Servidor». «Manter versão do servidor» elimina a operação local em conflito e conserva o valor remoto. «Manter versão local» mantém a alteração deste dispositivo e tenta sincronizá-la, opção que exige ligação à Internet. Se não conseguir determinar qual é a versão correcta, não escolha ao acaso: confirme a informação com os intervenientes antes de resolver.'
WHERE module='works' AND question='O que faço quando aparece um conflito de sincronização?';

UPDATE public.fkt_support_faq
SET reviewed_at = NULL
WHERE module='works' AND question IN (
 'Como gero o relatório do Diário em PDF?',
 'Como consulto uma visita?',
 'Como consulto uma ocorrência?',
 'Onde crio um modelo de formulário?',
 'Como arquivo um documento na obra?',
 'Como acrescento uma nova versão de um documento?',
 'Onde vejo as ações pendentes?',
 'Como acompanho as ações de uma obra?',
 'Como sincronizo os registos feitos sem Internet?',
 'O que faço quando aparece um conflito de sincronização?'
);

INSERT INTO public.fkt_support_faq (module,category,question,answer,is_published,sort_order,reviewed_at)
SELECT 'works', v.category, v.question, v.answer, true, v.sort_order, NULL
FROM (VALUES
 ('Formulários','Como preencho e concluo um formulário numa visita?',
  'Abra o registo da visita. No bloco «Formulários e listas de verificação», escolha um modelo activo no campo «Iniciar formulário». O formulário é criado como rascunho. Preencha os campos apresentados: Texto, Número, Data, Escolha, Confirmação, Anexo ou Fotografia. Os anexos e fotografias seleccionáveis são os que já estão associados à visita. Escolha «Guardar respostas» para guardar o rascunho. Quando estiver pronto, escolha «Validar e concluir». O servidor verifica os campos obrigatórios e os tipos de dados. Depois de concluído, o formulário fica bloqueado para edição e pode ser incluído no relatório da visita.',540),
 ('Formulários','Porque não consigo concluir um formulário?',
  'A conclusão é validada pelo servidor. Verifique se todos os campos assinalados com asterisco estão preenchidos. Campos Texto, Data e Escolha têm de conter valores válidos; Número tem de ser numérico; Confirmação tem de ser marcada; Anexo e Fotografia obrigatórios têm de ter pelo menos um documento ou fotografia associado à visita ou ocorrência. Num campo Escolha, a resposta tem de corresponder a uma das opções definidas no modelo. Corrija os campos e tente «Validar e concluir» novamente. Se a mensagem persistir, registe o texto exacto do erro para o suporte.',550),
 ('Formulários','Como uso um formulário numa ocorrência?',
  'Abra o dossier da ocorrência que está ligada a uma visita. No bloco «Formulários e listas de verificação», escolha um modelo activo em «Iniciar formulário». Preencha as respostas. Os campos do tipo Fotografia apresentam fotografias associadas à ocorrência; os campos do tipo Anexo apresentam documentos associados à ocorrência. Guarde o rascunho ou escolha «Validar e concluir». Uma ocorrência sem visita associada não apresenta este bloco de formulários.',560),
 ('Relatórios','Como emito o relatório individual de uma visita?',
  'Abra «FKT Works» > «Obras», seleccione a obra e, no separador «Diário», abra a visita pretendida. Escolha «Gerar relatório PDF». O relatório reúne os dados da visita, ocorrências associadas, fotografias, análise e referências disponíveis, formulários concluídos e acções ligadas às ocorrências dessa visita. Escolha «Emitir relatório» para registar uma versão e «Imprimir / Guardar PDF» para obter uma cópia em PDF através da impressão do dispositivo.',570),
 ('Ações','Como atribuo uma ação a um membro da equipa?',
  'Abra «Obras» > «Fila de acções». Na acção pretendida, use «Atribuir a membro» e escolha um membro elegível. Para retirar a atribuição, escolha «Sem atribuição». A lista de membros apresenta o identificador abreviado e o papel no espaço de trabalho; confirme que selecciona a pessoa correcta antes de guardar.',580),
 ('Ações','Como registo a verificação da eficácia de uma ação?',
  'A verificação só fica disponível depois de a acção estar no estado «Concluída» e quando está ligada a uma ocorrência. Na «Fila de acções», abra a secção «Verificação da eficácia». Escolha «Eficaz», «Parcialmente eficaz» ou «Ineficaz» e preencha «O que foi verificado?» (obrigatório). Pode acrescentar evidência escrita e seleccionar uma fotografia já associada à ocorrência. Termine em «Registar verificação». A conclusão da acção não resolve automaticamente a ocorrência.',590),
 ('Ações','Como anexo um ficheiro a uma ação?',
  'Na «Fila de acções», localize a acção e escolha «Anexar ficheiro». São aceites PDF, DOCX, XLSX, PPTX, TXT, JPG e PNG, até 25 MB. O ficheiro é carregado e associado à acção; depois de concluído o envio, fica listado na área «Anexos» com a opção «Abrir». É necessária permissão de escrita.',600),
 ('Documentos','Como consulto documentos associados a uma visita ou ocorrência?',
  'Abra a visita ou o dossier da ocorrência e consulte «Documentos associados». Aí encontra os documentos ligados ao registo. Também pode consultar o arquivo documental geral no separador «Documentos» da obra. Os ficheiros são privados e o acesso depende das permissões do espaço de trabalho.',610)
) AS v(category,question,answer,sort_order)
WHERE NOT EXISTS (
 SELECT 1 FROM public.fkt_support_faq f
 WHERE f.module='works' AND f.question=v.question
);
