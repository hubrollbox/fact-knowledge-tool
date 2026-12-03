# FKT Compliance — modelo de dados e contratos do MVP

**Estado:** proposta técnica F0 para revisão; não é DDL aprovado nem conteúdo jurídico validado.  
**Âmbito:** RGPD e Lei n.º 58/2019, sem activação do módulo.  
**Issue:** [#433](https://github.com/hubrollbox/fact-knowledge-tool/issues/433).

## 1. Princípios de desenho

1. O workspace é a fronteira de isolamento dos registos operacionais da organização.
2. O módulo reutiliza a identidade, o workspace, os membros e os papéis do FKT Core; não cria contas, workspaces ou autenticação paralelos.
3. As fontes, versões normativas, obrigações e requisitos de referência são conteúdo global, separado dos dados privados de cada workspace.
4. Uma fonte, obrigação, requisito ou interpretação só pode ser apresentado como validado quando existir estado, versão, autor/revisor e data de validação documentados.
5. A avaliação é humana. O sistema guarda a decisão e o fundamento; não decide aplicabilidade, licitude, conformidade ou notificação.
6. A ausência de evidência nunca equivale a conformidade.
7. As alterações a avaliações, decisões e emissões relevantes são aditivas e rastreáveis. Não se sobrescreve silenciosamente o histórico.
8. Nenhum dado pessoal real de titulares deve ser necessário para manter o inventário de tratamentos. O módulo regista categorias e operações, não cópias de processos de titulares.
9. O primeiro MVP não implementa portal multi-cliente de consultoras nem integra evidências originadas noutros módulos. A futura partilha de evidências depende de um contrato comum do Core e de autorização explícita na origem.

## 2. Modelo lógico proposto

Os nomes são identificadores de desenho; a aprovação final depende da revisão do ERD, do Core e dos testes. O modelo distingue o catálogo normativo global dos registos privados de cada workspace.

### 2.1 Dados de cada workspace

| Entidade proposta | Conteúdo e responsabilidade |
|---|---|
| `compliance_profiles` | Contexto institucional da organização e papel no tratamento, contactos institucionais, representante e contacto do EPD quando aplicável. A cardinalidade por workspace permanece por decidir; não assumir já uma relação 1:1. |
| `compliance_treatments` | Registo de cada actividade de tratamento: designação, finalidade, categorias de titulares e dados, destinatários, transferências, conservação e descrição geral das medidas de segurança. |
| `compliance_treatment_revisions` | Snapshot imutável de cada versão do registo de tratamento, com autor, data e motivo da alteração. |
| `compliance_controls` | Medidas e práticas definidas pela organização, com responsável e estado operacional. Não confundir com texto legal. |
| `compliance_requirement_controls` | Relação entre uma versão de requisito do catálogo global e um controlo do workspace. Permite vários controlos por requisito e reutilização de um controlo em vários requisitos, sem copiar o texto normativo. |
| `compliance_assessments` | Avaliação humana de uma relação requisito–controlo, com referência à versão exacta do requisito, âmbito, avaliador, data e fundamento. |
| `compliance_evidence` | Metadados de documentos/registos de suporte, ligação ao controlo ou avaliação, autoria, data, tipo e referência privada ao objecto. O contrato de Storage e autorização tem de ser validado antes do DDL. |
| `compliance_gaps` | Lacuna identificada numa avaliação, com descrição e prioridade fundamentada. |
| `compliance_actions` | Acção de tratamento da lacuna, responsável, prazo, estado e evidência de resolução. |
| `compliance_action_events` | Histórico append-only de atribuições, alterações de estado, conclusão e verificação. |
| `compliance_assessment_events` | Histórico append-only das decisões e alterações de avaliação, incluindo valores anteriores e novos, autor, data e motivo. |
| `compliance_exports` | Registo da exportação emitida: âmbito, data, autor, versão dos registos/fontes incluídos, checksum e referência ao objecto privado. |

Não incluir incidentes, pedidos de titulares ou AIPD na primeira fatia funcional do MVP. O Product Brief coloca estes fluxos numa fase posterior (F4); a issue #433 deve usar a mesma delimitação.

### 2.2 Catálogo normativo global

| Entidade proposta | Conteúdo e responsabilidade |
|---|---|
| `compliance_normative_sources` | Identificação da fonte oficial: instrumento, autoridade, jurisdição e URL oficial. |
| `compliance_source_versions` | Versão temporal da fonte, datas de publicação/entrada em vigor/cessação quando confirmadas, identificador oficial e estado de revisão. |
| `compliance_obligations` | Obrigação/dever identificado na fonte e versão exactas, com referência ao artigo/alínea e classificação da natureza da fonte. |
| `compliance_requirements` | Formulação operacional e verificável que traduz uma obrigação; distingue texto legal, orientação, interpretação profissional e política interna. |
| `compliance_requirement_versions` | Texto e âmbito temporal de cada versão do requisito, com estado draft/reviewed/retired e registo da revisão competente. |

O catálogo global não recebe conteúdo jurídico inferido automaticamente. A publicação deve ser uma operação controlada pelo Administrador Global, com revisão profissional identificada. Os workspaces apenas consultam versões publicadas; não alteram a biblioteca global.

### 2.3 Relações conceptuais obrigatórias

A cadeia de referência é:

`fonte normativa → versão da fonte → obrigação → requisito versionado`

A cadeia operacional de cada workspace é:

`requisito versionado → relação requisito–controlo → evidência → avaliação/gap → decisão → acção → verificação → histórico`

Uma obrigação pode originar vários requisitos; um requisito pode ser suportado por vários controlos; um controlo pode contribuir para vários requisitos e ter várias evidências. As relações entre catálogo global e dados privados devem ser explícitas, versionadas e protegidas por workspace. A cardinalidade física e as chaves exactas serão fechadas no ERD antes do DDL.

## 3. Registo de actividades de tratamento — campos a cobrir

O artigo 30.º, n.º 1, do RGPD identifica, para o registo do responsável pelo tratamento, os seguintes grupos de informação:

- responsável, responsáveis conjuntos, representante e encarregado da protecção de dados, quando aplicável;
- finalidades do tratamento;
- categorias de titulares e categorias de dados pessoais;
- categorias de destinatários;
- transferências para países terceiros ou organizações internacionais e garantias aplicáveis, quando existam;
- prazos previstos para apagamento, quando possível;
- descrição geral das medidas técnicas e organizativas de segurança, quando possível.

O artigo 30.º, n.º 2, prevê um registo próprio do subcontratante, incluindo categorias de tratamentos efectuados por conta de cada responsável, transferências e descrição geral das medidas de segurança. O desenho deve suportar ambos os papéis sem presumir que os campos são idênticos.

**Decisão de modelação proposta:** manter o papel da organização explícito e separar campos próprios do responsável e do subcontratante. Listas de categorias e destinatários podem ser normalizadas em tabelas-filhas se a exportação e a pesquisa o justificarem; não guardar estruturas livres sem validação de formato.

A análise da excepção do artigo 30.º, n.º 5, deve ser registada com fundamento, autor e data. Não automatizar a excepção por número de trabalhadores.

## 4. Estados: separar aplicabilidade de avaliação

O conjunto inicial do Product Brief mistura aplicabilidade e conformidade. Para evitar estados contraditórios, a proposta separa dois eixos:

**Aplicabilidade**
- `pending` — ainda não avaliada;
- `applicable` — aplicável, com fundamento;
- `not_applicable` — não aplicável, com fundamento obrigatório.

**Avaliação do controlo/requisito**
- `not_assessed` — ainda sem avaliação;
- `not_verified` — não verificado;
- `conformant` — conforme, com fundamento e evidência considerada;
- `partially_conformant` — parcialmente conforme, com lacuna identificada;
- `non_conformant` — não conforme, com lacuna identificada.

A avaliação não pode ser marcada como conforme se a aplicabilidade estiver pendente ou se o requisito tiver sido considerado não aplicável. Uma alteração de aplicabilidade ou de avaliação cria novo evento; não elimina a decisão anterior.

## 5. Integridade e isolamento

Todas as tabelas operacionais privadas devem incluir `workspace_id`, mesmo quando a relação possa ser inferida. O catálogo normativo global é a excepção e não deve receber `workspace_id`. O desenho físico deverá:

- criar `UNIQUE (id, workspace_id)` nas entidades-pai privadas;
- usar FKs compostas `(parent_id, workspace_id)` nas entidades-filhas privadas;
- garantir que a relação requisito–controlo associa uma versão global publicada a um controlo do mesmo workspace;
- impedir que uma evidência, avaliação, lacuna ou acção aponte para registos de outro workspace;
- impedir alteração de `workspace_id` após criação;
- activar RLS em todas as tabelas expostas;
- revogar privilégios por defeito e conceder apenas operações necessárias;
- negar escrita directa nas tabelas de histórico e snapshots;
- usar RPCs transaccionais específicas para transições sensíveis;
- validar no servidor a identidade com `auth.uid()`, papel no workspace e módulo activo;
- não usar `user_metadata` como fonte de autorização.

Matriz candidata a validar com o modelo Core:

| Papel Core | Consultar | Criar/editar rascunhos | Avaliar/decidir | Publicar catálogo global |
|---|---:|---:|---:|---:|
| owner | Sim | Sim | Sim | Não |
| admin | Sim | Sim | Sim, se autorizado no workspace | Não |
| editor | Sim | Sim | A confirmar na política final | Não |
| viewer | Sim | Não | Não | Não |
| Administrador Global | Apenas operações globais de gestão | Não altera dados privados do workspace por defeito | Não decide pelo cliente | Sim, após revisão profissional |

A tabela é proposta, não autorização concedida. O papel Core e o papel funcional de responsável de privacidade/avaliador podem ter de ser separados. A matriz final deve ser testada com JWTs reais.

## 6. Evidências, tarefas e histórico

- `core_tasks` já é uma tabela transversal com workspace, prazo, prioridade, estado e referência opcional a registo de módulo. Pode ser reutilizada para tarefas simples, mas não substitui `compliance_actions` nem o histórico imutável das decisões.
- Não foi demonstrado um serviço documental transversal com políticas adequadas a entidades Compliance. Antes de criar um serviço próprio do módulo, avaliar se o Core deve receber/estender um contrato comum de evidências utilizável pelos vários módulos. Não duplicar serviços Core sem essa decisão.
- Até existir contrato comum aprovado, o desenho de evidências deve prever metadados do domínio Compliance e Storage privado, com caminho validado contra workspace e registo.
- Não guardar URLs públicas ou URLs assinadas permanentes na BD.
- A leitura do objecto deve revalidar autorização em cada pedido; conhecer o caminho não confere acesso.
- A exportação deve ser reconstruível a partir de snapshots/versionamentos e guardar checksum, data e âmbito.
- A remoção de uma evidência não deve apagar a existência histórica da referência; deve produzir um evento e respeitar a política de retenção aprovada.

## 7. Activação e publicação

Compliance mantém-se fora da activação normal e da demonstração. A activação futura exige:
- slug aceite pela constraint física sem o tornar seleccionável pelo utilizador comum;
- RPC exclusiva do Administrador Global, com verificação server-side;
- registo append-only da activação e idempotência;
- interface na Consola de Administração Global;
- testes de recusa para owner/admin/editor/viewer e utilizador não autenticado;
- rota protegida por módulo activo;
- FAQ operacional publicada apenas quando os fluxos correspondentes estiverem disponíveis.

Não fazer deploy nem alterar a Supabase remota sem autorização específica.

## 8. Testes obrigatórios antes de abrir o módulo

1. Workspace A não lê, altera, associa nem descarrega dados de B.
2. Um utilizador autenticado sem membership não acede ao workspace.
3. Viewer não escreve nem executa RPCs de decisão.
4. Editor não consegue alterar histórico, snapshots ou catálogo global.
5. Alterar um ID de pai para entidade de outro workspace é recusado por FK/RLS.
6. Uma avaliação sem fundamento ou autor é recusada.
7. `not_applicable` exige fundamento.
8. `conformant` não é aceite com aplicabilidade pendente.
9. Nova avaliação preserva a anterior.
10. Revogação de membership impede acesso em pedidos subsequentes.
11. Storage recusa acesso por caminho conhecido sem autorização.
12. Utilizador comum não activa Compliance nem publica fontes/requisitos globais.

## 9. Conteúdo normativo e portas de validação

Fontes oficiais de partida:
- [RGPD — Regulamento (UE) 2016/679, EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=pt), em particular artigo 30.º.
- [Lei n.º 58/2019, Diário da República](https://diariodarepublica.pt/dr/detalhe/lei/58-2019-123815982).
- [CNPD](https://www.cnpd.pt/).
- [EDPB](https://www.edpb.europa.eu/).

O texto oficial do artigo 30.º do RGPD identifica os elementos do registo de actividades. A selecção de requisitos operacionais, a interpretação da Lei n.º 58/2019, as excepções e os critérios de avaliação carecem de revisão profissional. A publicação de uma fonte oficial não valida automaticamente a interpretação ou o conteúdo derivado.

## 10. Decisões ainda por fechar

- Se owner/admin/editor têm o mesmo poder de avaliação ou se existe papel funcional próprio de responsável de privacidade.
- Se o primeiro MVP permite um ou vários perfis/entidades jurídicas dentro do mesmo workspace; não fixar cardinalidade 1:1 antes desta decisão.
- Quais os campos adicionais de contacto e representação a recolher, minimizando dados pessoais.
- Política de retenção/arquivo/eliminação de evidências e exportações.
- Se a primeira exportação será PDF, XLSX ou ambos; não escolher biblioteca/formatos antes de verificar a infraestrutura existente.
- Quem fará a revisão profissional do catálogo e como será registada a competência/revisão.
- O contrato comum de evidências do Core: reutilizar, estender ou criar o mínimo necessário, sem duplicação prematura.

**Estado:** proposta de arquitectura para discussão técnica. Ainda não existe DDL, interface operacional, catálogo normativo validado, testes de domínio ou autorização de activação.


## 11. Auditoria física do Core — 03/12/2026

**Fonte:** consultas read-only ao catálogo PostgreSQL, policies, constraints, grants, funções privadas e buckets da única Supabase FKT. Esta secção descreve o estado observado nessa data; não é autorização de alteração remota.

### 11.1 Workspaces e membros

- `workspaces` contém `id`, `user_id`, `modulo`, `name` e timestamps.
- `workspace_members` contém `workspace_id`, `user_id`, `role` e timestamps. A unicidade é `(workspace_id,user_id)`; a constraint de papel aceita `owner`, `admin`, `editor` e `viewer`.
- Ambas as tabelas têm RLS activa. `private.workspace_can_read(uuid)` considera membro quem tem papel no workspace. `private.workspace_can_write(uuid)` autoriza owner/admin/editor. `private.workspace_can_manage_members(uuid)` delega actualmente em `private.workspace_is_owner(uuid)`.
- O papel funcional de avaliador de Compliance não existe neste contrato Core observado. A matriz de autorização do módulo não deve ser inferida apenas do papel Core.

### 11.2 Activação

- `workspace_modules` tem RLS activa e policies de escrita condicionadas por `private.can_manage_workspace_module(uuid,text)`.
- A constraint `workspace_modules_slug_check` aceita `juridico`, `canil`, `dev`, `obras`, `inspect` e `perito`; não aceita `compliance`.
- A função privada `can_manage_workspace_module` autoriza `obras` directamente e condiciona `juridico`, `canil`, `dev` e `inspect` a claims de Demo/workspace. Não autoriza `compliance`.
- A função `private.is_fkt_global_admin()` consulta `public.fkt_global_admins` usando `auth.uid()`.
- Consequência: o slug conhecido no catálogo e a aceitação de `compliance` nos metadados de suporte não significam que o módulo possa ser activado. A activação deve permanecer bloqueada para utilizadores comuns. Uma futura operação do Administrador Global terá de ser concebida e testada separadamente.

### 11.3 Tarefas

- `core_tasks` contém `workspace_id`, título, descrição, prazo, prioridade, estado, autor e referência opcional a módulo/registo.
- RLS está activa. As policies prevêem leitura por `workspace_can_read`, escrita por `workspace_can_write` e autoria `created_by = auth.uid()` na inserção.
- A verificação efectiva de privilégios para `authenticated` devolveu: SELECT = permitido; DELETE = permitido; INSERT = negado; UPDATE = negado. A existência de policies INSERT/UPDATE não concede, por si só, o privilégio SQL necessário.
- Não reutilizar `core_tasks` como histórico de avaliação, decisão ou acção imutável. A eventual reutilização para tarefas operacionais exige primeiro rever o contrato de grants e o fluxo de escrita, sem o alargar automaticamente no âmbito de Compliance.

### 11.4 Documentos e Storage

Buckets privados observados:
- `documentos`;
- `fkt-perito-evidence`;
- `fkt-support-attachments`;
- `inspect-evidencias`;
- `obras-acoes-anexos`;
- `obras-documentos`;
- `obras-fotos`.

Não foi observado um bucket genérico de evidências por workspace. As policies de `documentos` incluem caminhos legados por utilizador e caminhos Lex associados a `juridico_processos`; os outros buckets estão ligados a entidades e regras específicas de Perito, suporte, Inspect ou Works. Nenhum constitui, sem alterações e testes, um contrato transversal de evidências adequado ao Compliance.

**Decisão em aberto:** antes do DDL, escolher entre (a) criar/estender um contrato comum de evidências do Core, com autorização por registo e workspace, ou (b) implementar o mínimo privado de Compliance, documentando desde logo o contrato para futura generalização. Não reutilizar buckets de outros módulos por conveniência.

### 11.5 Consequências para o modelo Compliance

1. Reutilizar identidade, workspace e membership Core; não criar contas ou workspaces paralelos.
2. Manter tabelas próprias para tratamentos, revisões, avaliações, lacunas, acções e respectivos eventos.
3. Separar o papel funcional de avaliador da autorização genérica de escrita do workspace, caso a política de produto o exija.
4. Não assumir que `core_tasks` permite INSERT/UPDATE directos para `authenticated`; os privilégios observados negam essas operações.
5. Não usar `documentos` nem buckets específicos de outros módulos como armazenamento de evidências Compliance.
6. Manter Compliance fora da constraint e do helper de activação normal até existir o fluxo exclusivo de Administrador Global, com auditoria append-only e testes negativos.

**Estado:** auditoria física inicial concluída; as decisões de papel funcional, cardinalidade de perfis, retenção e contrato de evidências permanecem abertas. Não foi criado DDL nem executada qualquer escrita na Supabase.
