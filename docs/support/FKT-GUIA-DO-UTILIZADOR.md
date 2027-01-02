# FKT — Manual de Utilizador

**Finalidade:** orientar a utilização da plataforma e dos módulos, com passos concretos apenas para percursos confirmados.  
**Idioma:** português europeu.  
**Critério editorial:** só são descritos como procedimentos os percursos implementados, publicados e validados. O âmbito previsto ou a existência de código não confirmam disponibilidade operacional.  
**Nota de disponibilidade:** o catálogo público não significa que todos os módulos estejam activados. Após registo, confirmação de email (quando exigida) e aceitação dos Termos aplicáveis, o utilizador pode aceder ao FKT Core. A Tesouraria faz parte do Core e não exige activação ou subscrição própria. Os módulos verticais especializados continuam sujeitos às respectivas regras de disponibilização.

## Plataforma FKT — conta, workspace e navegação

### Criar conta e iniciar sessão

Crie a conta com o endereço de email e a palavra-passe que pretende utilizar. Confirme o endereço através da ligação enviada por email, quando solicitado. Depois da confirmação e da aceitação dos Termos aplicáveis, pode iniciar sessão e configurar o FKT Core.

### Página de acesso — FKT Portal ou Plataforma FKT

A página `/login` apresenta duas opções distintas:

- **FKT Portal:** para pessoas externas convidadas por uma organização. A escolha encaminha a autenticação para o contexto do Portal, sem criar uma conta ou workspace separado.
- **Plataforma FKT:** para utilizadores que trabalham directamente na organização, com acesso ao FKT Core e aos módulos autorizados.

As duas opções utilizam a mesma identidade e o mesmo serviço de autenticação. A escolha do destino não concede permissões: depois do início de sessão, o servidor valida a relação externa, o convite, a membership, os módulos activos e as permissões aplicáveis. O Portal e a Plataforma mantêm áreas e contextos distintos.

**Estado do Portal:** a existência da opção de acesso e da documentação não prova que o Portal esteja operacional na Supabase oficial. As migrations e a validação runtime com contas reais continuam pendentes; não utilizar com dados reais até confirmação da disponibilização.

Não é necessária aprovação administrativa da conta para aceder ao Core. Se foi convidado para um workspace existente, utilize o mesmo endereço de email do convite e aceite-o depois de iniciar sessão; o convite aplica apenas o papel e os acessos atribuídos.

Na V1 não existem pagamentos nem checkout. O registo cria uma conta FKT e o workspace comum. A Tesouraria é uma capacidade do Core, incluída sem compra, subscrição ou activação separada. Os módulos verticais especializados mantêm regras próprias de disponibilização; a criação da conta não os activa.

### Recuperar o acesso

No ecrã de início de sessão, utilize a opção de recuperação de palavra-passe e siga a mensagem enviada para o endereço associado à conta. Se não receber a mensagem, confirme a pasta de correio não solicitado e se introduziu o endereço correcto. Não partilhe palavras-passe nem códigos de recuperação com o suporte.

O FKT é uma plataforma modular. O FKT Core fornece a conta, o espaço de trabalho, os membros, os papéis, as permissões e os elementos transversais. Cada módulo mantém os seus próprios processos e dados.

O utilizador trabalha num único espaço de trabalho, que pode ter vários módulos activos em simultâneo. A navegação apresenta as áreas disponíveis desses módulos no mesmo ambiente; não é necessário mudar o módulo activo para alternar entre tarefas de domínios diferentes. Cada módulo mantém os seus próprios processos, regras e registos: partilhar o workspace e o dashboard não mistura nem duplica os dados de origem.

### Campo e Escritório

Campo e Escritório são experiências transversais da plataforma FKT, não módulos, contas ou espaços de trabalho independentes. São distribuídas em duas aplicações instaláveis — FKT Campo (Android) e FKT Escritório (desktop) — que partilham a mesma identidade, workspace, permissões, dados e backend.

- **Campo:** recolher informação, fotografias, documentos e evidências no terreno.
- **Escritório:** organizar, analisar, validar e produzir resultados.

As duas experiências utilizam a mesma identidade, o mesmo espaço de trabalho, os mesmos módulos, dados e regras de autorização. A escolha da experiência inicial no onboarding é uma preferência de entrada: não concede permissões nem activa módulos. Na aplicação instalada FKT Escritório, o arranque conduz directamente ao início de sessão; as páginas institucionais do site não fazem parte dessa aplicação. A disponibilidade de cada experiência depende da distribuição efectivamente publicada e das autorizações do utilizador. Não trate builds de avaliação como versões finais de produção; os canais e versões disponíveis são indicados na página Transferências do site FKT.

### Espaço de trabalho

O espaço de trabalho é o contexto de organização e colaboração. Os membros, papéis, permissões e registos são associados a esse contexto. Pode reunir vários módulos activos em simultâneo; a equipa e o contexto de trabalho são partilhados, mas cada módulo conserva os seus próprios registos, regras e permissões.

Antes de criar ou consultar informação, confirme o espaço de trabalho activo. Se não encontrar um registo, verifique primeiro se está no espaço de trabalho correcto e se o seu papel permite consultar esse tipo de informação.

### Papéis e permissões

Existem três papéis de cliente no espaço de trabalho:

- **Owner (Proprietário):** é o titular do espaço de trabalho. Gere os membros desse espaço e pode convidar, alterar ou remover membros com os papéis Editor e Viewer.
- **Editor:** é um membro com permissões de edição nas áreas que lhe estão autorizadas. Não gere membros, não altera a titularidade nem gere a subscrição ou as configurações exclusivas do Owner.
- **Viewer:** é um membro com acesso de consulta, sem operações de escrita.

Não existe um papel de «Administrador» de workspace. O Owner não é Administrador Global. As permissões são aplicadas no servidor; a interface pode ocultar operações que o utilizador não pode executar. Se faltar uma opção, confirme o papel e as permissões aplicáveis. Não tente contornar as permissões através de ligações directas.

O **Administrador Global FKT** é uma função única de administração da plataforma, separada dos papéis de cliente. Não é titular nem membro dos workspaces dos clientes. Só o Administrador Global pode gerir e publicar FAQ ou gerir pedidos na área Ajuda e Suporte.

### Gerir membros e convites

A gestão da equipa está disponível ao Owner (titular do workspace), em «Definições» > «Organização e equipa».

**Convidar uma pessoa**

1. Introduza o endereço de email da pessoa.
2. Escolha o papel «Editor» ou «Viewer».
3. Seleccione «Convidar».
4. Consulte o estado do convite na lista.

Os convites são válidos durante 7 dias. A pessoa convidada deve iniciar sessão ou criar uma conta FKT com o mesmo endereço de email, confirmar esse endereço e aceitar o convite através da ligação recebida.

Se o estado indicar «Pendente de envio», o convite foi registado, mas a mensagem ainda não foi entregue. A entrega depende da configuração e disponibilidade do serviço de email; não considere o convite enviado só porque foi criado na plataforma.

**Gerir a equipa**

- O Owner pode alterar o papel de um membro entre «Editor» e «Viewer».
- O Owner pode remover o acesso de um membro ao workspace.
- Os convites ainda pendentes podem ser revogados.
- A opção «Reenviar» surge para convites pendentes de envio; a operação depende de o serviço de email estar correctamente configurado.
- Editor e Viewer não gerem membros nem convites.

A alteração de papel ou a remoção de acesso afecta as permissões no workspace. Não transforma o membro em Owner nem em Administrador Global.

### Pesquisa transversal

1. Na barra superior, escolha «Pesquisar». Também pode usar Ctrl+K (Windows/Linux) ou Command+K (Mac).
2. Escreva pelo menos dois caracteres.
3. Se necessário, filtre por módulo, tipo de registo, espaço de trabalho, obra, intervalo de datas ou estado.
4. Seleccione um resultado para abrir o registo.

A pesquisa transversal procura texto nos registos e metadados acessíveis. Não indexa o conteúdo interno de ficheiros PDF ou documentos Office.

### Terminar sessão

Abra «Definições» e escolha «Terminar sessão» no canto superior direito.

### Utilizar vários módulos no mesmo workspace

Um workspace pode reunir mais do que um módulo activo. A organização, a equipa e o contexto de trabalho são partilhados; cada módulo conserva os seus próprios registos, regras e permissões.

- Utilize a navegação para abrir directamente a área do módulo pretendido. Não é necessário seleccionar um módulo exclusivo para o workspace.
- Regresse a «Início» para consultar o dashboard Core e as pendências agregadas das fontes operacionais integradas.
- Uma pendência apresentada no dashboard abre o registo original no módulo correspondente. A agregação não cria uma cópia da tarefa.
- Se uma fonte estiver indisponível ou só tiver carregado parte dos resultados, a interface deve indicar essa limitação; a contagem de itens carregados não equivale ao total de pendências.
- A activação de um módulo e as permissões de cada utilizador continuam a ser verificadas separadamente. A presença de um módulo na navegação não concede permissões adicionais.

### Navegação e criação global

A navegação apresenta as áreas transversais e os módulos activos no workspace, de acordo com as permissões do utilizador.

- **Hoje** abre o painel do FKT Core.
- **Agenda** é uma família de navegação que contém a entrada **Tarefas**. Pode expandir ou recolher a família no menu.
- As restantes áreas transversais incluem Informação, Projectos e Assuntos, Cofre e Tesouraria, conforme os acessos disponíveis.
- No telemóvel, a navegação principal usa **Hoje**, **Campo** e **Mais**. O painel «Mais» reúne as restantes áreas disponíveis.
- Os menus dos módulos apresentam apenas destinos existentes e módulos activos no workspace.

A acção global **Criar** reúne as operações gerais do Core e acrescenta as operações dos módulos activos, organizadas por áreas temáticas. Inclui também operações gerais de gestão da equipa, como convidar um utilizador e atribuir-lhe o perfil disponível. As opções especializadas só aparecem quando o módulo correspondente está activo; a execução continua sujeita às permissões do utilizador. Se uma opção não aparecer, confirme o módulo activo e as permissões atribuídas. Desactivar um módulo não significa apagar os registos que já lhe pertencem.


## FKT Portal — acesso externo

O FKT Portal destina-se a pessoas externas à organização que lhes concede acesso. Os colaboradores e membros internos utilizam o FKT Escritório ou o FKT Campo com o seu perfil interno; não devem receber convites de Portal para o mesmo workspace.

### Aceitar um convite

1. Abra a ligação de convite recebida.
2. Inicie sessão ou crie uma conta FKT com o endereço de email para o qual o convite foi emitido.
3. Confirme o endereço de email, quando solicitado.
4. Na página «Aceitar convite do FKT Portal», confirme a conta apresentada e escolha «Aceitar convite».
5. Depois da aceitação, o Portal apresenta as organizações e os contextos externos que lhe foram autorizados.

A ligação é de utilização única e tem validade limitada. Se estiver autenticado com outro endereço, termine a sessão e entre com a conta correspondente ao convite. Aceitar o convite estabelece a relação externa, mas não concede por si só acesso a viaturas, documentos ou operações de módulos.

### Portal do Motorista — FKT Frotas

O primeiro contexto do Portal é o Portal do Motorista. A gestão da organização tem de convidar a pessoa externa e atribuir-lhe depois uma afectação/viatura concreta. O motorista só vê as viaturas e os contextos que lhe foram concedidos.

No contexto autorizado, o motorista pode:
- consultar os dados operacionais básicos da viatura atribuída;
- comunicar ocorrências (avaria, acidente, manutenção, documentação ou outro) e consultar o estado e a resposta da gestão;
- consultar tarefas publicadas para a sua afectação e confirmar a recepção;
- responder a checklists atribuídos;
- consultar instruções e confirmar a leitura, com nota opcional;
- consultar notificações dos seus contextos e marcá-las como lidas.

O motorista não tem acesso à frota geral, contratos, Tesouraria, dados económicos ou registos de outros motoristas. O carregamento de fotografias/evidências e a publicação de documentos do Cofre ainda não estão disponíveis no Portal.

### Gestão de acessos externos

O titular do workspace gere as relações externas em «Definições» > «FKT Portal»: pode criar convites, consultar convites e relações activas, revogar convites pendentes e revogar relações externas com motivo. A ligação do convite deve ser partilhada directamente com a pessoa convidada; não a publique nem a encaminhe para terceiros.

A gestão Fleet atribui o acesso do motorista a uma afectação concreta na área «Portal» do módulo Frotas. A relação externa e a concessão Fleet são controlos separados: aceitar um convite não atribui automaticamente uma viatura.

A revogação bloqueia as operações futuras e invalida as concessões associadas à organização. O histórico é preservado. Se a mesma identidade tiver acesso a outra organização, a revogação numa organização não elimina os acessos válidos na outra.

**Limite de disponibilidade:** a documentação descreve o código actualmente integrado. As migrations do Portal ainda não foram aplicadas à Supabase oficial e a validação runtime com contas reais continua pendente. Não utilizar o Portal com dados reais até essa validação e disponibilização serem confirmadas.

## FKT Core

O painel Hoje do Core reúne o acompanhamento de prazos, o resumo financeiro e os resumos de projectos e assuntos. Em ecrãs largos, a contagem decrescente e o resumo financeiro partilham a mesma linha; em ecrãs estreitos, os blocos ficam empilhados. Os estados de carregamento, ausência de dados e erro são apresentados separadamente; quando existe erro, utilize a opção de nova tentativa apresentada no próprio bloco.

### Associar tarefas a projectos

A associação entre tarefas e projectos é opcional e permite relacionar uma tarefa com vários projectos, ou um projecto com várias tarefas. Não é necessário associar todas as tarefas a um projecto.

1. No painel Hoje, localize a tarefa no bloco de tarefas.
2. Ao criar uma tarefa, seleccione um ou vários projectos no campo «Projectos associados (opcional)», quando existirem projectos disponíveis.
3. Para alterar uma tarefa existente, escolha «Associar projectos», marque ou desmarque os projectos pretendidos e seleccione «Guardar associações».
4. Para retirar todas as associações, desmarque os projectos e guarde.

O resumo de projectos apresenta, por projecto, as tarefas por concluir, atrasadas e concluídas. A associação directa tarefa-projecto não substitui nem altera a associação da tarefa a um assunto.


### Tesouraria

A Tesouraria é uma área funcional do FKT Core. Não é um módulo vertical, não exige pedido de activação nem subscrição própria. O Owner do workspace tem acesso automático. Um membro só pode consultar ou operar Tesouraria quando, além de ter membership válida no workspace, receber do Owner a concessão explícita da capacidade correspondente. A aprovação global da conta continua a aplicar-se: uma conta rejeitada não ganha acesso Tesouraria através de uma concessão. O Administrador Global não recebe acesso financeiro apenas por ter esse papel.

### Gerir acessos à Tesouraria da equipa
1. Entre em «Tesouraria» como Owner do workspace.
2. Na secção «Acessos à Tesouraria da equipa», localize o membro.
3. Active apenas as capacidades necessárias: «Consultar Tesouraria», «Gerir contas», «Gerir compromissos» e/ou «Registar movimentos e transferências», «Consultar anexos financeiros» e «Anexar documentos financeiros».
4. Para retirar uma capacidade, desactive a respectiva opção. A alteração é aplicada pela base de dados e fica registada no histórico de concessões/revogações.

A gestão de acessos é exclusiva do Owner. Não é possível conceder permissões a pessoas que não sejam membros do workspace. As capacidades «Importar extratos bancários» e «Reconciliar movimentos bancários» podem ser concedidas separadamente pelo Owner; ambas exigem também «Consultar Tesouraria».

Cada workspace FKT representa uma única entidade legal. Pode registar várias contas bancárias, contas de caixa ou outras contas. Se a organização tiver várias entidades legais, deve usar workspaces separados.

### Importar um extrato bancário CSV
1. Na área «Importar extrato bancário», seleccione a conta bancária de destino e o ficheiro CSV.
2. Confirme o separador detectado, o separador decimal e o formato da data.
3. Associe as colunas de data, descrição e valor. Pode usar uma coluna de valor com sinal (positivo para receita e negativo para despesa) ou colunas separadas de débito e crédito.
4. Seleccione «Validar e pré-visualizar». As linhas inválidas são identificadas e não são importadas.
5. Reveja as linhas válidas e os erros apresentados na pré-visualização. Seleccione «Preparar importação» para guardar o lote; nesta fase ainda não são criados movimentos.
6. Na lista de importações recentes, seleccione «Confirmar» para criar os movimentos ou «Cancelar» para descartar o lote. Pode retomar ou cancelar lotes pendentes mesmo depois de sair e voltar a entrar.

São aceites ficheiros CSV UTF-8 ou Windows-1252. O limite da V1 é de 10 MB e 1000 linhas por lote. O FKT não guarda o ficheiro original. As importações repetidas com referência bancária são verificadas por uma impressão digital e não voltam a criar movimentos já importados. Sem referência bancária, o FKT não descarta automaticamente linhas idênticas, para evitar eliminar movimentos legítimos. O FKT não se liga ao homebanking nem pede credenciais bancárias.

### Reconciliar um movimento com um compromisso
1. Na área «Reconciliação assistida», seleccione um movimento por reconciliar.
2. O FKT apresenta uma sugestão com base no activo, sentido do movimento, valor, data e descrição.
3. Confirme que o compromisso é o correcto. Pode seleccionar outro compromisso e ajustar o montante.
4. Seleccione «Confirmar correspondência» para gravar a alocação.

A sugestão nunca é aplicada automaticamente. A V1 permite associar um movimento a um único compromisso, incluindo liquidação parcial; não divide um único movimento por vários compromissos.

### Anexar documentos financeiros
1. Na área «Documentos e anexos», escolha o compromisso ou movimento a que o ficheiro pertence.
2. Seleccione «Anexar ficheiro» e escolha um PDF, JPEG, PNG ou WEBP.
3. O ficheiro tem de ter até 10 MB. O FKT valida a autorização e associa o anexo ao registo financeiro seleccionado.
4. Para consultar um anexo, utilize «Abrir». A ligação de acesso é temporária e não é um endereço público.

Os anexos só ficam disponíveis a Owners e a membros com «Consultar anexos financeiros» ou «Anexar documentos financeiros». Ter «Consultar Tesouraria» não concede, por si só, acesso aos ficheiros. Na V1, os anexos não podem ser eliminados depois de registados. Esta funcionalidade só fica disponível depois da migration correspondente ser aplicada e da versão ser disponibilizada.

### Criar uma conta bancária ou de caixa
1. Abra «Tesouraria» na navegação principal do FKT Core.
2. Na área de criação de conta, indique o nome.
3. Escolha o tipo: Banco, Caixa ou Outra.
4. Seleccione o activo/moeda e indique o saldo inicial.
5. Guarde a conta.

O saldo apresentado é calculado a partir do saldo inicial e dos movimentos registados na conta. Não equivale necessariamente ao saldo actual comunicado pelo banco.

### Registar uma receita ou despesa
1. Na área de movimentos, seleccione a conta.
2. Escolha o tipo de movimento: receita ou despesa.
3. Indique a descrição, o valor e a data.
4. Confirme o registo.

Os movimentos são guardados no workspace. Registe apenas movimentos efectivamente conhecidos; não use um compromisso futuro como se já fosse um movimento realizado.

### Registar um valor a pagar ou a receber
1. Na área de compromissos, escolha «A pagar» ou «A receber».
2. Indique a descrição e o valor.
3. Seleccione o activo/moeda.
4. Se conhecido, indique o vencimento.
5. Guarde o compromisso.

Os compromissos abertos são apresentados separadamente dos movimentos efectivamente registados. A sua criação não marca um pagamento ou recebimento como realizado.

### Registar uma transferência entre contas próprias
1. Seleccione a conta de origem e a conta de destino.
2. Indique os montantes de saída e entrada e a data.
3. Se houver conversão entre activos, indique a taxa de câmbio; registe também os custos aplicáveis.
4. Confirme a transferência.

Uma transferência entre contas próprias não é receita nem despesa. Quando existe conversão, a taxa e os custos têm de ser explícitos.

### Moedas e criptoactivos
O catálogo inicial inclui moedas fiduciárias e BTC. Os valores são mantidos no activo original; BTC suporta até oito casas decimais. A existência de BTC no catálogo não significa que o FKT guarde criptoactivos, chaves privadas ou carteiras, nem que esteja ligado a exchanges.

### Limitações da versão inicial
- A importação de extractos bancários e a reconciliação assistida ainda não estão disponíveis na interface inicial.
- Não existe ligação bancária automática nem iniciação de pagamentos.
- A Tesouraria não emite facturas ou documentos fiscais certificados e não substitui contabilidade, declarações fiscais ou aconselhamento profissional.
- Os dados antigos da Tesouraria experimental guardados no browser não são migrados automaticamente para a Tesouraria.
- Os valores e saldos são informação operacional baseada nos dados registados; confirme-os com os documentos e fontes externas relevantes.

### FKT Cofre

O FKT Cofre é o serviço documental transversal incluído no FKT Core. Não é um módulo activável nem uma aplicação independente.

A consulta e a descarga de documentos estão disponíveis para o Owner do workspace e para o Administrador Global. A interface volta a validar a autorização e a integridade antes de entregar cada ficheiro; versões pendentes, em análise, infectadas ou com erro não são disponibilizadas. O carregamento de novos documentos directamente no Cofre e a integração com módulos ainda não estão disponíveis. A existência de um anexo noutra área não significa que esteja integrado no Cofre.

A antiga área «Arquivo» em `/gestao/arquivo` é uma funcionalidade legada e não substitui o FKT Cofre.

## FKT Conformidade

**Estado e âmbito:** apoio à organização da informação de privacidade, começando pelo perfil da organização e pelo registo de actividades de tratamento, no enquadramento do RGPD (Regulamento (UE) 2016/679) e da Lei n.º 58/2019.

O FKT Conformidade integra o catálogo público, mas não está disponível para pedido de activação na V1. Esta secção descreve apenas o âmbito do módulo; não constitui um guia de utilização nem confirma que os fluxos estejam activados, publicados ou validados.

O registo de actividades, por si só, não demonstra conformidade com o RGPD. O FKT não certifica conformidade, não substitui avaliação jurídica ou profissional e não determina automaticamente a aplicabilidade de obrigações. NIS2, DORA e AI Act não devem ser considerados abrangidos por este âmbito inicial.

## FKT Frotas

A base operacional do FKT Frotas está implementada para utilização controlada. O Administrador Global pode activar o módulo num workspace seleccionado. Não existe activação pública autónoma nem contratação/checkout disponível. A activação controlada não confirma a validação de integrações externas.

O âmbito previsto contempla registo de veículos e outros activos, pessoas, afectações temporais, contratos e versões, eventos operacionais, importação/exportação CSV e planeamento de manutenção com alertas por data e odómetro. Estas capacidades ainda não estão disponíveis para utilização. Os formatos de importação serão comunicados quando estiverem validados.

O FKT Frotas não inclui rastreamento GPS, despacho, sincronização automática com Uber/Bolt, pagamentos automáticos, contabilidade certificada nem cálculo garantido de lucro. Os custos registados e os apuramentos exigem controlo e revisão humana.

## FKT Inspecção

**Estado e âmbito:** gestão de segurança alimentar em restauração, incluindo planos HACCP, processos e etapas, perigos, medidas de controlo, parâmetros, monitorização, higienização, recepção, rastreabilidade, desvios e acções correctivas.

O FKT Inspecção integra o catálogo público, mas o acesso geral ainda não está aberto. O âmbito descrito acima é informação sobre o módulo, não uma lista de funcionalidades operacionais disponíveis. O estabelecimento e os profissionais responsáveis continuam a determinar os limites, frequências e medidas aplicáveis. O FKT Inspecção não certifica nem garante conformidade legal.

## FKT Jurídico

O FKT Jurídico organiza dossiers jurídicos e relaciona intervenientes, clientes, factos, documentos, fontes, questões, diligências e conclusões. O âmbito previsto inclui:

- **Dossier:** identificação do processo, assunto, intervenientes, estado e histórico.
- **Factos:** registo com origem e data e associação a documentos/evidências.
- **Clientes:** cadastro reutilizável limitado ao workspace e associação opcional às partes processuais.
- **Verificação de conflitos:** pesquisa de potenciais correspondências no próprio workspace, com registo de auditoria. Os resultados exigem apreciação humana; não existe decisão automática nem pesquisa externa ou entre workspaces.
- **Análise FIRAC:** estruturação por Factos, Issue (questão), Rule (regra), Application (aplicação) e Conclusion (conclusão).
- **Documentos:** associação ao dossier com armazenamento privado e acesso sujeito às permissões aplicáveis.
- **Prazos e diligências:** datas introduzidas pelo utilizador, alertas de proximidade/atraso e cronologia. Os alertas não calculam nem validam prazos legais.
- **Relatório:** relatório de trabalho com análise FIRAC e cronologia, preparado para impressão/guardar em PDF.

A cronologia organiza factos e diligências; não substitui os registos de origem. O relatório de trabalho não equivale a documento certificado ou assinado electronicamente.

**Disponibilidade:** o FKT Jurídico está em avaliação exclusivamente por convite. Não existe pedido público de activação nem acesso operacional. Qualquer utilização futura dependerá de validação funcional e de segurança e de autorização específica. Esta secção descreve o âmbito previsto; não constitui um manual de funcionalidades disponíveis.

FIRAC apoia a estruturação do raciocínio; não constitui aconselhamento jurídico automático, não valida fontes nem conclusões e não substitui a responsabilidade do profissional habilitado.

## FKT Obras

O FKT Obras liga o trabalho no terreno ao acompanhamento no escritório. Os passos seguintes correspondem aos percursos documentados para a interface. A disponibilidade de cada operação depende das permissões do utilizador.

### 5.1 Abrir uma obra

1. Abra «FKT Obras» e entre em «Obras».
2. Seleccione a obra que pretende consultar.
3. No detalhe da obra, utilize as áreas disponíveis: «Indicadores», «Diário», «Ocorrências», «Ações», «Planeamento», «Documentos» e «Recepção».

O separador «Diário» reúne registos do tipo Diário de obra, Visita, Reunião e Fiscalização. Não existe um separador autónomo «Visitas» neste percurso.

### 5.2 Registar no Diário

1. Abra a obra.
2. No cabeçalho do detalhe, escolha «Registar no diário».
3. Confirme o tipo de registo. O valor inicial é «Diário de obra»; pode escolher «Visita», «Reunião» ou «Fiscalização».
4. Confirme ou altere a data.
5. Preencha «O que aconteceu hoje?».
6. Se necessário, acrescente hora e informação complementar: técnico/responsável, condições meteorológicas, equipas e intervenientes, equipamentos, materiais, condicionantes, atrasos e notas.
7. Escolha «Guardar registo».

A data e a descrição do que aconteceu são obrigatórias. O tipo tem um valor inicial seleccionado. A hora e a informação complementar são opcionais.

### 5.3 Criar uma ocorrência

1. Abra a obra e escolha «Nova ocorrência» no cabeçalho.
2. Preencha «O que encontrou?» — o título é obrigatório.
3. Se necessário, descreva as observações. A descrição é opcional.
4. Confirme a gravidade (o valor inicial é «Média»).
5. Se necessário, indique a localização.
6. Em «Classificação técnica», pode indicar o tipo de ocorrência e a especialidade.
7. Se pretender juntar evidência, escolha «Tirar fotografia» ou «Escolher foto». A legenda é opcional.
8. Escolha «Guardar ocorrência».

A fotografia é opcional. O ficheiro tem de ser uma imagem e não pode exceder 20 MB; a aplicação prepara/comprime a fotografia antes do envio. A ocorrência e o envio da fotografia são operações distintas: se a ocorrência ficar guardada mas a fotografia falhar, a aplicação informa-o e permite tentar novamente o envio.

Registe primeiro os factos observados. Não apresente uma hipótese como se fosse uma causa confirmada.

### 5.4 Criar e acompanhar uma acção

1. Abra a obra e escolha «Nova ação» no cabeçalho.
2. Descreva a acção pretendida.
3. Se aplicável, indique responsável, prazo e prioridade.
4. Quando fizer sentido, associe a acção à visita de origem ou à ocorrência.
5. Escolha «Guardar acção».

A descrição é obrigatória. Responsável, prazo, prioridade e associações são opcionais. A criação depende da permissão de escrita.

A Fila de acções permite consultar acções do espaço de trabalho e filtrar por estado, responsável, obra e prazo. A verificação de eficácia só está disponível depois de a acção estar concluída e quando se encontra associada a uma ocorrência.

### 5.5 Formulários dinâmicos

Os formulários são iniciados no detalhe de uma visita ou de uma ocorrência associada a uma visita. Uma ocorrência sem visita não apresenta o bloco de formulários.

1. Abra a visita ou a ocorrência associada.
2. Escolha um modelo com estado activo.
3. Preencha os campos apresentados.
4. Use «Guardar respostas» para persistir o rascunho.
5. Escolha «Validar e concluir» para executar a validação no servidor.

A conclusão verifica campos obrigatórios e tipos de dados. Depois de concluído, o formulário fica bloqueado. Anexos e fotografias têm de pertencer à visita ou ocorrência correspondente.

Os tipos de campo documentados são Texto, Número, Data, Escolha, Confirmação, Anexo e Fotografia. Um campo do tipo Escolha exige opções configuradas no modelo.

### 5.6 Criar um modelo de formulário

1. Abra a área «Modelos de formulários».
2. Indique o nome do modelo.
3. Crie pelo menos uma secção.
4. Adicione campos e atribua um rótulo a cada campo.
5. Seleccione o tipo de cada campo: Texto, Número, Data, Escolha, Confirmação, Anexo ou Fotografia.
6. Se utilizar «Escolha», configure as opções disponíveis.
7. Guarde como rascunho ou publique uma versão.

Só os modelos activos ficam disponíveis para iniciar respostas. A publicação de um modelo não conclui nem valida automaticamente os formulários já iniciados.

### 5.7 Relatórios

O FKT Obras distingue dois percursos:

- **Relatório individual de visita:** abra a visita e escolha a opção de relatório. Pode emitir uma versão registada e utilizar a opção de impressão para guardar em PDF.
- **Relatório do Diário:** no Diário, filtre o período e escolha «Relatório do período». A página utiliza a função de impressão do dispositivo para guardar em PDF.

O relatório cronológico do Diário não substitui o relatório individual da visita.

### 5.8 Documentos e anexos

Para arquivar um documento na obra:

1. Abra a obra e entre em «Documentos».
2. Escolha «Arquivar documento».
3. Preencha o título e seleccione o ficheiro.
4. Se necessário, indique categoria, origem, número/código, data e notas.
5. Se aplicável, associe o documento a uma visita ou ocorrência.
6. Escolha «Guardar documento».

Os formatos documentados incluem PDF, ficheiros Office, TXT, JPG e PNG, até 25 MB. Os anexos de acções aceitam PDF, DOCX, XLSX, PPTX, TXT, JPG, JPEG e PNG, até 25 MB por ficheiro. Confirme sempre o nome e o conteúdo antes de guardar.

### 5.9 Utilização sem ligação à Internet

O modo offline não corresponde a uma cópia integral da aplicação. A fila offline documentada abrange operações de Diário/visitas, ocorrências e novas fotografias pendentes de envio.

A consulta offline pode apresentar dados previamente consultados e guardados neste dispositivo — obra, visitas, ocorrências e acções — durante, no máximo, 24 horas desde a última gravação local. Esta consulta é apenas de leitura para as acções: não é possível criar ou editar acções sem ligação. A fila offline permite criar e editar registos de visitas e ocorrências e guardar novas fotografias pendentes de envio. Documentos, planeamento e formulários não devem ser considerados disponíveis offline. Fotografias já submetidas exigem ligação à Internet e não ficam disponíveis em cache offline.

Quando a ligação regressar:
1. Abra o painel de estado de sincronização apresentado abaixo da barra superior.
2. Se existirem operações pendentes, escolha «Sincronizar agora».
3. Aguarde pelo resultado da sincronização.
4. Se surgir um conflito, abra-o e compare a versão local com a versão do servidor.

Ao escolher a versão do servidor, as alterações locais em conflito são descartadas. Ao escolher a versão local, é necessária ligação para sincronizar. Não feche a aplicação antes de confirmar o estado final da fila.

### 5.10 Medições e execução reportada

Uma quantidade reportada pelo Empreiteiro não equivale a uma medição aprovada pelo Fiscal. Um registo de execução também não equivale, por si só, a certificação, factura ou pagamento.

As operações de edição de rascunhos de medições e execução reportada só devem ser utilizadas quando estiverem disponíveis na versão publicada e validadas no ambiente de produção. A existência de código ou de uma migração no repositório não comprova que a funcionalidade esteja operacional.

## FKT Veterinária

**Estado e âmbito:** fichas de animais, identificação, histórico e registos relacionados com a actividade. A informação registada não substitui actos clínicos nem a responsabilidade médico-veterinária.

## FKT Vistoria

**Estado e âmbito:** organização de processos de vistoria imobiliária, imóveis, zonas, observações, evidências, medições, análise, conclusões, recomendações e relatórios.

Distinga observação directa, evidência, hipótese, análise, conclusão e recomendação. O sistema não substitui a competência nem a responsabilidade do técnico. Não anunciar certificação, avaliação formal de mercado ou diagnóstico automático.

## Ajuda e suporte

1. Depois de iniciar sessão, abra «Ajuda e Suporte» na navegação da aplicação.
2. Pesquise por palavra, expressão ou módulo.
3. Se não encontrar resposta, escolha «Novo pedido».
4. Seleccione o módulo e o tipo de pedido; indique o assunto, o que estava a tentar fazer e os passos que executou.
5. Inclua a mensagem de erro e, se necessário, anexos permitidos até 10 MB por ficheiro. Evite dados pessoais desnecessários.

**Pedidos relacionados com o FKT Jurídico:** indique a área em causa (dossier, clientes/conflitos, factos, FIRAC, documentos, prazos, cronologia ou relatório), o estado do processo e o resultado esperado. Para erros técnicos, descreva os passos que antecederam o erro e inclua a mensagem apresentada. Não inclua nomes reais de clientes, NIF, números de processo, peças processuais ou outros dados confidenciais em pedidos de suporte, salvo se existir autorização e necessidade estrita; prefira exemplos fictícios ou dados anonimizados.

Nunca envie palavras-passe, códigos de autenticação, chaves secretas ou documentos de terceiros sem autorização.


## Segurança e boas práticas

- Confirme o espaço de trabalho antes de criar ou consultar registos.
- Registe factos observados e distinga-os de hipóteses ou conclusões.
- Associe documentos e fotografias ao registo correcto.
- Não partilhe credenciais.
- Não tente aceder a áreas sem permissão.
- Confirme o estado de sincronização antes de fechar a aplicação após trabalho offline.
- Não considere um registo, checklist ou relatório como certificação legal ou técnica.
- A informação introduzida deve ser exacta, adequada ao fim e limitada ao necessário.
