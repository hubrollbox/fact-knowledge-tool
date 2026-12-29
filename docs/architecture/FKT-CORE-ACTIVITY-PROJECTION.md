# FKT Core — contrato de actividade transversal

**Estado:** proposta técnica baseada em auditoria read-only de 03/12/2026  
**Repositório:** `hubrollbox/fact-knowledge-tool`  
**Supabase:** projecto único FKT  
**Não constitui:** migração executável, autorização de alteração remota ou declaração de cobertura funcional.

## 1. Objectivo

Disponibilizar no Core uma leitura cronológica transversal de acontecimentos relevantes dos módulos activos, preservando os históricos originais de cada domínio.

A timeline é uma **projecção de leitura**, não uma nova fonte de verdade. Os módulos continuam responsáveis pelos seus registos, regras de negócio, validação, retenção e auditoria especializada.

## 2. Estado físico observado

A auditoria ao catálogo PostgreSQL identificou famílias de eventos/histórico em:

- **Works:** execução, medições, orçamentos e histórico geral;
- **Inspect:** acessos, atribuições, resultados, estados, alterações de submissões, versões HACCP, lotes, monitorização, higienização, não conformidades e recepções;
- **Lex:** actos processuais e conclusões;
- **Core/serviços:** auditoria administrativa global e eventos de tickets de suporte.

Os contratos não são homogéneos. Exemplos de diferenças observadas:

| Conceito | Exemplos existentes |
|---|---|
| Actor | `actor_id`, `actor_user_id`, `created_by` |
| Instante | `occurred_at`, `event_at`, `ocorrido_em`, `created_at` |
| Alterações | `payload`, `previous_value`, `new_value`, `dados_anteriores`, `dados_novos` |
| Contexto | `workspace_id`, `inspect_organisation_id` e referências a entidades-pai |

As tabelas de eventos consultadas têm RLS activa e privilégios de leitura autenticada controlados. Os privilégios de tabela não concedem escrita directa a utilizadores autenticados nos registos de eventos consultados. Algumas tabelas têm triggers explícitos de imutabilidade; outras dependem de funções/fluxos controlados e de ausência de privilégios directos de DML. A imutabilidade deve ser confirmada por tabela e não inferida apenas pelo sufixo `_events`.

`countdown_events` é uma entidade operacional editável (inclui operações de INSERT/UPDATE/DELETE) e não deve ser classificada como histórico imutável.

## 3. Princípios obrigatórios

1. **Fonte original preservada:** nenhum evento de domínio é movido, apagado ou substituído pela projecção Core.
2. **Proveniência:** cada linha apresentada deve permitir identificar módulo, tabela/fonte, identificador do evento original e entidade a que respeita.
3. **Autorização na origem:** a projecção nunca pode revelar um evento que o utilizador não poderia consultar na origem. A autorização não pode depender apenas da interface.
4. **Workspace explícito:** toda a leitura é limitada ao workspace activo e validada por RLS; a escolha de workspace não é, por si só, autorização.
5. **Semântica preservada:** não converter estados específicos de um módulo num estado universal que altere o seu significado.
6. **Dados mínimos:** não copiar payloads completos, notas privadas, dados pessoais ou conteúdo de evidências quando bastar um resumo e uma referência autorizada.
7. **Ordenação honesta:** distinguir instante do acontecimento, instante do documento e instante de registo quando a fonte os disponibilizar. Não inventar datas ausentes.
8. **Cobertura explícita:** cada módulo declara quais os tipos de evento que publica na timeline; ausência de eventos não significa ausência de actividade.
9. **Idempotência:** a ingestão/projecção deve evitar duplicados e permitir reconciliação com o evento de origem.
10. **Append-only na projecção:** utilizadores finais não podem editar nem apagar acontecimentos projectados.

## 4. Contrato lógico proposto

Cada acontecimento apresentado deve ter, no mínimo, os seguintes conceitos lógicos:

- workspace de autorização;
- módulo de origem;
- tipo de entidade e identificador da entidade;
- tipo de acontecimento;
- identificador e tabela do evento de origem;
- actor, quando conhecido;
- instante do acontecimento, quando conhecido;
- resumo curto e não ambíguo;
- referência de navegação para o registo original;
- metadados mínimos necessários à apresentação.

Os nomes físicos, tipos, constraints, FKs, estratégia de sincronização e política de retenção ficam por fechar após o mapeamento de cada fonte. Não criar já uma tabela genérica nem triggers em massa.

## 5. Estratégia de integração

### Fase A — inventário por módulo

Para cada fonte, documentar:

- tabela e evento de origem;
- entidade e workspace associados;
- actor e timestamp;
- semântica dos tipos de evento;
- RLS, grants, triggers e funções que escrevem;
- rota de navegação para o registo;
- presença de dados sensíveis;
- testes de isolamento e de imutabilidade.

### Fase B — adaptadores de leitura

Criar adaptadores explícitos por módulo, com consultas sujeitas às permissões existentes. Normalizar apenas os campos de apresentação. Não usar uma função SECURITY DEFINER para contornar RLS.

### Fase C — projecção Core

Só depois de demonstrada a autorização de cada fonte, decidir se a leitura é feita por vista/RPC segura ou por uma tabela de projecção. A escolha depende da necessidade de ordenação, desempenho, retenção e actualização; não é assumida antecipadamente.

### Fase D — interface

Apresentar filtros por módulo, entidade, actor e período apenas quando esses dados existirem. Cada linha deve abrir o registo de origem e indicar claramente o módulo.

## 6. Relação com tarefas Core

A tabela `core_tasks` é uma entidade operacional transversal, não um histórico.

Auditoria física de 03/12/2026:

- RLS activa com quatro policies por workspace;
- `authenticated` tem SELECT e DELETE ao nível da tabela e privilégios de INSERT/UPDATE apenas nas colunas previstas;
- `anon` não tem privilégios;
- não existe coluna de responsável atribuído;
- não existe trigger de histórico;
- `workspace_members` contém `user_id`, papel e timestamps, sem nome público de apresentação;
- não foi encontrada uma tabela pública de perfis de utilizador.

**Decisão:** manter os grants actuais. A evolução de tarefas deve acrescentar atribuição validada ao mesmo workspace e alimentar o contrato de actividade aprovado, sem criar um histórico de tarefas separado que duplique a timeline universal.

A interface de atribuição exige uma decisão de privacidade e apresentação dos membros. Não expor emails nem inventar nomes a partir de UUIDs.

## 7. Fora de âmbito

- Substituir históricos de Works, Inspect ou Lex;
- unificar regras de negócio ou estados específicos;
- indexar conteúdo binário de documentos;
- dar acesso a entidades de outro workspace;
- transformar todos os registos de domínio em tarefas Core;
- activar módulos ou alterar as suas políticas de acesso;
- aplicar migrações na Supabase de produção nesta fase.

## 8. Critérios para aprovação de implementação

- [ ] Inventário completo e revisto das fontes dos módulos que entram no primeiro lançamento;
- [ ] Matriz de autorização por fonte e por papel;
- [ ] Testes negativos de isolamento entre workspaces;
- [ ] Testes de ausência de acesso a eventos sem permissão na origem;
- [ ] Proveniência e navegação para cada linha;
- [ ] Idempotência e reconciliação demonstradas;
- [ ] Dados pessoais e payloads minimizados;
- [ ] Contrato físico aprovado antes de criar migrações;
- [ ] CI verde;
- [ ] Reconciliação com a única Supabase FKT, sem aplicação remota não autorizada.

## 9. Estado

**Auditoria inicial concluída.** A heterogeneidade dos eventos está confirmada; a arquitectura física da projecção ainda não está aprovada. A implementação deve avançar módulo a módulo, começando pelos domínios necessários ao dashboard de lançamento.

## 10. Pré-condições para atribuição de tarefas

> **Nota de supersessão — modelo de papéis (13-12-2026):** o bloco de auditoria abaixo é uma fotografia histórica de 03/12/2026. A referência a `owner/admin/editor/viewer` e às permissões de `admin` descreve o estado observado nessa data, não o modelo vigente. A issue #576 define o Administrador Global separado do workspace e, no workspace, apenas Owner, Editor e Viewer; memberships `admin` legadas não conferem autoridade. Desde a PR #606, `private.workspace_has_owner_access(uuid)` concede ao Administrador Global equivalência operacional ao Owner sem membership nem alteração da titularidade. As conclusões históricas abaixo não devem ser usadas como matriz actual de autorização.

A auditoria adicional de 03/12/2026 confirmou:

- `workspace_members` tem chave única (`workspace_id`, `user_id`) e papéis `owner`, `admin`, `editor`, `viewer`;
- a política SELECT de `workspace_members` permite ao utilizador consultar a própria membership ou ao proprietário gerir/consultar as memberships do workspace; não permite actualmente que qualquer editor/admin consulte a lista completa;
- `private.workspace_can_write(workspace_id)` considera elegíveis para escrita `owner`, `admin` e `editor`;
- `private.workspace_can_manage_members(workspace_id)` está limitada ao proprietário;
- os metadados públicos de utilizador observados em `auth.users.raw_user_meta_data` contêm apenas chaves técnicas e email verificado; não foi encontrado um nome de apresentação fiável.

Por isso, a atribuição não deve ser implementada apenas com uma coluna UUID e um selector improvisado. A solução precisa de resolver explicitamente:

1. quais os papéis autorizados a atribuir tarefas e a que papéis podem atribuir;
2. como o cliente autorizado obtém a lista de membros sem expor emails ou dados pessoais desnecessários;
3. como é apresentado cada membro (nome de equipa ou designação definida pelo próprio workspace), sem depender de emails nem de UUIDs visíveis;
4. o que acontece às tarefas atribuídas quando um membro é removido ou passa a `viewer`;
5. como a validação é garantida na base de dados, incluindo concorrência com alterações de membership.

Uma eventual FK composta (`workspace_id`, `assigned_to`) para `workspace_members(workspace_id,user_id)` pode garantir pertença ao workspace, mas **não garante por si só** que o membro tenha um papel elegível. A validação de papel e o comportamento perante remoção/rebaixamento exigem constraints/triggers ou RPC transaccional devidamente testada. Não escolher a implementação física antes de fechar estes casos.

**Estado:** atribuição de tarefas bloqueada por decisão de modelo de membros/privacidade; não há alteração SQL nem de interface nesta fase.


## 11. Contrato do painel operacional transversal

A leitura do código confirmou que `src/pages/CoreDashboard.tsx` apresenta actualmente apenas `CountdownWidgetsBoard` e `CorePlanner`. As contagens decrescentes são marcos configuráveis, não tarefas nem pendências operacionais.

### Fontes já existentes

| Módulo | Fonte | Dados operacionais | Limites de autorização / integração |
|---|---|---|---|
| Works | `obras_acoes` | responsável, prazo, estado, prioridade | RLS por workspace; histórico e validação de responsável por triggers |
| Lex | `juridico_prazos` + `juridico_processos` | data limite, estado, responsável, processo | RLS por workspace; estados `pendente`, `cumprido`, `perdido` |
| Inspect | `inspect_monitoring_tasks` | agendamento, limite, estado, conclusão | membership/role por estabelecimento; staff só vê controlos atribuídos |
| Inspect | `inspect_nonconformities` | severidade, estado, prazo | leitura limitada a manager e HACCP responsible |

### Efeitos laterais a evitar

- `useFilaAcoes()` chama `sincronizar_alertas_obras_acoes` durante a consulta da fila. Não reutilizar este hook no dashboard Core como adaptador de leitura.
- A página Inspect Monitoring chama `inspect_generate_monitoring_tasks` para gerar tarefas. O dashboard Core não deve executar este RPC ao carregar.
- `usePrazosUrgentes()` depende da RLS para limitar o workspace; o adaptador Core deve ainda filtrar explicitamente o workspace activo.

### Regras do painel

1. Read-only sobre as fontes de domínio; sem RPCs de geração, sincronização ou escrita no carregamento.
2. Consultar apenas módulos activos no workspace actual.
3. Cada adaptador mantém RLS da fonte; nunca usar SERVICE ROLE nem SECURITY DEFINER para contornar autorização.
4. Distinguir sem resultados, sem acesso e erro de consulta; não representar falta de acesso como zero pendências.
5. Preservar os estados de origem. Classificações comuns como atrasado/hoje/próximo são apenas etiquetas derivadas de prazo e estado.
6. Cada linha contém proveniência, identificador, resumo mínimo e rota autorizada para o registo original.
7. Não converter acções Works, prazos Lex ou tarefas Inspect em `core_tasks`.
8. Não mostrar não conformidades Inspect a papéis que não têm acesso na origem.

O contrato e os critérios de teste estão detalhados na issue #459.

## 12. Revisão de privilégios de workspace_members

Consulta read-only à Supabase oficial em 03/12/2026 confirmou que `workspace_members` tem RLS activa e policies destinadas apenas a `authenticated`, mas o ACL efectivo concede a `anon` SELECT, INSERT, UPDATE, DELETE e TRUNCATE; `authenticated` também tem TRUNCATE. A política SELECT existente não inclui `anon`.

As políticas RLS continuam a limitar operações normais de linhas. Não foi demonstrado acesso anónimo a registos através da API, pelo que não se deve declarar que os dados estão publicamente legíveis. Contudo, `TRUNCATE` não é protegido por RLS e o ACL é mais amplo do que o necessário para os fluxos observados.

A issue #461 regista a revisão de least privilege. Antes de qualquer migração, é necessário rever a origem dos grants e os privilégios por omissão, sem alterações globais ao schema. Não executar TRUNCATE nem alterar produção durante esta auditoria.


## 13. Âmbito real dos privilégios anónimos — auditoria alargada

A auditoria read-only de 03/12/2026 foi alargada a todas as tabelas e vistas do schema `public`:

- `anon` tem privilégios de escrita (INSERT/UPDATE/DELETE) e privilégios estruturais (REFERENCES/TRIGGER/TRUNCATE) em 43 tabelas; tem SELECT em 44 relações.
- As 43 tabelas com grants de escrita têm RLS activa. A matriz de políticas não encontrou políticas de escrita para `anon`; as únicas políticas explicitamente destinadas a `anon` no schema são SELECT de FAQ publicada e INSERT de pedidos de acesso ao piloto.
- A 44.ª relação com SELECT é a vista `user_oauth_credentials_safe`. Está marcada `security_invoker=true`, projecta o segredo como máscara e lê a tabela base `user_oauth_credentials`, cuja RLS só tem políticas para `authenticated` e para o próprio utilizador. Não foi demonstrada leitura de credenciais por `anon`; a vista deve, ainda assim, manter grants mínimos e testes de regressão.
- A consulta ao catálogo encontrou apenas uma função executável por `anon` no schema público: `fkt_support_set_updated_at()`, função trigger sem parâmetros e não SECURITY DEFINER; não foi encontrado RPC SECURITY DEFINER executável por `anon` na consulta realizada.
- Os privilégios por omissão de `postgres` no schema public já não concedem privilégios a `anon`/PUBLIC. Os privilégios por omissão de `supabase_admin` continuam amplos (tabelas, sequências e EXECUTE em funções). A sessão de migração observada é `postgres` e não é membro de `supabase_admin`; não se deve presumir que uma migração normal pode alterar os defaults desse papel.

### Decisão de segurança

Não fazer um `REVOKE ALL ON ALL TABLES IN SCHEMA public` indiscriminado: existem dois fluxos anónimos intencionais (FAQ publicada e submissão de pedido de piloto) e uma vista de credenciais que exige revisão própria. A correcção deve partir de uma matriz allowlist explícita, preservar apenas os grants públicos necessários, remover privilégios estruturais de papéis de cliente e acrescentar testes globais de regressão. A origem dos ACLs de cada objecto deve ser confirmada antes de gerar a migração.

**Conclusão:** existe excesso de privilégios directos de tabela para `anon`, mas não foi demonstrada exposição de linhas privadas via RLS/PostgREST. A prioridade é reduzir a superfície de privilégios e impedir regressões, sem desactivar fluxos públicos legítimos.


### Privilégios estruturais de authenticated e sequências

A mesma contagem de grants mostrou que `authenticated` tem `TRUNCATE` em 54 tabelas e `REFERENCES`/`TRIGGER` em 55. Estes privilégios não são necessários para as operações normais do cliente e devem ser avaliados para remoção, preservando grants DML específicos e grants por coluna.

Foi também encontrado `USAGE`, `SELECT` e `UPDATE` para `anon` na sequência `fkt_support_ticket_ref_seq`. A tabela `fkt_support_tickets` só concede INSERT/SELECT/UPDATE a `authenticated`, e a policy de criação exige `created_by = auth.uid()`; logo, o grant anónimo da sequência não corresponde ao fluxo de criação público observado. Confirmar dependências antes de o revogar.


## Regra de elegibilidade do Core por actividade — decisão de produto (23/12/2026)

Esta regra é distinta da timeline transversal descrita neste documento. A timeline é uma projecção de leitura; não é fonte de verdade para calcular elegibilidade nem deve ser usada como contador de actividade.

- A actividade relevante é uma operação funcional iniciada por um utilizador e concluída com sucesso.
- Login, navegação, leitura e automações sem acção funcional humana ficam excluídos.
- O período é móvel: 12 meses consecutivos desde a última operação funcional elegível, mas só se aplica quando não existir qualquer módulo operacional activo no workspace.
- A existência de pelo menos um módulo operacional activo mantém o Core acessível, mesmo sem operações funcionais durante 12 meses ou mais, porque todos os módulos dependem do Core.
- A cobertura tem de incluir operações Core e operações funcionais dos módulos que contam para a actividade global do workspace, sem duplicar eventos nem tratar eventos de sistema como actividade humana.
- O registo do contador tem de ser transaccional com a operação funcional ou ser produzido por um mecanismo idempotente que só confirme sucesso depois da operação de origem concluir.
- Não criar triggers genéricos em massa sobre todas as tabelas com `workspace_id`. O inventário existente demonstra fontes heterogéneas e inclui tabelas de auditoria, eventos automáticos, preferências e administração; uma trigger indiscriminada contaria ruído e operações administrativas.
- Só um workspace sem módulos operacionais activos pode ser bloqueado por inactividade. A reactivação de um workspace bloqueado é exclusiva do Administrador Global, com motivo obrigatório e auditoria. A data de reactivação deve ser guardada separadamente da última actividade funcional humana e servir como nova referência temporal para o ciclo de inactividade, sem ser apresentada como actividade do utilizador.

A implementação exige um inventário explícito das operações elegíveis por domínio e a instrumentação dos respectivos pontos de escrita. Esta secção não autoriza alterações à Supabase de produção.


### Limite de validação autenticada — Inspect (23/12/2026)

A migration fundacional `20261128182654_fkt_inspect_foundation.sql` declara explicitamente as tabelas Inspect como deny-by-default até à fase que instalar os GRANTs e policies RLS revistos. Por isso, a presença de triggers de actividade nas tabelas Inspect e um teste de resolução de workspace em contexto privilegiado **não demonstram** que exista hoje um percurso de escrita permitido ao papel `authenticated`. Não conceder INSERT/UPDATE apenas para satisfazer a bateria de elegibilidade. A validação autenticada de Inspect fica pendente até o módulo receber o seu modelo de permissões operacional, com testes próprios de isolamento.


## Nota de implementação — painel operacional do Core (29-12-2026)

O dashboard Core já dispõe de cards com indicadores operacionais agregados de módulos, implementados em `src/components/dashboard/ActiveModuleDashboardCards.tsx`. Estes cards fazem consultas de leitura às fontes dos módulos e apresentam estados de carregamento, erro ou falta de acesso sem converter falhas em valores zero.

Esta implementação **não equivale à timeline transversal de eventos** descrita neste documento. Não demonstra ingestão comum, normalização de eventos, cobertura integral dos módulos ou proveniência de cada evento numa cronologia única. A proposta de timeline e os respectivos critérios continuam separados e não devem ser considerados concluídos por causa dos cards operacionais.
