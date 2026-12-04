-- Expand the public knowledge base into a task-oriented user manual.
-- Operational instructions are limited to Core and Works paths documented in
-- docs/support/FKT-GUIA-DO-UTILIZADOR.md. Unavailable modules receive status/scope
-- guidance only; legacy Dev content remains unpublished.
BEGIN;

-- Remove operational instructions for modules that are not open to general use.
UPDATE public.fkt_support_faq
SET is_published = false
WHERE module = 'dev'
   OR (module = 'lex' AND question IN (
     'Como organizo os factos de um processo?',
     'Como crio um processo no FKT Lex?',
     'Como estruturo as questões jurídicas e ligo fontes?',
     'Como guardo e revejo uma conclusão FIRAC?',
     'Como obtenho um relatório FIRAC em PDF?',
     'Como funciona o versionamento das conclusões?'
   ))
   OR (module = 'vet' AND question IN (
     'Como crio a ficha de um animal?',
     'Que dados posso guardar na ficha de um animal?',
     'Como consulto ou acrescento informação clínica?',
     'Como arquivo ou restauro a ficha de um animal?',
     'Onde consulto as ninhadas em que um animal participou?'
   ));

-- Core: account, workspace, navigation, permissions, search and support.
INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT v.module, v.category, v.question, v.answer, true, v.sort_order, NULL
FROM (VALUES
  ('core','Começar','Como está organizada a plataforma FKT?','O FKT é uma plataforma modular. O FKT Core reúne a conta, o espaço de trabalho, os membros, os papéis, as permissões e os elementos transversais. Cada módulo mantém os seus processos e dados próprios. O utilizador trabalha no contexto do espaço de trabalho seleccionado e num módulo de cada vez.',600),
  ('core','Espaço de trabalho','O que é o espaço de trabalho e porque devo confirmá-lo?','O espaço de trabalho é o contexto de organização e colaboração. Os membros, papéis, permissões e registos estão associados a esse contexto. Antes de criar ou consultar informação, confirme o espaço de trabalho activo. Se não encontrar um registo, verifique se está no espaço correcto e se o seu papel permite consultá-lo.',610),
  ('core','Módulos','Como abro ou activo um módulo?','Abra «Módulos» no menu lateral. Em telemóvel, abra «Mais» e depois «Módulos». Seleccione o módulo para consultar a página de detalhe. Quando o módulo está disponível e o seu papel o permite, escolha «Activar este módulo»; se já estiver activo, a opção passa a «Abrir módulo». Os módulos identificados como indisponíveis ou em preparação não podem ser activados para utilização geral.',620),
  ('core','Permissões','Porque não vejo uma opção ou não consigo executar uma operação?','As operações dependem do papel atribuído no espaço de trabalho e das permissões aplicadas no servidor. Se uma opção não estiver disponível, peça ao administrador do espaço de trabalho que confirme o seu papel e o acesso ao recurso. Não tente contornar as permissões através de ligações directas.',630),
  ('core','Pesquisa','Como utilizo a pesquisa transversal?','Na barra superior da aplicação, escolha «Pesquisar». Também pode abrir a pesquisa com Ctrl+K (Windows/Linux) ou Command+K (Mac). Escreva pelo menos dois caracteres. Pode filtrar por módulo, tipo de registo, espaço de trabalho, obra, intervalo de datas e estado. Seleccione um resultado para abrir o registo.',640),
  ('core','Pesquisa','A pesquisa procura texto dentro de ficheiros PDF e documentos Office?','Não. A pesquisa transversal procura texto nos registos e nos respectivos metadados acessíveis. O conteúdo interno de ficheiros PDF e documentos Office ainda não está indexado.',650),
  ('core','Conta','Como termino a sessão no FKT?','Abra o menu lateral da aplicação. Na parte inferior, junto à informação da conta, escolha «Sair». A sessão será terminada e regressará ao ecrã público.',660),
  ('core','Ajuda e Suporte','Como peço ajuda quando não encontro uma resposta?','Consulte primeiro a Base de Conhecimento e pesquise por palavra, expressão ou módulo. Se não encontrar resposta, inicie sessão, abra «Ajuda e Suporte» e escolha «Novo pedido». Indique o módulo, o assunto, o que estava a tentar fazer, os passos executados e a mensagem de erro. Não inclua palavras-passe, códigos de autenticação ou chaves secretas.',670),
  ('core','Ajuda e Suporte','Quem pode criar ou alterar perguntas frequentes?','A gestão das FAQ públicas está reservada ao Administrador Global FKT. Os utilizadores e os administradores dos espaços de trabalho podem consultar as respostas publicadas, mas não podem criar, editar, ordenar, publicar ou retirar FAQ.',680),

  ('works','Obras','Como abro uma obra e consulto a sua informação?','Abra «FKT Works» > «Obras» e seleccione a obra. No detalhe, consulte as áreas disponíveis: «Indicadores», «Diário», «Ocorrências», «Ações», «Planeamento», «Documentos» e «Recepção». O separador «Diário» reúne registos do tipo Diário de obra, Visita, Reunião e Fiscalização; não existe um separador autónomo «Visitas» neste percurso.',700),
  ('works','Diário','Como registo uma entrada no Diário da obra?','Abra «FKT Works» > «Obras» e seleccione a obra. No cabeçalho do detalhe, escolha «Registar no diário». Indique a data e preencha «O que aconteceu hoje?». Estes dois campos são obrigatórios. A hora e a «Informação complementar» são opcionais e podem incluir responsável, meteorologia, equipas, equipamentos, materiais, condicionantes, atrasos e notas. Termine em «Guardar registo».',710),
  ('works','Ocorrências','Como registo uma ocorrência numa obra?','Abra a obra e escolha «Nova ocorrência» no cabeçalho. Introduza o título e descreva o que foi observado. A fotografia é opcional: pode captá-la com a câmara ou escolhê-la no dispositivo; o limite documentado é 20 MB. Pode acrescentar legenda, localização, tipo e especialidade. Guarde a ocorrência. Registe factos observados e não apresente uma hipótese como causa confirmada.',720),
  ('works','Ações','Como crio uma acção para acompanhar um problema?','Abra a obra e escolha «Nova ação» no cabeçalho. Descreva a acção, campo obrigatório. Se aplicável, indique responsável, prazo e prioridade; pode associá-la à visita de origem ou a uma ocorrência. Termine em «Guardar acção». A operação depende da sua permissão de escrita.',730),
  ('works','Formulários','Como preencho e concluo um formulário dinâmico?','Os formulários são iniciados no detalhe de uma visita ou de uma ocorrência associada a visita. Uma ocorrência sem visita não apresenta o bloco de formulários. Seleccione um modelo activo, preencha os campos e escolha «Guardar respostas» para persistir o rascunho. Quando terminar, escolha «Validar e concluir». A validação ocorre no servidor e verifica os campos obrigatórios e os tipos; depois de concluído, o formulário fica bloqueado.',740),
  ('works','Relatórios','Qual é a diferença entre o relatório de visita e o relatório do Diário?','O relatório individual de visita documenta uma visita específica e permite emitir uma versão registada e imprimir/guardar em PDF. O relatório do Diário é cronológico: filtre o período no Diário e escolha «Relatório do período». Este último não substitui o relatório individual da visita.',750),
  ('works','Trabalho offline','Que operações do FKT Works posso realizar sem Internet?','A fila offline documentada abrange operações de Diário/visitas, ocorrências e novas fotografias pendentes de envio. Não considere documentos, acções, planeamento ou formulários como operações offline. Fotografias já submetidas exigem ligação à Internet e não ficam disponíveis em cache offline.',760),
  ('works','Trabalho offline','Como sincronizo os registos quando a ligação à Internet regressa?','Consulte o painel de estado de sincronização apresentado abaixo da barra superior. Quando existirem operações pendentes e houver ligação, escolha «Sincronizar agora» e aguarde pelo resultado. Se surgir um conflito, compare a versão local com a versão do servidor. Manter a versão do servidor descarta as alterações locais em conflito; manter a versão local exige ligação para sincronizar. Confirme que a fila ficou sincronizada antes de fechar a aplicação.',770),
  ('works','Medições','Uma execução reportada equivale a uma medição aprovada ou a pagamento?','Não. Uma quantidade reportada pelo Empreiteiro não equivale a uma medição aprovada pelo Fiscal. Um registo de execução não equivale, por si só, a certificação, factura ou pagamento. As operações de edição de rascunhos só devem ser utilizadas quando estiverem disponíveis na versão publicada e validadas em produção.',780),
  ('works','Formulários','Como crio um modelo de formulário?','Na área «Modelos de formulários», indique o nome do modelo, crie pelo menos uma secção e adicione campos com rótulos. Os tipos de campo suportados são Texto, Número, Data, Escolha, Confirmação, Anexo e Fotografia. Um campo do tipo Escolha exige que configure as respectivas opções. Pode guardar o modelo como rascunho ou publicar uma versão. Só os modelos activos ficam disponíveis para iniciar respostas.',785),
  ('works','Acompanhamento','Como acompanho as acções pendentes da equipa?','Abra «Fila de acções» na área de acompanhamento operacional. A fila é transversal ao espaço de trabalho e permite filtrar por estado, responsável, obra e prazo. Os indicadores identificam acções atrasadas, próximas dos três dias seguintes e ocorrências sem análise ou conclusão. A verificação da eficácia de uma acção só é permitida depois de concluída e quando está associada a uma ocorrência.',790),
  ('works','Documentos e anexos','Que ficheiros posso anexar a uma acção?','Os anexos de acções aceitam PDF, DOCX, XLSX, PPTX, TXT, JPG, JPEG e PNG, até 25 MB por ficheiro. Confirme o conteúdo e a associação ao registo antes de guardar. Não considere estes anexos disponíveis em modo offline.',795),

  ('inspect','Disponibilidade','O FKT Inspect já pode ser utilizado?','O FKT Inspect integra o catálogo FKT, mas o acesso geral ainda não está aberto. A informação pública descreve o âmbito previsto de segurança alimentar e HACCP; não constitui instrução operacional nem certificação de conformidade.',800),
  ('perito','Disponibilidade','O FKT Perito já pode ser utilizado?','O FKT Perito integra o catálogo FKT, mas o acesso geral ainda não está aberto. O âmbito previsto inclui processos, imóveis, vistorias, observações, evidências, medições e relatórios técnicos. Não existem ainda instruções operacionais para utilizadores finais.',810),
  ('lex','Disponibilidade','O FKT Lex já pode ser utilizado?','O FKT Lex integra o catálogo FKT, mas o acesso geral ainda não está aberto. O âmbito previsto inclui organização de processos jurídicos, intervenientes, factos, documentos, fontes, prazos e análise estruturada FIRAC. FIRAC não constitui aconselhamento jurídico automático.',820),
  ('vet','Disponibilidade','O FKT Vet já pode ser utilizado?','O FKT Vet integra o catálogo FKT, mas o acesso geral ainda não está aberto. O âmbito previsto inclui fichas de animais e organização de registos relacionados com a actividade. A informação registada não substitui actos clínicos nem a responsabilidade médico-veterinária.',830)
) AS v(module, category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.fkt_support_faq existing
  WHERE existing.module = v.module
    AND existing.question = v.question
);

COMMIT;
