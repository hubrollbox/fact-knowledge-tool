# FKT Portal — arquitectura transversal

**Estado:** decisão de arquitectura aprovada; implementação integrada na `main`, com validação runtime e disponibilização Supabase ainda pendentes.  
**Issue:** #1134  
**Primeiro contexto:** FKT Frotas — Portal do Motorista.

## 1. Decisão

O FKT Portal é uma capacidade transversal do FKT, com **um portal por organização e uma identidade externa comum por pessoa**. Não existem contas, autenticações ou portais independentes por módulo.

A mesma identidade externa pode relacionar-se com várias organizações e utilizar vários contextos de módulos. A navegação apresenta apenas os contextos para os quais existem concessões activas; cada módulo conserva o seu próprio modelo de recursos, operações e autorização.

O portal é uma experiência separada da aplicação interna, mas utiliza a mesma plataforma, autenticação Supabase e backend. Não é um workspace, não altera o workspace activo e não concede membership interna.

## 2. Conceitos e fronteiras

- **Identidade externa:** utilizador autenticado em `auth.users`; a autenticação é comum à plataforma.
- **Relação de portal:** relação explícita entre identidade externa e organização/workspace. Não é uma linha em `workspace_members`.
- **Convite:** autorização pendente para estabelecer essa relação; token aleatório, de uso único, persistido apenas como hash, email verificado coincidente e validade limitada.
- **Contexto:** experiência funcional fornecida por um módulo (por exemplo, Motorista em Frota).
- **Concessão:** autorização explícita para um recurso e operações específicas. É sempre propriedade do módulo que conhece e valida o recurso.
- **Revogação:** invalida consultas e mutações seguintes no servidor; a interface não é fonte de autorização.

Não usar um identificador de recurso polimórfico como prova de integridade referencial. Cada módulo deve manter as suas relações tipadas e FKs para os seus próprios recursos.

## 3. Reutilização e não reutilização

Reutilizar:
- Supabase Auth e identidade autenticada;
- componentes visuais, infraestrutura de navegação e notificações quando compatíveis;
- Core Entities para identidade da pessoa, sem duplicar nome/contactos;
- mecanismos de auditoria existentes quando o contrato e as permissões forem adequados.

Não reutilizar como autorização genérica:
- `workspace_members` ou `workspace_invites`: são pertença e convites de utilizadores internos;
- grants Inspect (#172): são limitados a auditorias Inspect e conteúdo publicado;
- acesso externo Works (#119): é específico de obra/tarefa e permanece autónomo;
- capacidades Fleet de membros internos: pressupõem membership e não autorizam utilizadores externos.

## 4. Separação de experiência

A rota do portal tem de:
- validar apenas sessão/autenticação antes de descobrir contextos externos;
- não chamar `useModuloActivo`, `useWorkspaceRole` nem resolver workspace activo;
- não passar pelo `ProtectedRoute` interno que exige workspace;
- carregar os contextos por consultas/RPC autorizadas no servidor;
- manter links directos sujeitos à mesma autorização que a navegação;
- suportar contas com e sem workspace próprio sem mudar o workspace activo.

A interface deve ser responsiva e adequada a telemóvel. A experiência interna de gestão de convites/concessões pertence ao workspace e exige permissões internas.

## 5. Modelo de autorização

Princípios obrigatórios:
1. deny by default e menor privilégio;
2. organização de origem identificada no servidor;
3. concessão ligada a recurso tipado do módulo;
4. operações permitidas enumeradas e validadas no servidor;
5. dados pessoais e documentos minimizados;
6. nenhum acesso por associação de nome/email;
7. isolamento entre organizações, utilizadores e recursos;
8. revogação revalidada em cada pedido;
9. histórico append-only de convites, aceitação, concessão, alteração e revogação;
10. notificações sem conteúdo que o destinatário não esteja autorizado a consultar.

O portal não deve expor directamente tabelas internas se estas contiverem colunas/notas que não possam ser publicadas. Preferir RPCs/projecções com campos permitidos. RLS protege linhas, não oculta colunas.

## 6. Primeiro contexto — Portal do Motorista (FKT Frota)

A relação entre a identidade externa e o condutor é estabelecida explicitamente por um responsável autorizado, através da entidade pessoal Core e de uma afectação Fleet concreta. Não inferir identidade por nome, email, matrícula ou autoria de registos.

Capacidades previstas, concedidas individualmente:
- consultar viatura(s) actualmente atribuída(s) e campos operacionais publicados;
- consultar instruções/tarefas destinadas ao motorista;
- confirmar recepção de instruções;
- comunicar avaria ou ocorrência;
- responder a pedidos/checklists;
- submeter fotografias/evidências apenas nos fluxos autorizados;
- consultar documentos expressamente publicados para si.

Exclusões por defeito:
- frota geral e dados de outros motoristas;
- contratos, dados financeiros, Tesouraria, rentabilidade e importações;
- dados pessoais/documentos de outros condutores;
- operações de gestão, aprovação ou edição de registos internos.

Afectações terminadas, suspensas ou revogadas deixam de disponibilizar contexto operacional. O histórico interno permanece preservado.

## 7. Evolução por etapas

### Etapa A — fundação transversal
- modelo de relação externa por organização sem membership interna;
- convite de uso único e aceitação autenticada;
- histórico e revogação;
- guarda de sessão e layout independentes do workspace;
- gestão interna de utilizadores e convites.

### Etapa B — ligação Fleet
- relação explícita identidade externa ↔ entidade pessoal ↔ afectação;
- grants tipados por afectação e permissões enumeradas;
- funções/RPCs e RLS para leitura e operações autorizadas;
- testes negativos de isolamento e revogação.

### Etapa C — experiência do motorista
- início/resumo do motorista;
- viatura e afectação activa;
- instruções e tarefas;
- comunicação de ocorrências;
- checklists e evidências;
- documentos publicados.

### Etapa D — adaptação a outros módulos
Cada módulo define os seus recursos publicáveis, permissões e operações. A existência do FKT Portal não concede automaticamente acesso externo a qualquer módulo.

## 8. Critérios mínimos antes de disponibilizar

- conta externa sem workspace próprio e com workspace próprio;
- mesma conta com relações em várias organizações;
- email verificado e token único/expirável;
- convite não aceite, expirado, consumido e revogado;
- revogação enquanto a sessão permanece aberta;
- tentativa de trocar IDs de workspace, afectação, activo e documento;
- acesso directo a rota/API/Storage sem grant;
- isolamento entre dois motoristas e duas organizações;
- ausência de membership interna criada pelo convite;
- registos de auditoria sem tokens, URLs assinadas ou conteúdo sensível desnecessário.

## 9. Limites de implementação

- Não aplicar migrations à Supabase oficial sem autorização expressa.
- Não activar o módulo Frota em workspaces de produção nem criar dados reais de teste.
- Não tornar o envio de email pago um requisito da fundação; permitir entrega manual segura da ligação de convite. Qualquer integração de email é opcional e sujeita à configuração/custo.
- Não prometer revogação instantânea de URLs assinadas já emitidas; preferir download autenticado com revalidação quando a revogação imediata for requisito.
- Não marcar como concluído o que só está documentado ou coberto por testes estruturais.


## 10. Estado de implementação — 30/12/2026

**Integrado na `main`:**
- Migration `20261230170000_fkt_portal_identity_and_memberships.sql`: relações externas, convites, eventos append-only e RPCs de criação, aceitação, consulta e revogação.
- As tabelas ficam no schema privado, sem privilégios directos de leitura/escrita para os papéis da aplicação.
- O convite devolve uma ligação de uso único; o token em claro só é apresentado na criação e apenas o hash é persistido.
- A aceitação confirma a sessão e consulta `auth.users.email_confirmed_at`; cria uma relação privada e não insere em `workspace_members`.
- Rotas `/portal` e `/portal/convite/aceitar` usam uma guarda de autenticação sem resolver workspace activo.
- Definições do workspace incluem a criação inicial de convites com partilha manual da ligação.

**Validação:** o workflow Supabase Database Tests do commit `91c20d7936dbb890b553c736ad80dac78ce18699` terminou com sucesso (run `52800614009`). O CI de frontend para o commit de integração das rotas ainda estava em fila na última consulta.

**Estado actualizado:** grants/contextos Fleet, ligação identidade↔entidade pessoal↔afectação, experiência do motorista, gestão de utilizadores/convites, ocorrências, tarefas Core, checklists, instruções, notificações e histórico administrativo estão implementados em código. CI (build, typecheck, lint e testes) e pgTAP das suites Portal passaram; teste runtime com contas reais, documentos/fotografias e contextos de outros módulos permanecem pendentes. Documentos e evidências dependem dos controlos antimalware do Core.

A migration permanece apenas no repositório. Não foi aplicada à Supabase oficial.


## 11. Primeiro contexto Fleet — implementação inicial

Foi acrescentada uma primeira capacidade específica do módulo Frota:
- ligação explícita entre identidade externa, entidade Core do tipo pessoa e afectação Fleet;
- concessão apenas para afectação activa do tipo `operator` a activo do tipo `vehicle`;
- integridade referencial composta impede ligar a identidade a uma afectação de outra pessoa ou organização;
- consulta externa devolve apenas a viatura atribuída e campos operacionais básicos;
- revogação por Owner e histórico append-only;
- gestão interna em `/fleet/portal`, ligada ao dashboard Fleet.

**Registo histórico:** a primeira fatia do Portal expôs apenas a leitura da viatura atribuída. As secções posteriores deste documento registam a implementação de tarefas Core publicadas, confirmações, comunicação de ocorrências e checklists. Documentos e evidências continuam bloqueados até existir o fluxo transversal seguro do Cofre.


**Código Fleet integrado em `main` (CI e pgTAP aprovados):**
- Migration `20261230180000_fkt_portal_fleet_driver_context.sql`: ligação identidade↔entidade pessoa↔afectação, grants específicos, projecção de viaturas, listagem de gestão e revogação.
- Interface interna `/fleet/portal`, ligada ao dashboard Fleet, para conceder e revogar acesso a uma afectação.
- O início do FKT Portal apresenta as viaturas atribuídas, agrupadas por organização.
- Testes pgTAP em `supabase/tests/fkt_portal_fleet_driver_context.test.sql` cobrem isolamento por afectação, rejeição de associação a outra pessoa, ausência de membership interna e revogação.
- CI run `52818767792` e Database Tests run `52818767733` passaram para esta fatia; o pgTAP Fleet contém 53 asserções e o teste de identidade/convites 29.


## 12. Comunicação de ocorrências — primeira operação do motorista

Foi implementado um fluxo de comunicação de ocorrências:
- o motorista envia uma ocorrência a partir da viatura que lhe foi expressamente atribuída;
- categorias: avaria, acidente, manutenção, documentação e outro;
- descrição obrigatória entre 10 e 5.000 caracteres;
- a autorização é revalidada no servidor, incluindo membership, ligação identidade-pessoa, concessão activa e afectação/viatura ainda activas;
- a gestão Fleet consulta as ocorrências da sua organização, com motorista, viatura, categoria, descrição e datas;
- a tabela é privada e não tem leitura directa pelos papéis da aplicação.

Migration: `20261230190000_fkt_fleet_portal_incidents.sql`.
Frontend: formulário no início do FKT Portal e lista de ocorrências em `/fleet/portal`.
Testes pgTAP: envio autorizado, tentativa sobre viatura de terceiro, ausência de leitura directa e bloqueio após revogação.

**Limites actuais:** resposta da gestão e estados já estão implementados; a caixa in-app está descrita na secção 17. Continuam pendentes anexos/fotografias e notificações externas push/email. Os checklists estão descritos na secção 15.


## 13. Gestão de convites e ciclo de ocorrências — 30/12/2026

**Gestão de convites**
- A área Definições → FKT Portal apresenta a lista de convites da organização, o endereço, estado e validade.
- Convites pendentes podem ser revogados pelo titular do workspace, com motivo obrigatório; a revogação fica registada no histórico append-only.
- A listagem não devolve tokens nem permite recuperar a ligação original. Convites aceites não são revogados como convites; a relação externa é revogada separadamente.
- Migration: `20261230200000_fkt_portal_invitation_management.sql`.

**Resposta a ocorrências**
- A gestão pode alterar o estado da ocorrência (recebida, em análise, resolvida ou fechada) e responder ao motorista.
- A resposta e o estado ficam registados; o motorista consulta o histórico e as respostas na sua área do Portal.
- As alterações são feitas por RPC com verificação de Owner/capacidade Fleet; os eventos de estado/resposta ficam numa tabela privada append-only.
- Migration: `20261230210000_fkt_portal_incident_responses.sql`.
- Testes pgTAP acrescentados para consulta pela gestão, resposta, actualização de estado e visibilidade pelo motorista.

**Validação restante:** teste runtime com duas contas e duas organizações. CI, build, typecheck, lint e pgTAP passaram nos runs `52818767792` e `52818767733`. Nenhuma migration foi aplicada à Supabase oficial.


**Gestão de relações externas**
- A área Definições → FKT Portal lista também as identidades externas com relação activa e permite revogá-las com motivo.
- A revogação da relação bloqueia o acesso transversal e revoga explicitamente as concessões Fleet activas, com eventos de auditoria por concessão. Uma nova relação não recupera automaticamente concessões antigas; o Owner tem de as conceder novamente.
- Migration: `20261230220000_fkt_portal_membership_revocation_cascades_fleet.sql`.
- Teste Fleet actualizado para 53 asserções; pgTAP passou no run `52818767733`, incluindo revogação em cascata.


## 14. Tarefas Core publicadas no Portal — 30/12/2026

- A gestão reutiliza tarefas já existentes em `core_tasks`, limitadas a `related_module='fleet'`; não foi criado um segundo motor de tarefas Fleet.
- O Owner publica explicitamente uma tarefa para uma concessão de motorista/afectação concreta. A interface mostra a descrição que será partilhada antes da publicação.
- O motorista consulta apenas as tarefas publicadas para as suas afectações activas e pode confirmar a recepção, acrescentando uma nota opcional.
- A gestão acompanha as confirmações e pode retirar uma tarefa publicada.
- Concessões, confirmações e revogações ficam em tabelas privadas; o histórico de tarefas é append-only.
- A revogação da relação externa invalida também as tarefas publicadas.
- Migration: `20261230230000_fkt_portal_fleet_task_publication.sql`.
- Testes pgTAP actualizados para publicação, consulta, confirmação e revogação em cascata.

**Ainda não implementados:** anexos/fotografias e documentos Cofre. A caixa de notificações in-app foi acrescentada na secção 17; notificações externas push/email continuam fora desta implementação. Os uploads continuam bloqueados pela política transversal antimalware pendente (#568–#573); não criar um caminho de Storage paralelo.


## 15. Checklists operacionais do motorista — 30/12/2026

- A gestão pode criar um checklist específico para uma concessão/afectação, com título, instruções e 1–50 itens configuráveis.
- O motorista responde a cada item com «Conforme», «Com anomalia» ou «Não aplicável» e pode acrescentar observações.
- A gestão consulta as respostas e a data de submissão. Checklists submetidos ficam preservados; checklists pendentes são revogados automaticamente quando o acesso do motorista à afectação é revogado.
- Os registos e eventos ficam em tabelas privadas; o histórico é append-only.
- Migration: `20261230240000_fkt_portal_fleet_checklists.sql`.
- Testes pgTAP incluem atribuição, consulta, submissão e revogação em cascata.

**Limites:** ainda não existe anexação de fotografias/evidências nem publicação de documentos do Cofre. A caixa de notificações in-app está descrita na secção 17. Os uploads continuam bloqueados pelos controlos antimalware pendentes em #568–#573.


## 16. Isolamento multi-organização — cobertura acrescentada

O teste pgTAP Fleet cobre agora a mesma identidade externa com workspace pessoal próprio e concessões em duas organizações diferentes. Verifica:
- aceitação de convites independentes para as duas organizações;
- consulta dos dois contextos autorizados, com identificação de workspace;
- revogação numa organização sem remover o acesso válido na outra.

A cobertura multi-organização está incluída no teste Fleet, agora com 53 asserções, incluindo isolamento entre organizações, notificações contextualizadas por organização/viatura e rejeição de respostas nulas em checklists. pgTAP passou no run `52818767733`.


## 17. Notificações internas do FKT Portal

- Caixa de notificações privada por utilizador externo, sem acesso directo à tabela.
- Eventos automáticos para publicação de tarefas Core, atribuição de checklists, resposta/alteração de estado de ocorrências e publicação de instruções independentes.
- O motorista consulta notificações apenas quando mantém membership, identidade, concessão, afectação, viatura e módulo Fleet activos. Cada item identifica a organização e a viatura de origem.
- Marcação como lida é feita por RPC e revalida o mesmo contexto no servidor.
- A revogação numa organização retira imediatamente as respectivas notificações da consulta, preservando notificações de outras organizações autorizadas.
- Migration: `20261230250000_fkt_portal_notifications.sql`.
- Testes pgTAP incluem privacidade, geração, leitura e isolamento após revogação. Execução aprovada no run `52818767733`.


## 18. Conta externa sem workspace próprio

O teste `fkt_portal_identity_and_memberships.test.sql` tem 29 asserções e inclui utilizadores com e sem workspace próprio, email confirmado correspondente, token de uso único, expiração, revogação e histórico administrativo. pgTAP passou no run `52818767733`.


## 19. Instruções independentes do motorista

- A gestão publica uma instrução directamente para uma concessão/afectação, sem criar uma tarefa Core.
- Cada instrução tem título, corpo, estado, autor/data de publicação e confirmação de leitura opcional com nota do motorista.
- A gestão consulta o conteúdo e a confirmação; pode retirar instruções activas ou já confirmadas com motivo.
- A revogação da concessão do motorista retira automaticamente as instruções activas e já confirmadas; o evento é registado num histórico append-only.
- A tabela e os eventos são privados, sem leitura directa pelos papéis da aplicação. Publicação, consulta, confirmação e revogação são feitas por RPC com validação server-side.
- A publicação gera uma notificação interna no Portal.
- Migration: `20261230260000_fkt_portal_fleet_instructions.sql`.
- O teste Fleet tem 53 asserções, incluindo publicação independente, consulta, confirmação, visibilidade para a gestão, privacidade, isolamento entre motoristas, imutabilidade do histórico, notificação da publicação, revogação em cascata e consulta administrativa das concessões Fleet. pgTAP passou no run `52818767733`.


A experiência do Portal apresenta estados explícitos de carregamento/erro e nova tentativa para instruções, notificações, contextos do motorista, operações Fleet, convites e utilizadores externos.


## 20. Matriz de recursos e operações — contexto Fleet

| Recurso | Motorista (concessão válida) | Gestão Fleet autorizada |
|---|---|---|
| Viatura/afectação | Consultar apenas a viatura da afectação concedida | Conceder ou revogar acesso à afectação |
| Ocorrências | Criar e consultar as próprias; ver estado e resposta | Consultar ocorrências do workspace; responder e alterar estado |
| Tarefas Core Fleet | Consultar publicações da afectação e confirmar recepção com nota opcional | Publicar tarefas existentes para a concessão e retirar publicação |
| Checklists | Consultar e submeter respostas/observações | Criar, consultar resultados e retirar checklists pendentes |
| Instruções | Consultar e confirmar leitura com nota opcional | Publicar, acompanhar confirmações e retirar instruções |
| Notificações | Consultar as próprias e marcar como lidas | Geradas automaticamente pelos eventos autorizados; sem leitura geral das notificações pessoais |
| Documentos/evidências | Sem acesso nesta implementação | Publicação/upload ainda bloqueados pela política transversal antimalware |

A autorização é específica por organização, identidade externa, concessão, afectação, viatura e módulo activo. A interface não substitui a validação das RPCs. Não existe acesso à frota geral, contratos, Tesouraria, dados económicos ou registos de outros motoristas.


## 21. Histórico administrativo de acessos

A gestão do workspace pode consultar os últimos 100 eventos de convites, relações externas e concessões/revogações de acesso Fleet através de `fkt_portal_list_access_events`. A RPC limita a consulta ao Owner do workspace, valida o limite (1–200) e devolve apenas tipo de evento, endereço associado, actor, motivo e data. Os testes de identidade também verificam email confirmado correspondente, rejeição de email diferente, token de uso único, expiração e auditoria da expiração. A criação de convites rejeita agora endereços que já tenham uma relação externa activa, mantendo a possibilidade de reactivar relações revogadas mediante novo convite. A RPC agrega `private.fkt_portal_events` e `private.fleet_driver_portal_events`. Ambas as tabelas continuam privadas e append-only; não há leitura directa nem exposição de tokens. A interface identifica separadamente concessões, reativações e revogações de acesso à viatura.


## 22. Validação técnica — 30/12/2026

- CI run `52818767792` passou no commit `b41c65c492608da12ab968474efaaa597aee8c22`: build/prerender, typecheck, lint e testes.
- Supabase Database Tests run `52818767733` executou com sucesso o passo pgTAP para as suites do Portal: Fleet `plan(53)` e identidade/convites `plan(29)`.
- A melhoria posterior de retry na gestão Fleet passou no CI run `52819103188`: build/prerender, typecheck, lint e testes concluídos com sucesso.
- Supabase Database Tests run `52819103141` passou no commit `04104671950fc4fbc231a94201ee8a5238a0e028`, com migrations reconstruídas numa base local limpa e pgTAP concluído.
- O teste runtime com duas contas/organizações continua pendente.
- As migrations permanecem apenas no repositório; não foram aplicadas à Supabase oficial.


### Testes de interface do Portal

Foram acrescentadas as suites `src/pages/portal/PortalHome.test.tsx` (estado sem acessos e apresentação de organizações, viaturas e notificações) e `src/components/portal/PortalAuthRoute.test.tsx` (autenticação, estado de acesso à conta, aceitação dos termos e preservação do destino nos redireccionamentos). A suite PortalHome passou no CI run `52821718940`; a validação da nova suite PortalAuthRoute está pendente. Estes testes não substituem o ensaio runtime com duas contas reais.


## 23. Fronteira entre utilizadores externos e colaboradores — 30/12/2026

- O FKT Portal destina-se exclusivamente a utilizadores externos à organização que concede o acesso.
- Colaboradores/membros internos usam o seu perfil interno e entram no FKT Escritório ou FKT Campo. Não recebem convites nem relações de Portal para o mesmo workspace.
- A mesma identidade Supabase pode continuar a ser externa a uma organização e interna noutra; a separação é avaliada por workspace, sem criar uma segunda conta.
- A regra já está aplicada nas RPCs: a criação do convite rejeita emails que pertençam ao titular ou a um membro de `workspace_members`; a aceitação volta a validar o `user_id` contra `workspace_members` e o titular do workspace. Assim, a regra não depende da interface.
- O Portal web mantém a sua rota e guarda próprias (`/portal`, `PortalAuthRoute`); a rota Campo (`/campo`) continua protegida pela guarda interna. A aplicação FKT Campo ainda não funciona como cliente externo do Portal. Reutilizá-la para motoristas externos exige uma entrada/guarda externa própria, sem criar perfil interno nem abrir o workspace. Até essa adaptação existir, o motorista externo usa a experiência web responsiva do Portal.

## 24. Validação da guarda e dos builds — 30/12/2026

- CI run `52834027690` passou no commit `cab35a1e24ab210e5b7c1fe495b00303b0143a09`, incluindo os testes de aceitação de convite e `PortalAuthRoute`.
- Supabase Database Tests run `52834027815` passou no mesmo commit; não houve alteração de migrations.
- FKT Campo Android release run `52834027741` passou no mesmo commit.
- Build FKT Escritório desktop instalável run `52834027735` passou no mesmo commit.
- Estes resultados validam os builds/testes automatizados, não substituem o teste runtime com contas reais nem autorizam aplicar migrations à Supabase oficial.


## 25. Entrada no FKT Campo para utilizadores externos — 30/12/2026

- A aplicação Android FKT Campo disponibiliza uma escolha explícita no ecrã inicial: «Sou colaborador» encaminha para \`/campo\`; «Tenho acesso externo» encaminha para \`/portal\`.
- As rotas \`/portal\` e \`/portal/convite/aceitar\` são carregadas na aplicação Campo e continuam protegidas por \`PortalAuthRoute\`. A rota interna \`/campo\` mantém \`ProtectedRoute\`; não foi criada membership nem perfil interno para o utilizador externo.
- A experiência do motorista reutiliza o Portal existente e as RPCs Fleet já implementadas; não duplica o contexto nem cria uma segunda aplicação de motorista.
- A escolha inicial evita inferir o tipo de utilizador pela existência de workspace próprio: uma identidade pode ser interna numa organização e externa noutra.
- Limite confirmado: esta integração permite abrir o Portal a partir da aplicação instalada. A abertura automática de ligações de convite no APK (Android App Links/deep links) não está configurada, porque ainda não existe domínio FKT confirmado nem ficheiro de associação Android para esse domínio. Os convites continuam a poder ser aceites pelo navegador e o utilizador pode abrir depois o Portal na aplicação.
- O teste de componente cobre a separação dos dois destinos. CI e Database Tests deste commit ficam sujeitos aos resultados dos workflows.

