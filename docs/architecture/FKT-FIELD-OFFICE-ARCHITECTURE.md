# FKT — Arquitectura transversal Campo / Escritório

**Estado:** especificação conceptual anterior; a decisão de distribuição foi actualizada em 29-12-2026. Consultar `docs/product/FKT-CAMPO-ESCRITORIO-CAPABILITY-MATRIX.md` e o README para o modelo actual de aplicações.  
**Referência:** auditoria read-only de 03/12/2026 · commit 6483b2c7f8d8e3d1d0cb400fe0fa9695f59434e6  
**Issue:** #468

## 1. Decisão de produto

O FKT adopta dois modos de trabalho transversais à plataforma:

- **Campo:** recolher informação, executar operações autorizadas, consultar o essencial e produzir evidências no contexto da actividade.
- **Escritório:** analisar, estruturar, decidir, validar, gerir, configurar e produzir entregáveis.

**O FKT Core é um produto funcional**, não uma camada neutra nem um simples mecanismo de integração. Tem capacidades próprias e participa nos dois modos. O Core assegura identidade, workspaces, membros, permissões, tarefas transversais, actividade, histórico, notificações, pesquisa, continuidade e integridade, dentro do âmbito funcional efectivamente implementado.

> O FKT Core é o núcleo funcional e transversal da plataforma. O Campo e o Escritório são modos de trabalho da mesma aplicação. O Campo recolhe e executa; o Escritório analisa, decide, valida e gere; o Core participa activamente no ciclo e assegura continuidade, integridade, autorização e rastreabilidade.

## 2. Relação com a navegação mobile-first

O documento UX-NAVIGATION-ARCHITECTURE.md define navegação comum mobile-first. Mantém-se válido.

Campo/Escritório não substitui mobile-first. São dimensões diferentes:
- Responsividade adapta disposição e navegação à largura/capacidades do dispositivo.
- Modo de trabalho adapta a superfície funcional à tarefa pretendida.

Um telemóvel pode abrir Escritório; um tablet ou computador pode abrir Campo. O breakpoint e o papel nunca decidem, por si só, o modo. O utilizador alterna explicitamente sem trocar de conta, workspace ou módulo.

## 3. Modelo conceptual

1. **FKT Core — produto funcional:** capacidades transversais, autorização, tarefas Core, actividade e continuidade.
2. **Superfície Campo:** interface operacional, captura e execução simplificadas.
3. **Superfície Escritório:** interface completa para análise, decisão, gestão e configuração.

Uma única plataforma, identidade, workspace, fonte de verdade e modelo de autorização, distribuída pelos destinos FKT Campo e FKT Escritório. A separação de aplicações não cria contas, workspaces ou backends independentes. Os módulos mantêm a propriedade das suas entidades, regras profissionais, validações e históricos.

## 4. Princípios obrigatórios

### Campo
- Priorizar actividade atribuída para o dia e entidade em trabalho.
- Permitir captura rápida de nota, fotografia, leitura, observação e evidência, quando o domínio suporta.
- Permitir concluir tarefas, checklists e operações expressamente autorizadas.
- Permitir corrigir rascunhos próprios enquanto não submetidos/fechados e dentro das regras do domínio.
- Permitir consulta rápida da ficha e contexto mínimo.
- Permitir aprovações/rejeições móveis apenas quando o fluxo do módulo as define.
- Não sacrificar informação obrigatória em nome da velocidade.
- Evitar configuração estrutural, edição de massa e operações complexas no fluxo de captura.

### Escritório
- Disponibilizar análise estruturada e edição completa.
- Organizar filas: registos recebidos, itens por analisar, decisões pendentes, acções em curso e itens bloqueados.
- Disponibilizar comparação, revisão, versões, gestão, configuração e entregáveis.
- Manter a ligação entre recolha, análise, decisão e resultado.

### Core
- As capacidades Core têm de ser acessíveis em ambos os modos, segundo a natureza da operação.
- O Core não deve ser reduzido a painel decorativo nem duplicado em cada módulo.
- Tarefas Core e tarefas de domínio mantêm fontes de verdade distintas. A agregação é uma projecção/visão, não uma cópia editável das tarefas dos módulos.
- A autorização é aplicada no servidor e na origem dos dados; esconder controlos na interface não é segurança.

## 5. Interacções e experiência

A meta de **três interacções** aplica-se ao registo simples e frequente. Não é limite absoluto: checklists, medições ou registos com campos obrigatórios podem exigir mais. Qualidade, segurança e integridade prevalecem.

A interface deve colocar acções frequentes em zona alcançável, usar controlos adequados a uma mão, permitir rascunhos, mostrar claramente estado local/sincronizado/erro/conflito e evitar menus profundos durante a execução.

## 6. Aprovações, decisões e versões

Uma aprovação móvel é uma decisão com valor próprio. Quando o domínio permitir, registar:
- actor autenticado;
- workspace e entidade;
- decisão;
- versão exacta ou hash/identificador imutável do objecto;
- instante confirmado pelo servidor;
- observação/fundamento quando exigido;
- validação de autorização.

Alteração posterior ao objecto aprovado não herda aprovação. Deve criar nova versão ou exigir nova aprovação, segundo o domínio. O cliente não pode forjar actor nem hora oficial.

## 7. Offline transversal com adaptadores de domínio

O Core fornece armazenamento local persistente e versionado, isolamento por utilizador/workspace, fila, estados, idempotência, retry, recuperação, diagnóstico e sincronização quando a aplicação está activa e a rede disponível.

Cada módulo fornece adaptador com tipos de operação, validação, payload, chave idempotente, política de anexos, estratégia de conflito e tratamento de rejeição.

Não criar sincronizador genérico que conheça as tabelas de todos os módulos. Não usar SERVICE ROLE no cliente. Todas as operações remotas continuam sujeitas a autenticação, RLS, constraints, triggers e validação no servidor.

Estados lógicos propostos: draft_local, pending_sync, syncing, synced, blocked_auth, conflict, failed_retryable e failed_terminal. Os nomes físicos ficam por decidir.

Conflitos nunca eliminam silenciosamente a versão local nem sobrescrevem decisão/versão de escritório. O tratamento é específico da entidade. Fotografias e ficheiros têm ciclo próprio; só ficam sincronizados após confirmação de objecto e metadados.

O PWA não pode prometer sincronização em background garantida. Deve sincronizar ao abrir, retomar, recuperar ligação ou por acção explícita. A actualização do Service Worker/schema local tem de preservar operações pendentes.

## 8. Segurança e privacidade

- Dados locais são sensíveis ao contexto, não cache pública.
- Isolar por userId e workspaceId.
- Mudança de conta/workspace não pode mostrar operações de outro contexto.
- Permissão revogada bloqueia envio; dados locais ficam preservados e identificados.
- Definir limpeza, retenção e dispositivo partilhado antes do lançamento.
- Não guardar credenciais ou tokens na fila.
- Pré-carregar apenas dados estritamente necessários.
- O servidor valida sempre; a interface não é fronteira de segurança.

## 9. Rotas

A proposta /m/* é convenção de navegação da superfície Campo, não uma aplicação separada:
- /m: entrada Campo / Hoje;
- /m/core/*: capacidades Core de Campo;
- /m/works/*, /m/inspect/*, etc.: superfícies Campo por módulo.

As rotas exactas devem ser mapeadas contra rotas reais e parâmetros antes de criar componentes. Reutilizar hooks, serviços, tipos, validações e componentes de domínio; criar layouts e fluxos próprios sem duplicar regras. Manter as mesmas protecções de workspace/módulo.

## 10. Core existente

Na auditoria:
- CoreDashboard apresenta CountdownWidgetsBoard e CorePlanner.
- CorePlanner opera sobre core_tasks e permite criar, concluir e eliminar tarefas comuns do workspace.
- Issues #456, #458 e #459 abordam atribuição/histórico, directório de membros e agregação de pendências.
- Na migração observada de core_tasks não existe coluna de responsável atribuído; o CorePlanner lista tarefas do workspace e permite criar, concluir e eliminar. Portanto, «tarefas atribuídas a mim» ainda não pode ser tratado como capacidade existente. O ecrã Hoje só pode mostrar atribuições depois de o modelo e a autorização estarem implementados e testados.
- A migração core_tasks concede INSERT/UPDATE por coluna a authenticated, além de SELECT/DELETE ao nível da tabela, com policies workspace_can_read/workspace_can_write. Não alargar estes grants para resolver atribuição; qualquer extensão deve seguir issue e testes próprios.
- O Core deve evoluir estas capacidades, não criar outro planner.

O ecrã Hoje deve combinar tarefas/actividades de domínio atribuídas via adaptadores autorizados e tarefas Core apenas quando existir atribuição individual. No estado auditado, Core não tem coluna de atribuição; Works já tem responsável_user_id em acções e actividades de planeamento; Inspect tem atribuições por controlo/plano e tarefas de monitorização/higienização com RLS/RPCs próprias. Até a atribuição Core existir, apresentar tarefas Core do workspace numa secção distinta, sem as rotular «minhas». Não apresentar «atribuído a mim» sem atribuição real e validada.

## 11. Implementação faseada

1. Especificação e inventário: matriz de capacidades, rotas, permissões, entidades, RLS, anexos e operações offline.
2. Contrato Core offline: armazenamento, fila, estados, idempotência, retry, revogação e observabilidade.
3. Shell Campo: modo explícito, navegação e Hoje sem inventar tarefas.
4. Works piloto: visita, ocorrência, fotografia, nota e operações offline permitidas.
5. Core funcional: tarefas atribuídas e pendências agregadas com fonte/proveniência.
6. Inspect: checklists, monitorização, higienização, recepção e desvios, após análise de regras/RLS.
7. Perito, Vet, Lex, Compliance e Dev: análise própria; não assumir que todos precisam de captura offline.

## 12. Critérios de aceitação

- [ ] Modo explícito e independente de breakpoint e papel.
- [ ] Alternância sem trocar conta, workspace ou módulo.
- [ ] Core com funções próprias nos dois modos.
- [ ] Navegação mobile-first continua funcional.
- [ ] Módulos mantêm regras e fontes de verdade.
- [ ] Operações offline revalidam autorização no servidor.
- [ ] Retry não cria duplicados.
- [ ] Falhas não perdem dados nem os apresentam como sincronizados.
- [ ] Conflitos e revogações são visíveis e recuperáveis.
- [ ] Aprovações identificam a versão exacta.
- [ ] Ciclo offline → sincronização → Escritório testado em dispositivos reais.

## 13. Fora do âmbito inicial

Aplicações nativas; replicação integral da base de dados; background sync garantido; migração simultânea de todos os módulos; reescrita do offline Works sem caracterização; alterações remotas à Supabase ou activação de módulos sem autorização específica.

## 14. Estado

Especificação inicial criada a partir do commit 6483b2c7f8d8e3d1d0cb400fe0fa9695f59434e6. Requer revisão funcional e técnica antes da primeira alteração de código.

---


## Decisão vinculativa — aplicações, onboarding e encaminhamento (08-12-2026)

Esta secção substitui qualquer formulação anterior incompatível, em particular a ideia de alternar Campo/Escritório através de um selector permanente no painel.

### Duas experiências de utilização

- **FKT Escritório:** aplicação web actualmente em desenvolvimento; mantém o percurso e a experiência de gestão existentes.
- **FKT Campo:** experiência móvel instalável, inicialmente como PWA, com entrada própria e interface orientada para execução no terreno.
- As duas experiências usam a mesma identidade Auth, Core, workspace, módulos, dados e regras de autorização. Não são duas contas nem dois backends.
- Não implementar selector Campo/Escritório no dashboard, cabeçalho ou painel. A escolha de entrada é feita no onboarding.

### Escolha durante o onboarding

Depois de a conta, o workspace e as autorizações aplicáveis estarem determinados, o onboarding apresenta a escolha da experiência inicial apenas quando o utilizador tem autorização para ambas:

1. **Campo:** encaminhar para o fluxo de instalação/abertura do FKT Campo. Se a PWA estiver instalada, usar o mecanismo de abertura suportado pelo browser/sistema; caso contrário, apresentar instruções e ligação de instalação.
2. **Escritório:** continuar para o destino web actual, sem alterar o percurso existente.

A escolha é uma preferência de entrada/encaminhamento, não uma permissão, papel, subscrição ou activação de módulo. Não pode conceder capacidades que o utilizador não tenha.

### Utilizadores Campo-only por convite

- Um Owner/Editor autorizado convida o utilizador para Campo, sem lhe conceder acesso ao Escritório.
- O convite deve identificar workspace, módulo, recursos/entidades atribuídos, papel/permissões, experiência permitida (Campo), emissor, validade e estado de utilização/revogação.
- O destinatário recebe a ligação de convite e a ligação/instruções para instalar o FKT Campo no telemóvel.
- Se já tiver a PWA instalada, a ligação deve encaminhar para a abertura da experiência Campo quando o sistema o suportar; caso contrário, apresenta fallback web/instalação.
- A instalação não aceita o convite nem concede acesso. É necessário autenticar, validar e aceitar o convite; o servidor confirma que continua válido e aplica a membership e o âmbito autorizado.
- Campo-only não vê nem acede ao Escritório. A restrição tem de ser aplicada em rotas, APIs, RPCs, Edge Functions, RLS e Storage, conforme aplicável — não apenas por ocultação de menus.

### Utilizadores autorizados para ambos

A escolha no onboarding determina apenas o destino inicial. Um Owner ou outro utilizador com autorização para Campo e Escritório pode usar posteriormente ambas as experiências através das respectivas entradas/aplicações, sem repetir o onboarding e sem alterar o papel ou as permissões. Não é necessário criar um selector dentro do painel.

### Modelo de autorização e dados a persistir

Separar rigorosamente:
- **Autorização:** capacidades e âmbito atribuídos no Core/workspace/módulo, validados no servidor.
- **Experiência permitida:** Campo, Escritório ou ambas, derivada das autorizações/convite.
- **Preferência de entrada:** escolha inicial Campo ou Escritório, guardada por utilizador e contexto quando aplicável.

Antes de criar tabelas, auditar e reutilizar workspace_members, convites, preferências e modelos existentes. Não criar uma segunda identidade, membership ou directório. A preferência nunca pode ser usada como prova de autorização. Registar eventos relevantes de convite, aceitação, alteração de âmbito e revogação com actor e timestamp.

### PWA — limites explícitos

A primeira versão de Campo será avaliada como PWA instalável, não como duas aplicações nativas independentes. A instalação e a abertura directa dependem do browser e do sistema operativo; não prometer instalação forçada nem abertura universal. O fluxo deve ter fallback utilizável no browser móvel. Offline e sincronização têm de cumprir o contrato próprio; instalar a PWA não significa que todos os módulos funcionem offline.

### Critérios de aceitação adicionais

- [ ] O onboarding só apresenta as opções que correspondem às experiências autorizadas.
- [ ] Utilizador autorizado para ambas escolhe o destino inicial; a escolha não altera permissões.
- [ ] Escolha Campo abre a PWA instalada ou apresenta instalação/instruções com fallback.
- [ ] Escolha Escritório segue para a experiência web existente.
- [ ] Convite Campo-only entrega ligação de convite e instalação; aceitar exige autenticação e validação server-side.
- [ ] Convite limita workspace, módulo, recursos e operações; expiração/revogação bloqueia a aceitação e operações subsequentes.
- [ ] Campo-only não consegue abrir rotas nem executar operações de Escritório por URL/API directa.
- [ ] Não existe selector persistente Campo/Escritório no dashboard/painel.
- [ ] Utilizador autorizado para ambos pode aceder à outra experiência sem repetir onboarding.
- [ ] Testes negativos cobrem convite expirado, revogado, já utilizado, utilizador sem membership, recurso não atribuído e tentativa de acesso ao Escritório.

**Estado:** decisão de produto documentada; fluxo, modelo de convite, encaminhamento PWA e controlos server-side ainda carecem de auditoria e implementação. Não declarar esta capacidade concluída.


---

## Clarificação pendente — granularidade dos dados no convite Campo-only

A decisão confirmada pelo produto é que o convite pode limitar a experiência ao Campo, sem acesso ao Escritório. **Ainda não está decidido** se o convidado Campo-only vê todos os dados do módulo/workspace ou apenas obras/processos/tarefas que lhe sejam atribuídos. As referências a recursos atribuídos nesta especificação são uma hipótese de segurança a validar, não uma decisão funcional fechada.

A auditoria read-only da Supabase oficial mostra que:
- Works usa actualmente helpers de autorização por workspace nas policies de obras, acções e actividades; o campo responsavel_user_id existente não prova, por si só, isolamento de leitura por responsável.
- Lex e Vet usam actualmente autorização de leitura/escrita por workspace nas tabelas consultadas.
- Perito tem participantes de processo que são contactos (não uma membership autenticada); as policies consultadas para processos/participantes são workspace-level.
- Inspect tem memberships e atribuições próprias por estabelecimento/auditoria/tarefa, com validade e revogação.

Não generalizar o modelo Inspect aos restantes módulos nem presumir que esconder dados na UI constitui isolamento. Antes da implementação, decidir expressamente se Campo-only significa (A) interface Campo com acesso aos dados do módulo que o seu papel permite, ou (B) interface Campo e acesso apenas a recursos atribuídos. A opção B exige desenho e testes de autorização específicos por módulo.


---


## Decisão confirmada — âmbito de dados dos utilizadores Campo-only (08-12-2026)

**Decisão do produto:** um utilizador convidado exclusivamente para Campo só pode consultar e operar sobre obras, processos, tarefas ou outras entidades que lhe tenham sido explicitamente atribuídas. Não recebe acesso geral aos dados do módulo nem do workspace.

Consequências obrigatórias:
- A membership no workspace, por si só, não autoriza leitura de todos os registos.
- O convite Campo-only tem de identificar o módulo e o âmbito inicial de atribuição. Quando o convite for aceite, as atribuições devem ficar associadas à identidade autenticada do convidado.
- As atribuições são específicas do domínio e da entidade; não assumir que uma única coluna genérica cobre obras, processos e tarefas de todos os módulos.
- A autorização tem de ser aplicada no servidor em todas as vias de acesso: consultas directas, operações de escrita, RPCs, Edge Functions, Storage, exportações e operações em lote.
- A interface Campo apresenta apenas as entidades atribuídas, mas a filtragem visual é complementar; RLS e validações server-side são a fronteira de segurança.
- Remover ou revogar uma atribuição deve retirar imediatamente o acesso às operações e dados correspondentes, incluindo anexos, fotografias e documentos.
- Atribuições devem ter actor, destinatário, entidade, módulo, permissões, estado, datas e trilho de auditoria.
- Os utilizadores com acesso Campo + Escritório continuam sujeitos às permissões do seu papel no Escritório; a restrição por atribuição aplica-se ao perfil Campo-only, conforme esta decisão.

### Critérios de aceitação — isolamento por atribuição

- [ ] Campo-only não lista nem consulta entidades não atribuídas, mesmo conhecendo o UUID ou URL.
- [ ] Campo-only não lê nem descarrega anexos/documentos de entidades não atribuídas.
- [ ] Campo-only não cria, altera, elimina, exporta ou executa operações sobre entidades não atribuídas.
- [ ] RPCs, Edge Functions e operações em lote aplicam a mesma regra.
- [ ] Atribuição revogada ou expirada bloqueia imediatamente novas operações e leituras.
- [ ] A aceitação de convite não cria acesso workspace-wide implícito.
- [ ] Testes negativos cobrem acesso por ID directo, Storage, API/RPC e alteração de parâmetros no cliente.

Esta decisão fecha o gate funcional sobre o âmbito dos dados. A implementação continua dependente do mapeamento dos modelos de atribuição existentes em cada módulo e da definição do contrato mínimo comum sem enfraquecer as regras específicas de domínio.


---


## Mapeamento inicial das atribuições por módulo — auditoria read-only Supabase (08-12-2026)

A consulta ao esquema e às policies da BD oficial confirma que não existe hoje um modelo uniforme de atribuição de utilizadores a entidades nos seis módulos. Resumo do que foi efectivamente encontrado:

| Módulo | Estruturas encontradas | Situação para Campo-only |
|---|---|---|
| Works | obras, obras_acoes, obras_actividades; policies consultadas usam private.obras_can_read/can_write(workspace_id) | **Insuficiente.** Não foi encontrada atribuição autenticada por obra; a autorização observada é ao nível do workspace. |
| Inspect | inspect_establishment_memberships, inspect_audit_assignments, inspect_cleaning_assignments, inspect_monitoring_assignments, inspect_access_invitations/grants/permissions e eventos | **Base existente, mas requer validação.** Existem atribuições por estabelecimento/auditoria/tarefa e validade/revogação. Policies consultadas permitem leitura de gestão e, em alguns casos, do próprio utilizador com papel activo. É necessário verificar todas as tabelas filhas e garantir que as atribuições limitam efectivamente cada registo. |
| Perito | perito_case_participants contém nome/email/papel de participante, sem user_id; policies consultadas em perito_cases e participantes usam workspace_can_read(workspace_id) | **Insuficiente.** Participante de processo é contacto de processo, não identidade autenticada atribuída. Requer associação explícita ao auth user e isolamento por processo. |
| Lex | juridico_processos; policy SELECT consultada usa workspace_can_read(workspace_id) | **Insuficiente.** Não foi encontrada atribuição autenticada por processo; leitura workspace-level. |
| Vet | canil_animais; policies SELECT/INSERT/UPDATE/DELETE consultadas usam workspace_can_read/can_write(workspace_id) | **Insuficiente.** Não foi encontrada atribuição autenticada por animal/processo/tarefa; autorização workspace-level. |
| Compliance | Não foi identificada nesta consulta uma estrutura de atribuição por entidade que permita concluir o modelo | **Por mapear.** Não assumir que não existe; fazer inventário específico antes de desenhar a solução. |

### Consequência arquitectural

Não se deve implementar Campo-only com base apenas em workspace_members, nem reutilizar cegamente inspect_* para todos os módulos. A solução deve ter:
1. um contrato comum mínimo de atribuição (utilizador autenticado, workspace, módulo, tipo/ID de entidade, capacidades, estado, validade, actor e auditoria);
2. adaptadores/relacionamentos de domínio por módulo, preservando as estruturas Inspect que já existem quando adequadas;
3. policies RLS e validação de todas as operações e ficheiros descendentes;
4. testes de isolamento por módulo, incluindo acesso por UUID directo, endpoints/RPC e Storage.

**Estado da auditoria:** leitura de esquema e policies na BD oficial; não foram alterados dados, policies ou migrations. O inventário é inicial e não substitui a revisão de todas as tabelas, RPCs, Edge Functions, buckets e rotas de cada módulo.


## Direcção de implementação confirmada — Campo transversal (09/12/2026)

A implementação deve seguir esta especificação transversal. A actual rota protegida e o encaminhamento automático limitados a Works são uma tranche inicial, não a definição do produto.

- O modo Campo pertence à plataforma FKT e deve ter shell, navegação e serviços Core comuns, independentemente do módulo activo.
- Cada módulo só expõe no Campo as operações que o seu domínio suporta e para as quais existe autorização server-side comprovada. Não se presume que todos os módulos tenham de funcionar offline.
- A infraestrutura partilhada não conhece tabelas nem regras de negócio dos módulos. Persistência, fila, estados, retry, idempotência e diagnóstico são comuns; leitura, escrita, anexos, conflitos e autorização de domínio são fornecidos por adaptadores.
- Works é o primeiro adaptador a migrar. A fila específica actual deve manter compatibilidade e operações pendentes durante a extracção; não acrescentar mais lógica exclusiva de Campo ao hook/fila Works.
- A preferência de entrada recolhida no onboarding continua a determinar o destino inicial. Esta decisão não cria um selector no dashboard nem concede permissões.
- A expansão para Inspect, Perito, Vet, Lex e Compliance depende de inventário e validação próprios. Em particular, dados clínicos, jurídicos e de Compliance não devem ser cacheados ou enfileirados sem classificação, retenção e autorização adequadas.

**Sequência técnica:** (1) inventariar dependências e testes da fila Works; (2) definir interfaces e serviço Core sem mudar o schema IndexedDB existente; (3) introduzir adaptador Works e provar paridade; (4) migrar o encaminhamento/shell para o contexto Campo transversal; (5) só depois implementar adaptadores adicionais, um módulo de cada vez.

Esta direcção substitui qualquer trabalho isolado de extensão da fila de fotografias Campo em Works. Não autoriza migrations remotas nem alterações à Supabase oficial.


## 10. Nota de actualização — distribuição Campo / Escritório (29-12-2026)

A formulação histórica «uma única aplicação» refere-se à plataforma e à fonte de verdade partilhadas, não a um único pacote instalável. A decisão de produto passou a contemplar FKT Campo como aplicação móvel dedicada e FKT Escritório como aplicação desktop e experiência web, com versão móvel gratuita prevista. Os artefactos publicados são de avaliação e a validação em equipamentos reais permanece separada. A primeira fase mantém-se online; não anunciar offline transversal.
