# FKT — Escritório e Campo

**Estado:** decisão de produto confirmada em 27-12-2026.  
**Repositório:** `hubrollbox/fact-knowledge-tool`

> **Decisão actual:** o FKT Escritório é uma aplicação desktop instalável para Windows, macOS e Linux, mantendo também acesso web. O FKT Campo é a aplicação móvel Android. Ambas partilham conta, workspace, permissões, backend e dados. A distribuição ao utilizador é feita exclusivamente através do site oficial FKT; Google Play e lojas de aplicações ficam fora desta fase.

## 1. Objectivo e separação de responsabilidades

- **FKT Escritório (desktop + web):** aplicação instalável para Windows, macOS e Linux, destinada à gestão, configuração, planeamento, análise, administração e trabalho documental. Mantém também acesso através do navegador. O instalador abre numa janela própria; não é apenas um atalho do navegador nem uma APK.
- **FKT Campo (Android):** aplicação móvel própria para executar trabalho técnico no terreno. É a única aplicação Android; não é uma versão reduzida do Escritório nem uma aplicação por módulo.

A experiência do Escritório continua acessível através da web em ecrãs móveis quando necessário, mas isso não constitui uma segunda aplicação móvel.

## 2. FKT Campo — âmbito funcional da primeira versão

Dentro das permissões do utilizador e das capacidades efectivamente suportadas por cada módulo:
- consultar trabalho e tarefas atribuídos;
- executar tarefas e checklists;
- criar e actualizar registos autorizados;
- recolher fotografias e outras evidências;
- registar observações e notas;
- executar aprovações apenas quando o módulo o permitir.

A primeira versão funciona online. Offline e sincronização diferida ficam fora do primeiro lançamento. Não anunciar fluxos que ainda não estejam implementados e validados.

## 3. Continuidade entre Escritório e Campo

As duas experiências usam:
- a mesma conta e autenticação FKT;
- os mesmos workspaces e contexto de organização;
- os mesmos dados e registos;
- as mesmas permissões, módulos activos e regras de acesso;
- o backend como fonte única de verdade.

Uma operação concluída com sucesso no Campo fica disponível no Escritório através do backend, e vice-versa. Não criar contas, workspaces, autenticação ou bases de dados paralelas.

## 4. FKT Core e serviços transversais

O FKT Core mantém-se na aplicação web Escritório. Tesouraria e FKT Cofre são serviços transversais do Core; a integração móvel do Cofre no Campo depende dos fluxos e gates de segurança efectivamente concluídos. A funcionalidade antiga `/gestao/arquivo` é legado e não deve ser reactivada nem confundida com o Cofre.

O Core é gratuito. A regra de bloqueio por inactividade mantém-se conforme a decisão normativa actual do produto; esta decisão de plataformas não altera regras comerciais ou de acesso.

## 5. Princípios técnicos

1. Uma plataforma e um backend; duas experiências com finalidades diferentes.
2. Escritório é desktop instalável e mantém versão web; Campo é Android.
3. O Campo apresenta apenas módulos, registos e operações autorizados.
4. A autorização final permanece no servidor (RLS/RPC/Edge Functions).
5. Não duplicar dados nem contornar o isolamento entre workspaces.
6. A primeira versão é online; não prometer modo offline.
7. Não declarar funcionalidade pronta sem evidência funcional e de segurança.

## 6. Critérios de aceitação

### FKT Escritório
- Existe instalador desktop para Windows, macOS e Linux, além da versão web.
- A aplicação instalada abre numa janela própria e reutiliza a base React e os serviços FKT existentes.
- Autenticação, sessão, workspace, permissões e dados são os mesmos da versão web e do Campo.
- Não existe APK Android do Escritório.

### FKT Campo
- Existe uma aplicação Android única, transversal aos módulos activos.
- Autenticação, workspace, permissões e dados são os mesmos do FKT.
- Só são apresentados fluxos implementados e autorizados.
- Tarefas, registos e evidências gravados com sucesso ficam disponíveis no Escritório.
- Falhas de rede/operação não são apresentadas como gravações concluídas.
- Offline não é anunciado na primeira versão.

### Segurança e lançamento
- RLS, RPC e Edge Functions continuam a impor autorização no servidor.
- São testados perfis e isolamento entre workspaces.
- Cofre só é integrado nos fluxos comprovadamente seguros, incluindo os gates antimalware aplicáveis.
- A publicação depende de testes funcionais e de segurança com evidência registada.

## 7. Roadmap actualizado

1. **Decisão de produto:** concluída — Escritório desktop instalável + web; Campo Android.
2. **Arquitectura Campo:** comparar opções e produzir POC apenas para Campo.
3. **Contratos comuns:** sessão, workspace, permissões e acesso ao backend.
4. **Shell Campo:** navegação transversal e apresentação de módulos/operacões autorizados.
5. **Piloto Inspect:** validar autenticação, tarefa/registo, captura de evidência e consulta no Escritório.
6. **Piloto Works:** integrar apenas depois de validar o shell e os contratos comuns.
7. **Empacotamento e distribuição:** instaladores Escritório para Windows/macOS/Linux e APK Campo, disponibilizados exclusivamente no site FKT.
8. **Cofre e lançamento:** dependem dos gates de segurança; offline fica para versão posterior.

## 8. Issues relacionadas

- #1102 — shell transversal FKT Campo.
- #1103 — decisão de arquitectura e POC Android exclusivamente para Campo.
- #1104 — MVP Android do Escritório: cancelada por deixar de corresponder ao produto aprovado.
- #1105 — contratos comuns de sessão e workspace.
- #1106 — piloto Campo Inspect.
- #1107 — piloto Campo Works.
- #1108 — Cofre, anexos e evidências.
- #1110 — segurança, continuidade e lançamento das aplicações Campo e Escritório Desktop.
- #1116 — APK assinada e distribuição do FKT Campo.

## 9. Código Campo já existente no repositório

A leitura da branch `main` em 27-12-2026 identificou uma experiência Campo web já existente:

- `src/core/campo/CampoShell.tsx` — shell transversal e contexto de workspace.
- `src/pages/CampoEntry.tsx` — ponto de entrada, resolução do destino e instruções de instalação PWA.
- `src/pages/CampoHoje.tsx` — áreas de trabalho disponíveis.
- `src/modules/obras/pages/WorksCampo.tsx` — fluxos de visita, ocorrência e fotografia, com RPCs de domínio.
- `src/modules/inspect/pages/InspectCampo.tsx` — consulta de tarefas Inspect com políticas/RLS existentes.
- `src/App.tsx` — rotas protegidas `/campo`, `/campo/hoje`, `/campo/perito`, `/obras/campo` e `/inspect/campo`.

Isto é uma base funcional web reutilizável e reduz trabalho duplicado. **Não comprova uma aplicação Android nativa nem que todos os fluxos estejam prontos para o novo âmbito móvel.**

Antes de reutilizar cada fluxo no Android, confirmar:
- compatibilidade da navegação e dos componentes com ecrãs móveis;
- sessão, workspace e autorização server-side;
- comportamento de câmara, ficheiros e upload no runtime Android;
- tratamento de rede e de operações pendentes.

Nota: `WorksCampo` usa actualmente `useWorksOfflineQueue`. A decisão para a primeira versão Android continua a ser online; não transportar automaticamente esse comportamento offline para o Campo Android sem nova decisão e validação.

A POC Capacitor compilada em 27-12-2026 empacotou os assets da aplicação web existente. Foi classificada como smoke test de empacotamento, não como aplicação Campo utilizável nem decisão tecnológica final.

## 10. Relação com documentação técnica anterior

As secções técnicas seguintes são notas de levantamento histórico do repositório. Quando mencionam “Escritório Android”, “duas aplicações Android” ou requisitos equivalentes, devem ser lidas como registos da decisão anterior, agora substituída. Não constituem requisitos actuais de implementação. A matriz Core aí registada serve apenas como referência funcional da aplicação web Escritório e do backend partilhado.


## 11. Arquitectura e POC FKT Campo Android — estado em 27-12-2026

**Decisão provisória:** Capacitor para a POC. O Campo existente é React/Vite para browser; Capacitor permite reutilizar a interface e os contratos actuais. React Native/Expo exigiria portar a camada visual DOM para componentes nativos, sem benefício demonstrado nesta fase. Reavaliar se os requisitos nativos ou os limites do WebView o justificarem.

A entrada Android está separada da aplicação Escritório:
- `index.campo.html` e `src/campo-android/main.tsx` são os pontos de entrada dedicados.
- `src/campo-android/CampoAndroidApp.tsx` monta os providers partilhados e apenas as rotas Campo necessárias.
- `src/campo-android/CampoAndroidHome.tsx` limita a primeira POC ao piloto Inspect.
- `npm run build:campo` gera os assets dedicados e prepara o `dist/index.html` para Capacitor.
- O CI foi actualizado para validar este build separado.

**Limites actuais:** a POC ainda é uma aplicação React em WebView empacotada para Android, não uma implementação nativa completa. Não existe ainda prova de captura/upload de evidência no runtime Android. O fluxo offline de Works não é incluído nesta entrada Android. O APK anterior, que empacotava a aplicação web completa, não conta como validação.

**Estado de validação — 27-12-2026:**
- [x] Build dedicado, typecheck, lint e CI aprovados.
- [x] APK debug dedicado gerado no workflow [52126628930](https://github.com/hubrollbox/fact-knowledge-tool/actions/runs/52126628930), commit `1a13ee68bed0cdc207c4332f84fcd493e1e200b9`.
- [x] Instalação e abertura inicial confirmadas pelo utilizador num dispositivo Android.
- [ ] Validar autenticação, workspace, permissões, sessão expirada e erro de rede.
- [ ] Validar captura e envio de evidência através de fluxo suportado e seguro.

O artefacto actual chama-se `fkt-campo-android-debug-poc-not-for-production`, tem cerca de 4,8 MB e expira em **03-01-2027**. A obtenção faz-se pela execução GitHub Actions acima, descarregando o artefacto e extraindo o APK. Esta disponibilidade é temporária; não equivale a uma publicação permanente nem à distribuição pela Google Play.

**Aviso de instalação:** por se tratar de uma APK debug instalada fora da Google Play, o Android pode apresentar um aviso do Google Play Protect. A origem do ficheiro deve ser confirmada antes de prosseguir. A aceitação do aviso pelo utilizador não constitui validação de segurança nem aprovação da Google.

A POC continua a ser uma aplicação React em WebView empacotada para Android, não uma implementação nativa completa. Não existe ainda prova de captura/upload de evidência no runtime Android. O fluxo offline de Works não é incluído nesta entrada Android.


---

## 14. Levantamento técnico inicial do repositório — Fase 2

**Âmbito desta leitura:** inspecção read-only da branch `main`, usando o código e a documentação existentes. Não foram alterados código, páginas públicas ou configuração de serviços.

### 14.1 Base actual da aplicação

- A aplicação existente é uma aplicação web baseada em **Vite + React + TypeScript**, com navegação por React Router.
- O `package.json` inclui `@supabase/supabase-js` e `@tanstack/react-query`.
- Na configuração consultada não aparecem dependências de empacotamento Android ou de interface nativa. Isto significa apenas que não foram identificadas nesta configuração; não determina qual deverá ser a solução Android.
- `src/App.tsx` concentra as rotas web e monta `AuthProvider`, `QueryClientProvider` e os layouts comuns. Existem rotas próprias para Core, Campo e módulos.

### 14.2 Identidade, sessão e workspace

- `src/contexts/AuthContext.tsx` já centraliza a sessão Supabase, eventos de autenticação, início/fim de sessão e recuperação de palavra-passe.
- O contexto actual é React/browser e não constitui, por si só, uma implementação de sessão nativa Android.
- `CampoAppLayout` obtém o workspace através de `useModuloActivo`; o shell apresenta o nome do workspace e a área Campo.
- A documentação existente refere `workspace_members`, permissões e entitlements de módulos. A aplicação móvel terá de respeitar as regras do backend; não deve replicar autorização apenas na interface.

### 14.3 Capacidades Core identificadas no código

- `src/App.tsx` contém a rota da funcionalidade legada `/gestao/arquivo`; esta rota não representa o FKT Cofre e está excluída do âmbito funcional Android actual. Tesouraria permanece em `/finance`.
- O `CoreTasksPage` utiliza `CorePlanner`; as páginas Core existentes são potenciais referências funcionais para o inventário de operações do Escritório.
- `src/pages/gestao/Arquivo.tsx` implementa a funcionalidade legada de dossiers arquivados, associada ao utilizador. Por decisão de produto, está fora de uso e não integra o âmbito do Escritório nem do Campo. Não a confundir com o FKT Cofre.
- A presença de uma rota ou componente não prova, isoladamente, que todas as operações dessa área estejam completas. O inventário funcional detalhado continua pendente.

### 14.4 Campo e módulos

- Existe um shell web Campo em `src/core/campo/CampoShell.tsx` e rotas `/campo`, `/campo/hoje` e rotas específicas de módulos em `src/App.tsx`.
- O Works tem implementação de Campo e código de operações offline, incluindo fila, validação de workspace, tratamento de conflitos e upload de fotografias através da Edge Function `upload-works-photo`.
- Este código é específico do domínio Works e da aplicação web. Não demonstra a existência de um shell Campo transversal pronto para Android nem de adaptadores para todos os módulos.
- A documentação `FKT-WORKS-FIELD-ACCESS-MODEL.md` regista uma limitação importante: a leitura Works existente é ao nível do workspace; não equivale a uma autorização individual por tarefa. Esta diferença tem de ser resolvida/confirmada antes de prometer uma lista de trabalho estritamente atribuída.
- A documentação de arquitectura anterior (#468) descreve Campo/Escritório como modos de uma única aplicação/PWA. É referência histórica e técnica, não substitui a decisão actual de duas aplicações Android.

### 14.5 Anexos e evidências

- Existem fluxos de fotografias Works e fluxos de evidência/documentos em módulos como Inspect e Perito.
- Os fluxos não são uniformes: há chamadas directas autenticadas ao Storage e fluxos mediados por Edge Functions, com regras e metadados próprios.
- O documento `fkt-core-document-vault.md` descreve o FKT Cofre, serviço documental transversal do Core. A fundação técnica existe parcialmente no repositório, mas a operação integral depende da conclusão e validação dos gates de segurança/antimalware e da migração dos consumidores.
- A aplicação Android deve reutilizar os contratos e controlos de autorização do servidor; não deve inventar um caminho genérico de upload nem guardar URLs reutilizáveis sem validação do modelo de acesso.

### 14.6 Notificações, actualizações e distribuição

- Nesta leitura não foi identificado um contrato transversal de notificações push Android, nem configuração de distribuição/publicação Android.
- Estes pontos permanecem por especificar. A ausência de evidência nesta inspecção não prova que não exista qualquer mecanismo parcial na plataforma web.

### 14.7 Conclusão provisória

**Reutilizável como referência/base:** backend Supabase e modelo de identidade existente; operações Core; FKT Cofre como serviço documental transversal em implementação; regras de workspace/entitlements; fluxos de domínio já existentes; serviços e Edge Functions de evidência quando suportados pelo módulo. A página de dossiers `/gestao/arquivo` é legado fora de uso e não é reutilizável como funcionalidade Android.

**Exige adaptação ou validação:** integração da sessão em Android; navegação e experiência móvel; selecção/troca de workspace; inventário completo das operações Core; modelo de atribuição de trabalho Campo; matriz de permissões por módulo; contratos de anexos/evidências; notificações e distribuição.

**Não decidido:** framework Android, empacotamento, partilha de código, estratégia de navegação, notificações push e mecanismo de actualização. Não escolher estas opções antes de fechar os requisitos e comparar alternativas.

### 14.8 Checklist da Fase 2 — estado após levantamento inicial

- [x] Inspeccionar a base web, dependências principais, rotas Core e pontos de entrada Campo existentes.
- [x] Identificar a implementação actual de autenticação/sessão e o contexto de workspace.
- [x] Identificar reutilização e limites dos fluxos Works Campo, offline e fotografias.
- [x] Identificar que os fluxos de evidência e Storage variam por módulo.
- [x] Inventariar operações efectivamente disponíveis em cada área Core e respectivos perfis/permissões.
- [ ] Construir matriz de atribuições, operações e permissões do Campo por módulo.
- [ ] Definir contratos de integração móvel com o backend, incluindo sessão, workspace e evidências.
- [ ] Comparar opções Android e decidir partilha de código com base no levantamento.
- [ ] Definir notificações, actualizações, distribuição, telemetria e tratamento de erros.

Este levantamento é parcial: conclui a primeira inspecção da base existente, não a arquitectura Android nem a Fase 2.


undefined existente.
- [ ] Validar a operação de listar/abrir/restaurar dossiers e as permissões efectivas no backend.
- [ ] Confirmar se existe, noutro fluxo, um arquivo documental transversal operacional e definir se integra o âmbito do Escritório.


### 14.10 Inventário funcional Core — primeira passagem

Leitura das páginas e componentes actuais na `main`. Este inventário descreve operações encontradas no código; ainda não substitui testes funcionais nem a validação das políticas RLS no backend.

| Área | Operações identificadas na web | Permissões / limites observados |
|---|---|---|
| Workspace e equipa | Consultar membros e convites; convidar por email como editor/viewer; reenviar/revogar convites; alterar papel; remover membro; alterar nome do workspace | Gestão condicionada a `hasOwnerAccess`. Fluxos de convite passam pela Edge Function `core-workspace-invitations`. |
| Entidades | Listar, criar, editar e eliminar entidades; campos de nome, tipo, email, telefone, NIF, morada e notas | Interface usa `canWrite`; consultas e mutações incluem `workspace_id`. |
| Projectos | Listar, criar, editar, associar entidades, alterar estado/datas e eliminar | Interface usa `canWrite`; gravação de projecto e relações via RPC `save_core_project_with_entities`. |
| Assuntos | Listar, criar, editar, associar entidades/projectos/tarefas, definir tipo/estado/código/datas e eliminar | Interface usa `canWrite`; gravação e relações via RPC `save_core_subject_with_links_and_dates`. |
| Tarefas | Listar, criar, atribuir/desatribuir, marcar concluída/aberta e eliminar | Interface usa `canWrite`; consulta de pessoas atribuíveis via RPC `fkt_core_task_assignees`. |
| Agenda | Consultar prazos de tarefas, projectos e assuntos, incluindo nomes dos membros atribuídos | Página consultada é de leitura; dados filtrados pelo workspace. |
| Arquivo | Listar dossiers arquivados, abrir dossier e restaurar para estado `em_analise` | Implementação actual consulta `dossiers` por `user_id`, não por `workspace_id`; permissões RLS e comportamento têm de ser validados. Não é um arquivo genérico de ficheiros. |
| Tesouraria | Consultar contas, compromissos, alocações e movimentos; criar contas/compromissos/movimentos; liquidar compromissos; transferir entre contas; exportar CSV; gerir capacidades e documentos financeiros | Usa capacidades próprias por workspace e RPCs/Edge Functions. Documentos financeiros usam `fkt_finance_document_permissions` e `upload-finance-document`. Não substitui contabilidade nem emite documentos fiscais. |

**Conclusão desta passagem:** há operações Core com edição e escrita já visíveis, mas a aplicação móvel não deve simplesmente reproduzir controlos de interface. A autorização final tem de permanecer no backend. O Arquivo exige atenção especial porque a implementação encontrada usa âmbito de utilizador, enquanto o modelo Android aprovado é partilhado por workspace.

- [x] Identificar operações de leitura/escrita nas páginas Core principais.
- [x] Incluir o Arquivo actual e registar a diferença entre dossier arquivado e arquivo documental transversal.
- [ ] Validar os fluxos acima em ambiente funcional, com perfis owner/editor/viewer.
- [ ] Verificar políticas RLS e RPCs de cada área antes de fechar contratos móveis.
- [ ] Confirmar quais as operações efectivamente acessíveis a cada perfil.


### 14.11 Revisão estática das permissões Core e Arquivo

**Âmbito:** leitura do código cliente e das migrações SQL na `main`. Não foram executados testes autenticados contra a Supabase nem verificadas as policies efectivamente instaladas no projecto remoto.

#### Modelo de papéis confirmado no código e nas migrações

- `src/hooks/useWorkspaceRole.ts` resolve o proprietário através de `workspaces.user_id` e os restantes papéis através de `workspace_members`.
- Na interface Core, `canWrite` é verdadeiro para Owner, Editor e Administrador Global; Viewer não recebe escrita. A gestão de membros/workspace usa `hasOwnerAccess`.
- A migração `20261206180000_enforce_global_admin_and_workspace_roles.sql` converte o papel legado `admin` em leitura equivalente a Viewer e restringe a escrita Core a Owner/Editor.
- A migração `20261208161000_global_admin_owner_equivalent_workspace_access.sql` concede ao Administrador Global acesso operacional equivalente ao Owner, sem o transformar em membro ou titular.
- As migrações `20261212120000_fkt_account_approval_gate.sql` e `20261212130000_fkt_account_approval_storage_helpers.sql` condicionam a leitura/escrita Core à aprovação da conta.
- As tabelas `core_entities`, `core_projects`, `core_subjects` e `core_tasks` têm policies de leitura por `private.workspace_can_read(workspace_id)` e escrita por `private.workspace_can_write(workspace_id)`. As tabelas de relações Core seguem o mesmo princípio.

**Conclusão estática:** o desenho das policies Core consultadas corresponde ao modelo Owner/Editor com escrita e Viewer com leitura, incluindo a excepção do Administrador Global e o gate de aprovação. Isto confirma o desenho nas migrações versionadas; não prova que todas as migrações estejam aplicadas no ambiente remoto nem substitui testes por perfil.

#### Arquivo — incompatibilidade confirmada

- `src/pages/gestao/Arquivo.tsx` consulta `dossiers` por `user_id = auth.uid()`, lista dossiers arquivados e permite restaurar o estado.
- A migração `20260405005736_4a95c829-8b01-439d-a8ed-9a93697fde6b.sql` define a policy `own` de `dossiers` com `user_id = auth.uid()` para todas as operações.
- A migração `20261221170000_fkt_dossier_document_quarantine.sql` mantém o acesso aos metadados de documentos de dossier limitado ao titular, e bloqueia uploads directos no bucket `documentos` através de uma policy que não permite inserções.
- Não foi encontrada, nesta revisão, uma policy de `dossiers` que conceda acesso aos membros do workspace através de `workspace_id`.

**Conclusão:** o Arquivo actual é individual, não partilhado por workspace. Não pode ser apresentado no FKT Escritório Android como arquivo partilhado para Owner/Editor/Viewer sem uma decisão de produto e uma alteração de modelo/autorização. Não alterar agora o código nem as policies: primeiro definir se os dossiers deste fluxo devem continuar pessoais ou passar a pertencer a um workspace.

#### Estado desta validação

- [x] Rever estaticamente a resolução de papéis no cliente.
- [x] Rever as migrações versionadas de autorização Core e identificar as regras Owner/Editor/Viewer e Administrador Global.
- [x] Rever as policies versionadas das tabelas Core de entidades, projectos, assuntos e tarefas.
- [x] Confirmar que o Arquivo web e as policies versionadas de dossiers/documentos usam titularidade individual.
- [ ] Executar testes autenticados com perfis Owner, Editor e Viewer e com utilizadores de outro workspace.
- [ ] Confirmar as policies realmente instaladas no projecto Supabase remoto.
- [ ] Decidir o âmbito de propriedade dos dossiers do Arquivo antes de fechar o contrato Android.
- [ ] Validar separadamente os fluxos de documentos/anexos do Arquivo após definição do modelo.



### 14.12 Bloqueio Core — divergência entre decisão de produto e RLS activa

A consulta read-only ao projecto Supabase FKT confirmou que as tabelas Core têm policies restritivas activas chamadas `core_trial_access_gate` (incluindo Entidades, Projectos, Assuntos, Tarefas e relações). Estas policies chamam `private.workspace_core_access_allowed(workspace_id)`.

A definição actualmente instalada dessa função:
- permite acesso ao Administrador Global;
- permite acesso a workspaces sem perfil de registo;
- permite acesso quando existe algum módulo adicional activo;
- nos restantes workspaces com perfil de registo, exige `trial_expires_at > clock_timestamp()`.

A consulta agregada encontrou dois perfis de registo com data de expiração; nenhum estava expirado no momento da verificação. Isto não elimina o problema: a RLS está preparada para retirar o acesso Core quando a data expirar.

**Conflito confirmado:** esta regra implementa uma expiração de trial, não a decisão de produto aprovada de Core gratuito sem prazo experimental, com bloqueio apenas após 12 meses consecutivos sem actividade. A regra de inactividade ainda não está demonstrada nesta função.

Não foi feita qualquer alteração à base de dados. Este conflito tem de ser resolvido antes de ligar o FKT Escritório ao backend, para evitar que a aplicação móvel herde um bloqueio incompatível com a oferta aprovada.

- [x] Confirmar na Supabase a presença das policies restritivas `core_trial_access_gate`.
- [x] Ler a definição activa de `private.workspace_core_access_allowed`.
- [x] Confirmar que existem perfis com `trial_expires_at` e que nenhum estava expirado na consulta.
- [ ] Corrigir, através de migração versionada e validada, a divergência entre trial por data e gratuitidade Core com bloqueio por inactividade.
- [ ] Confirmar que todas as policies Core deixam de depender da expiração de trial e aplicam a regra comercial aprovada.
- [ ] Definir/validar a regra técnica de actividade e os seus 12 meses de inactividade antes de a implementar.



### 14.13 Alcance do código legado de trial

A revisão da `main` identificou dependências activas e documentação histórica ainda incompatíveis com a oferta Core aprovada:

- `src/components/layout/ProtectedRoute.tsx` consulta `fkt_core_access_status` e bloqueia a navegação quando `allowed = false`, apresentando a mensagem «O período gratuito do FKT Core terminou».
- A migração `20261212020000_fkt_core_trial_access_and_admin_extension.sql` cria o countdown automático de trial, a função de autorização por `trial_expires_at` e RPCs de consulta/prorrogação administrativa.
- A migração `20261214120000_gate_all_core_tables_by_account_and_trial.sql` instala o gate de trial em sete tabelas Core adicionais; na Supabase remota foram também confirmados gates em `core_tasks` e `countdown_events`.
- O teste `supabase/tests/fkt_core_trial_rls_gate_behavior.test.sql` espera explicitamente que a expiração bloqueie leitura/escrita.
- O teste `supabase/tests/fkt_core_all_tables_access_gates.test.sql` exige a presença das policies de trial.
- A migração `20261212150000_align_public_fkt_content_v1.sql` insere uma FAQ pública que anuncia 12 meses de trial e bloqueio, salvo activação de módulo/prorrogação.
- `docs/product/FKT-CORE-FUNCTIONAL-CATALOG.md` e `docs/product/FKT-MODELO-COMERCIAL.md` ainda contêm regras antigas de trial. O README actual e este documento Android já descrevem a decisão mais recente de gratuitidade e bloqueio após 12 meses sem actividade.

**Implicação:** a correcção não é apenas remover uma policy. Exige alinhar RLS, RPC de estado, rota protegida, countdown, administração, testes, FAQ pública e documentação comercial. Não executar a alteração enquanto não estiver definida a unidade de actividade que reinicia o período de 12 meses; essa regra é necessária para implementar o bloqueio sem inventar comportamento.



### 14.14 Critério aprovado para actividade efectiva do FKT Core

**Decisão confirmada pelo utilizador em 23/12/2026:** conta como actividade a utilização efectiva do FKT, incluindo criar ou alterar registos, executar tarefas, carregar evidências e realizar operações funcionais. Um simples início de sessão não conta.

Para implementação, o critério deve ser aplicado a operações funcionais concluídas com sucesso e iniciadas pelo utilizador:
- criação, alteração ou eliminação de registos;
- execução/conclusão de tarefas e checklists;
- carregamento de fotografias, ficheiros ou outras evidências;
- aprovações e outras operações funcionais suportadas pelo módulo.

Não contam, por si só:
- iniciar sessão ou renovar sessão;
- abrir páginas, consultar/listar registos ou navegar;
- heartbeat, actividade automática do browser ou notificações;
- jobs, sincronizações, triggers de manutenção ou actualizações automáticas sem acção funcional do utilizador;
- alterações em contadores/countdowns técnicos que não representem utilização funcional.

A operação só deve renovar a actividade depois de a gravação/execução ser confirmada com sucesso. Uma tentativa falhada não renova o prazo.

#### Implementação — requisito técnico ainda por fechar

A consulta ao schema remoto identificou históricos append-only em vários módulos (por exemplo, `finance_audit_events`, eventos Works, Inspect e Jurídico), mas não existe um registo homogéneo de actividade para todas as operações Core e módulos. `countdown_events` é uma entidade editável e não deve ser usada como prova de actividade.

A implementação deverá criar um registo de actividade por workspace, actualizado apenas por operações qualificadas e confirmadas. A cobertura deve ser explícita por tabela/RPC/Edge Function; não usar um trigger genérico em todas as tabelas, porque isso contaria alterações automáticas e operações técnicas. O actor deve ser validado no servidor e a actualização da actividade deve ocorrer na mesma transacção da operação sempre que possível.

O bloqueio após 12 meses consecutivos deve comparar o instante da última actividade efectiva com o instante actual. A ausência de actividade registada deverá ter tratamento explícito para workspaces antigos, sem presumir datas nem bloquear contas retroactivamente.

- [x] Aprovar a definição funcional de actividade efectiva.
- [x] Excluir login e mera navegação/leitura como actividade.
- [ ] Inventariar operações de escrita efectivamente usadas no Core e nos módulos V1.
- [ ] Definir tabela/estado de actividade, actor, transacção e tratamento de workspaces existentes.
- [ ] Implementar registo de actividade apenas nas operações qualificadas.
- [ ] Substituir o trial por data na RLS/RPC/ProtectedRoute e remover countdown/FAQ/testes obsoletos.
- [ ] Testar renovação, ausência de actividade por 12 meses, operações falhadas, operações automáticas e isolamento entre workspaces.



## 15. Regra de actividade — inventário funcional inicial (23/12/2026)

A definição funcional foi aprovada: conta como actividade a utilização efectiva do FKT através de uma operação funcional iniciada pelo utilizador e concluída com sucesso. Login, renovação de sessão, navegação, leitura/listagem, heartbeat e automações sem acção funcional do utilizador não contam.

### Operações Core que qualificam

A lista abaixo deriva do inventário funcional Core registado neste documento. A qualificação depende de a mutação ter sido efectivamente concluída no servidor.

| Área | Operações que renovam a actividade | Operações que não renovam |
|---|---|---|
| Workspace/equipa | Alterar nome do workspace; convidar membro; reenviar/revogar convite; alterar papel; remover membro | Consultar membros/convites |
| Entidades | Criar, editar ou eliminar entidade | Listar/consultar entidades |
| Projectos | Criar, editar, alterar estado/datas, associar/desassociar entidades ou eliminar projecto | Listar/consultar projectos |
| Assuntos | Criar, editar, alterar tipo/estado/código/datas, alterar relações ou eliminar assunto | Listar/consultar assuntos |
| Tarefas | Criar, editar, atribuir/desatribuir, concluir/reabrir ou eliminar tarefa | Listar/consultar tarefas e agenda |
| FKT Cofre | Criar documento, carregar nova versão e associar documento a um contexto autorizado, quando o fluxo estiver implementado e seguro | Consultar/listar/abrir/descarregar documentos (não renovam actividade por si só) |
| Tesouraria | Criar/alterar contas, compromissos e movimentos; liquidar compromisso; efectuar transferência; gerir capacidades; carregar/substituir documento financeiro | Consultar dados, exportar CSV ou descarregar/visualizar documento |

A matriz é um inventário inicial, não prova que todas as operações estejam disponíveis em todos os perfis nem substitui a validação de cada RPC, Edge Function e policy. Uma operação só conta quando o backend confirma a gravação. Eliminações, alterações de relações e alterações de permissões contam por serem mutações funcionais explícitas do utilizador.

### Instrumentação — requisitos antes da implementação

- O registo tem de ser produzido/validado no servidor, nunca aceite de um timestamp enviado pelo cliente.
- O evento deve identificar o actor autenticado, a operação qualificada e o contexto de conta/workspace aplicável.
- Não usar triggers genéricos em todas as tabelas: podem contar operações internas, cascatas, manutenção e automações que não representam actividade funcional do utilizador.
- Operações compostas devem produzir actividade apenas quando a operação funcional global termina com sucesso; uma falha parcial não pode renovar o prazo.
- O registo deve ser idempotente ou protegido contra duplicação acidental de eventos.
- A data de actividade deve ser derivada do relógio do servidor.
- Não registar payloads, conteúdo de documentos ou dados pessoais desnecessários para calcular a última actividade.

### Decisões ainda necessárias

- A inactividade é calculada ao nível da conta FKT. Qualquer operação funcional qualificada, concluída com sucesso por qualquer membro autorizado em qualquer workspace dessa conta, renova o prazo global de 12 meses. Não existe relógio separado por utilizador ou workspace.
- Definir o comportamento de contas/workspaces existentes sem histórico de actividade fiável e a data de início da contagem.
- Completar a matriz de operações qualificadas dos módulos V1, depois de identificar os respectivos fluxos de escrita reais.

**Estado:** definição funcional aprovada e inventário Core inicial registado. Ainda não foram alterados RLS, RPCs, ProtectedRoute, countdown, políticas, dados ou comportamento de acesso.


### 14.10 Correcção de produto — Arquivo legado e FKT Cofre (23/12/2026)

Decisão confirmada pelo responsável do produto:

- A funcionalidade antiga `/gestao/arquivo` (dossiers arquivados associados ao utilizador) é legado e actualmente não está em uso.
- Não faz parte do Core funcional actual, não deve ser incluída nas aplicações Android e não deve ser reactivada como parte deste trabalho.
- O **FKT Cofre** é o serviço documental transversal do FKT Core; a sua utilização no Escritório web e no Campo Android depende dos fluxos seguros disponíveis, com a mesma identidade documental, workspace, permissões e backend.
- O Cofre não pode ser anunciado como plenamente operacional enquanto o pipeline antimalware e os restantes gates de segurança/integração não estiverem concluídos e validados.

- [x] Distinguir a funcionalidade Arquivo legada do FKT Cofre.
- [x] Excluir o Arquivo legado do âmbito funcional das aplicações Android.
- [x] Registar o FKT Cofre como serviço documental transversal partilhado por Escritório e Campo.
- [ ] Validar e integrar no Android apenas as operações do FKT Cofre efectivamente operacionais e seguras.


### 14.15 Matriz verificável das operações — FKT Core web — inventário de referência (Issue #1101)

**Data:** 27-12-2026
**Estado:** inventário verificável por evidência estática e migrações versionadas; não substitui ensaios autenticados em ambiente remoto.

#### Legenda

- **L** — leitura/listagem autorizada no workspace.
- **E** — edição ou mutação autorizada.
- **O** — apenas o Owner.
- **C** — depende de uma capacidade Finance concedida.
- **GA** — Administrador Global; sem membership de workspace, mas com acesso Owner-equivalente nas regras Core aplicáveis.
- **P** — apenas parcialmente implementado; não anunciar como disponível.
- **X** — negado ou fora de âmbito.
- **—** — operação não aplicável.

Os códigos abaixo aplicam-se ao mesmo workspace seleccionado. Conhecer o ID do workspace ou uma rota não concede acesso. Todas as operações continuam sujeitas à aprovação da conta, ao gate Core de actividade/módulo, à RLS/RPC, ao módulo activo aplicável e à revogação.

| Operação | Owner | Editor | Viewer | Administrador Global | Outro workspace | Evidência técnica |
|---|---|---|---|---|---|---|
| Iniciar sessão / recuperar sessão | L | L | L | L | X | `AuthContext.tsx`; sessão Supabase; RLS/RPC continua responsável pela autorização |
| Listar/seleccionar workspace autorizado | L | L | L | L | X | `workspace_can_read`; membership ou titularidade; não usar o pedido do cliente como autorização |
| Consultar a equipa e convites | L | L | L | L | X | `core-workspace-invitations`; listagem server-managed |
| Convidar membro como Editor/Viewer | O/GA | X | X | O/GA | X | Edge Function `core-workspace-invitations`; operação RPC `manage_core_workspace_admin_operation` |
| Reenviar/revogar convite | O/GA | X | X | O/GA | X | Edge Function `core-workspace-invitations`; convite não acessível por tabela directa |
| Alterar papel/remover membro | O/GA | X | X | O/GA | X | Edge Function; `remove_core_workspace_member`; RPC server-managed |
| Alterar nome do workspace | O | X | X | X | X | Edge Function; configuração restrita ao titular |
| Consultar entidades | L | L | L | L | X | `core_entities`; `private.workspace_can_read(workspace_id)` |
| Criar/editar/eliminar entidade | E | E | X | E | X | `core_entities`; `private.workspace_can_write(workspace_id)` |
| Consultar projectos | L | L | L | L | X | `core_projects`, `core_project_entities`; RLS por workspace |
| Criar/editar/eliminar projecto e relações | E | E | X | E | X | RPC `save_core_project_with_entities`; RLS por workspace |
| Consultar assuntos | L | L | L | L | X | `core_subjects` e tabelas de relações; RLS por workspace |
| Criar/editar/eliminar assunto e relações | E | E | X | E | X | RPC `save_core_subject_with_links_and_dates`; RLS por workspace |
| Consultar tarefas | L | L | L | L | X | `core_tasks`; `private.workspace_can_read(workspace_id)` |
| Criar/editar/atribuir/concluir/reabrir/eliminar tarefa | E | E | X | E | X | `core_tasks`; RPC `fkt_core_task_assignees`; policies `workspace_can_write` |
| Consultar agenda/prazos Core | L | L | L | L | X | `CoreAgendaPage`; tarefas, projectos e assuntos do workspace; a UI não demonstra uma agenda de equipa transversal |
| Consultar Tesouraria | L/C | C | C | C | X | `finance_*`; `private.finance_has_capability(..., 'view_finance')` |
| Gerir contas Finance | E/C | C | X/C | C | X | RPC/policies `manage_accounts`; não é papel genérico do workspace |
| Criar/editar compromissos Finance | E/C | C | X/C | C | X | `manage_items`; policies/RLS em `finance_items` |
| Criar movimentos/transferências/liquidar | E/C | C | X/C | C | X | `manage_transactions`; `fkt_finance_create_transfer`; `fkt_finance_settle_item` |
| Reconciliação/importação Finance | E/C | C | X/C | C | X | `reconcile_transactions`/`manage_imports`; migração `20261215223000`; validar browser antes de anunciar |
| Gerir capacidades/convites Finance | O | X | X | X | X | `fkt_finance_grant_capability/revoke_capability`; `manage_settings`; capacidades independentes dos papéis |
| Consultar documento financeiro | L/C | C | C | C | X | `fkt_finance_document_permissions`; Storage policy; `view_documents`/`manage_documents` |
| Anexar/substituir documento financeiro | E/C | C | X/C | C | X | `fkt_finance_register_document`; Edge/bucket `fkt-finance-documents`; pré-flight aplicável |
| Exportar CSV Finance | L/C | C | C | C | X | UI de Tesouraria; não existe exportação Core comum; validar em browser |
| Consultar Painel Hoje / actividade | L | L | L | L | X | projectores read-only e RLS; #459 continua pendente de validação funcional |
| Consultar pesquisa Core | L | L | L | L | X | RPC `fkt_global_search`; `SECURITY INVOKER` e RLS das fontes; cobertura parcial por módulo |
| Consultar Cofre / documentos vinculados | P | P | P | P | X | fundação em `fkt_document_vault`; owner-read RPCs em service_role/Edge Function |
| Criar versão / carregar documento no Cofre | P | P | P | P | X | quarentena, scan e promoção implementados parcialmente; pipeline/gates ainda não fechados |
| Descarregar/restaurar/documento histórico no Cofre | P | P | P | P | X | integração Owner-only observada em migrations; não é suficiente para anunciar por todos os perfis |
| `/gestao/arquivo` / dossiers arquivados | X | X | X | X | X | legado excluído; `dossiers` pessoal por `user_id`; não confundir com o Cofre |

#### Regras transversais da matriz

1. **Owner, Editor e Viewer** são resolvidos por `workspace_members`, titularidade e `private.workspace_can_read/write`. Legado `admin` é tratado como Viewer.
2. **Administrador Global** recebe leitura/escrita Core Owner-equivalente sem se tornar membro. Gestão sensível, como nome do workspace e capacidades Finance, mantém gates próprios e não é inferida automaticamente.
3. **Utilizador de outro workspace** recebe `X` mesmo que conheça o UUID, URL ou ID de recurso. RLS, RPC e Edge Functions devem rejeitar o pedido.
4. Finance não usa o mesmo modelo que o Core: acesso e escrita dependem das capacidades na tabela privada `finance_member_capabilities`; `manage_settings` é reservado ao Owner.
5. O gate Core actual permite acesso permanente enquanto exista módulo operacional activo. Sem módulo activo, o acesso depende da actividade funcional humana e da reactivação administrativa; login e navegação não renovam actividade.
6. A matriz distingue operação funcional, leitura e estado técnico. Enviar um ficheiro para quarentena não significa que esteja disponível; só o estado `clean`, comprovado por scan e promoção, pode ser anunciado como documento utilizável.

#### Estado por operação

- **Implementado com evidência RLS/RPC versionada:** workspace/Core básico, entidades, projectos, assuntos, tarefas e Tesouraria/Finance.
- **Implementado mas não aceite para anúncio Android:** Pesquisa parcial, painel Hoje, agenda transversal, documentos financeiros até validação browser e módulos especializados.
- **Parcial/documentado:** actividade, Cofre, pesquisa, notificações e entregáveis por domínio.
- **Excluído:** `/gestao/arquivo`, dossiers pessoais legados, CRM/analytics legados, facturação fiscal, Base de Conhecimento/IA, OCR/voz e APIs/webhooks transversais.

#### Critérios de saída desta matriz

- [ ] Executar testes autenticados positivos e negativos para Owner, Editor, Viewer, Administrador Global e utilizador de outro workspace.
- [ ] Confirmar no projecto Supabase a aplicação efectiva das migrations citadas e das policies remotas.
- [ ] Corrigir qualquer divergência entre UI, RPC/Edge Function e RLS antes de marcar uma operação como disponível.
- [ ] Fechar testes PGlite/pgTAP de isolamento, role, módulo activo, gate Core e revogação.
- [ ] Validar cada operação Finance em browser, incluindo capacidades individuais e documentos.
- [ ] Validar os gates Cofre aplicáveis — quarantine, scanner, promoção, download/SHA-256, retenção e revogação — antes de incluir o Cofre na matriz operacional.
- [ ] Classificar cada módulo especializado por operação; não anunciar funcionalidades apenas porque uma rota, migration ou Edge Function existe no repositório.


## Regra normativa actual do FKT Core — 23/12/2026

A regra de trial descrita nas secções históricas acima foi substituída:

- O FKT Core é gratuito permanentemente; não existe trial nem expiração 12 meses após onboarding.
- **Enquanto existir pelo menos um módulo operacional activo no workspace, o Core mantém-se acessível**, mesmo sem actividade funcional durante 12 meses ou mais.
- Só quando não existir qualquer módulo operacional activo se aplica o bloqueio após 12 meses consecutivos sem uma operação funcional iniciada por utilizador e concluída com sucesso.
- Login, navegação, leitura e automações sem acção funcional humana não contam.
- A activação de um módulo não é registada como actividade humana; a sua presença activa constitui uma condição autónoma de acesso ao Core.
- A reactivação de um workspace bloqueado é exclusiva do Administrador Global, com motivo obrigatório e auditoria.
- A data da última actividade funcional humana e a data da reactivação administrativa são guardadas separadamente. A reactivação estabelece uma nova referência temporal para o período de inactividade, mas não é registada como actividade do utilizador.

### Estado da implementação — 23/12/2026

- A fundação de actividade e os triggers explícitos dos módulos estão na `main`; o cenário de resolução de workspace em Inspect tem teste funcional pgTAP.
- A migration `20261223200000_fkt_core_activity_replaces_trial_gate.sql` substitui a função de acesso usada pelas policies pela regra de actividade, retira o countdown de trial e as RPCs de prorrogação.
- A migration `20261223203000_rename_core_activity_access_policies.sql` elimina a nomenclatura interna de trial nas policies Core.
- A Administração Global passa a listar workspaces bloqueados e a permitir reactivação auditada.
- CI `51376676094` e Supabase Database Tests `51376672225` passaram integralmente, incluindo pgTAP e as verificações de concorrência do workflow.
- A migration não foi aplicada à Supabase de produção. O FKT Campo só pode assumir a regra depois da validação e aplicação controlada em produção.

---

## 15. Distribuição Android — decisão de canal (27-12-2026)

- A única APK a distribuir é a do **FKT Campo**. O FKT Escritório continua web/desktop.
- Canal inicial: **site oficial FKT**, como único ponto público de descoberta e download. O alojamento técnico dos ficheiros será integrado no próprio site.
- A distribuição inicial será directa, fora da Google Play. Não anunciar presença na Play Store.
- O artefacto debug/POC do workflow 52126628930 é apenas para avaliação técnica, expira em 03-01-2027 e não deve ser promovido a release.
- Cada release pública terá APK assinada, versão, data, requisitos mínimos, changelog e SHA-256 publicados.
- A chave de assinatura deve ser criada e guardada fora do repositório; o workflow recebe-a exclusivamente por GitHub Actions Secrets. Nunca colocar keystore, passwords ou chave privada no Git.
- A página pública só muda para «descarregar FKT Campo» quando existir uma release assinada e o teste de instalação/actualização/integridade estiver concluído.
- O Play Protect não é critério de distribuição nesta fase; não há publicação na Google Play.

**Bloqueio actual:** não existe ainda evidência de keystore de release nem dos GitHub Secrets de assinatura. Sem esses elementos não é possível gerar uma APK assinada para distribuição. A APK debug actual continua identificada como não destinada a produção.


## 16. Decisão de distribuição e instalação — 27-12-2026

### Canal único
- O site oficial FKT é o único ponto público de descoberta e download das aplicações.
- Não distribuir através da Google Play, Microsoft Store, Mac App Store ou lojas Linux nesta fase.
- Os ficheiros podem usar armazenamento técnico de suporte, mas o utilizador inicia e conclui o download a partir do site FKT; não expor páginas de terceiros como canal alternativo.
- Cada versão publicada deve apresentar versão, data, sistemas suportados, requisitos, notas de versão e hash SHA-256.

### FKT Campo — Android
- Produzir APK de release assinada, distinta da POC/debug.
- Criar e guardar a keystore fora do repositório; disponibilizar os segredos apenas ao workflow de build, nunca no Git.
- Validar instalação, actualização e integridade num dispositivo Android real.
- O artefacto debug/POC do workflow 52126628930 expira em 03-01-2027 e não é uma versão pública.

### FKT Escritório — Desktop
- Produzir instaladores para Windows, macOS e Linux a partir da aplicação React existente.
- Avaliar Tauri como empacotador inicial, privilegiando reutilização e baixo peso; não reescrever a aplicação.
- Gerar artefactos por sistema operativo e validar arranque, autenticação, navegação Core, sessão e logout.
- Assinatura/notarização pode ter requisitos próprios por sistema operativo. Uma limitação num sistema não deve bloquear os restantes; não anunciar um sistema sem artefacto e validação.

### Limites
- Ambas as aplicações usam a mesma conta, workspace, permissões, backend e dados.
- Não criar bases de dados, identidade ou sincronização paralelas.
- Não prometer modo offline novo nesta entrega.
- Não tornar a publicação dependente de lojas de aplicações nem de diagnóstico específico do Play Protect.

**Estado técnico confirmado:** o package.json tem build dedicado build:campo, mas não apresenta dependências/scripts de empacotamento desktop. Não foi ainda implementado nem validado qualquer instalador Windows, macOS ou Linux.


## 17. Estado real das builds Desktop e Campo — 27/12/2026

Esta secção prevalece sobre notas históricas anteriores que indiquem que não existem instaladores Desktop ou que a assinatura Android ainda não foi configurada.

### FKT Escritório Desktop — execução CI 52167003209

- Windows: job concluído com sucesso; artefacto `fkt-escritorio-windows` publicado (7 474 028 bytes).
- Linux: job concluído com sucesso; artefacto `fkt-escritorio-linux` publicado (91 243 844 bytes).
- macOS: job ainda em fila na última verificação; não existe artefacto macOS nesta execução.
- Os dois artefactos disponíveis expiram em 26/01/2027.
- A página pública FKT apresenta ligações para a execução e identifica os artefactos por sistema operativo.
- **Limite:** build CI concluída não equivale a teste de instalação, arranque, autenticação, navegação e encerramento em computadores reais. As builds são apenas para avaliação e não estão aprovadas como distribuição de produção.

### FKT Campo Android

- A keystore local foi criada e os quatro GitHub Actions Secrets de assinatura foram configurados.
- O workflow `.github/workflows/android-release.yml` ainda não produziu uma APK release assinada validada. As execuções observadas continuam a falhar sem jobs identificáveis na API.
- A APK debug/POC do workflow 52126628930 continua a ser a única APK comprovadamente gerada e instalada pelo utilizador; expira em 03/01/2027 e não é para produção.

### Comunicação pública

- A página inicial, a página «Como funciona», a página «Novidades», a FAQ pública e o manual identificam as builds Desktop como temporárias e não validadas em equipamento real.
- A APK Campo permanece identificada como experimental/debug.
- O site FKT é o ponto público de descoberta. Nesta fase, os botões encaminham para os artefactos temporários do GitHub Actions; a distribuição permanente alojada no site continua pendente.
- Não anunciar macOS nem APK Campo de produção enquanto não existirem artefactos e validação correspondentes.


---

## 18. Estado actual das aplicações instaláveis — 30-12-2026

Esta secção substitui as decisões e estados históricos das secções 15 a 17 sempre que exista conflito. Os registos anteriores mantêm-se como histórico, não como estado actual.

### FKT Campo — Android

- Release publicada: [`campo-v1.0.0`](https://github.com/hubrollbox/fact-knowledge-tool/releases/tag/campo-v1.0.0).
- APK: [`fkt-campo-android-release.apk`](https://github.com/hubrollbox/fact-knowledge-tool/releases/download/campo-v1.0.0/fkt-campo-android-release.apk).
- Hash: [`fkt-campo-android-release.apk.sha256`](https://github.com/hubrollbox/fact-knowledge-tool/releases/download/campo-v1.0.0/fkt-campo-android-release.apk.sha256).
- A instalação e o arranque inicial foram confirmados pelo utilizador num dispositivo Android. A validação funcional completa e a actualização entre versões continuam por concluir.

### FKT Escritório — Windows, macOS e Linux

- Release publicada: [`desktop-evaluation`](https://github.com/hubrollbox/fact-knowledge-tool/releases/tag/desktop-evaluation).
- Windows: [`fkt-escritorio-windows.zip`](https://github.com/hubrollbox/fact-knowledge-tool/releases/download/desktop-evaluation/fkt-escritorio-windows.zip).
- macOS: [`fkt-escritorio-macos.zip`](https://github.com/hubrollbox/fact-knowledge-tool/releases/download/desktop-evaluation/fkt-escritorio-macos.zip).
- Linux: [`fkt-escritorio-linux.zip`](https://github.com/hubrollbox/fact-knowledge-tool/releases/download/desktop-evaluation/fkt-escritorio-linux.zip).
- Manifesto de integridade: [`FKT-ESCRITORIO-SHA256SUMS.txt`](https://github.com/hubrollbox/fact-knowledge-tool/releases/download/desktop-evaluation/FKT-ESCRITORIO-SHA256SUMS.txt).
- O arranque do build Desktop encaminha directamente para `/login`; as páginas institucionais públicas não são incluídas no build instalado. A instalação e o arranque inicial em Windows foram confirmados pelo utilizador. Os pacotes macOS/Linux estão publicados, mas a instalação nesses sistemas não está confirmada.

### Página pública de transferências

A página oficial é [`/downloads`](https://v0-fact-knowledge-tool.vercel.app/downloads). Os links directos da página apontam para os artefactos acima e para os respectivos ficheiros de checksum. Os ficheiros são alojados nas releases GitHub, não directamente no domínio FKT.

### Limites que se mantêm

- Os pacotes continuam identificados como versões de avaliação.
- A validação funcional completa, o processo de actualização e a instalação nos três sistemas Desktop não estão confirmados.
- A assinatura/notarização Desktop não está confirmada.
- Não existe modo offline geral novo anunciado por estas alterações.
- A existência de artefactos publicados não equivale a aprovação para utilização com dados reais ou confidenciais.
