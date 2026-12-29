# FKT Compliance — modelo de dados e contratos do MVP

**Estado:** arquitectura F0 aprovada para avançar para F1 local/CI; este documento não é DDL aprovado nem conteúdo jurídico validado.  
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

| Entidade de desenho | Conteúdo e responsabilidade |
|---|---|
| `compliance_profiles` | Identidade e contexto institucional da organização, com contactos estritamente necessários. Decisão F0 aprovada: um perfil organizacional principal por workspace (1:1), com `UNIQUE (workspace_id)`. O perfil não fixa um papel jurídico único para toda a organização. |
| `compliance_treatments` | Registo de cada actividade/operação: designação, finalidade, papel da organização nessa operação (`controller`, `processor` ou outro papel validado), categorias de titulares e dados, destinatários/controladores, transferências, conservação e descrição geral das medidas de segurança. O papel é definido por tratamento, porque a mesma organização pode actuar em papéis diferentes em operações distintas. |
| `compliance_treatment_revisions` | Snapshot imutável de cada versão do registo de tratamento, com autor, data e motivo da alteração. |
| `compliance_controls` | Medidas e práticas definidas pela organização, com responsável e estado operacional. Não confundir com texto legal. |
| `compliance_treatment_controls` | Relação explícita entre actividades de tratamento e controlos aplicados, sempre dentro do mesmo workspace. |
| `compliance_requirement_controls` | Relação entre uma versão de requisito do catálogo global e um controlo do workspace. Permite vários controlos por requisito e reutilização de um controlo em vários requisitos, sem copiar o texto normativo. |
| `compliance_requirement_applicability` (entidade lógica a fechar em F1) | Decisão de aplicabilidade por workspace e versão exacta do requisito, com fundamento, autor, data e histórico; não altera o catálogo global. |
| `compliance_assessments` | Avaliação humana de uma relação requisito–controlo, com referência à versão exacta do requisito, âmbito, avaliador, data e fundamento. |
| `compliance_evidence` | Registo de contexto/classificação da evidência no domínio Compliance, com autoria, data e referência à identidade documental canónica do Cofre (`fkt_documents`) e à versão exacta consultada (`fkt_document_versions`), ambas com `workspace_id`. Não duplica nome, MIME, tamanho, checksum, Storage path nem ciclo de vida do ficheiro. As ligações a controlos, avaliações e acções permanecem tipadas nas tabelas próprias. |
| `compliance_gaps` | Lacuna identificada numa avaliação, com descrição e prioridade fundamentada. |
| `compliance_actions` | Acção de tratamento da lacuna, responsável, prazo, estado e evidência de resolução. |
| `compliance_action_events` | Histórico append-only de atribuições, alterações de estado, conclusão e verificação. |
| `compliance_assessment_events` | Histórico append-only das decisões e alterações de avaliação, incluindo valores anteriores e novos, autor, data e motivo. |
| `compliance_evaluator_assignments` | Estado actual da atribuição/revogação da capacidade funcional de avaliador a um membro do workspace; não deriva do papel Core. |
| `compliance_evaluator_events` | Histórico append-only de atribuições, revogações e utilizações relevantes da capacidade de avaliador. |
| `compliance_control_evidence` | Ligação tipada entre evidências e controlos do mesmo workspace. |
| `compliance_assessment_evidence` | Ligação tipada entre evidências e avaliações do mesmo workspace. |
| `compliance_action_evidence` | Ligação tipada entre evidências e acções do mesmo workspace. |
| `compliance_exports` | Registo da exportação emitida: âmbito, data, autor, snapshot/manifesto versionado e referência ao documento/versão gerados no Cofre. O manifesto preserva os itens incluídos sem FK polimórfica; não cria armazenamento paralelo. |

Não incluir incidentes, pedidos de titulares ou AIPD na primeira fatia funcional do MVP. O Product Brief coloca estes fluxos numa fase posterior (F4); a issue #433 deve usar a mesma delimitação.



### 2.4 Integração documental com o FKT Cofre — decisão reconciliada em 29/12/2026

O FKT Core é o proprietário da identidade documental, versões, eventos, bytes e ciclo de vida através de `private.fkt_documents`, `private.fkt_document_versions` e `private.fkt_document_events`. Compliance não cria bucket, objecto documental, scanner, versionamento ou serviço de leitura/descarga paralelo.

Cada registo `compliance_evidence` aponta para o documento canónico e para a versão exacta considerada na avaliação, usando FKs compostas que incluem `workspace_id`. A versão exacta é necessária para que uma substituição posterior do documento não altere retroactivamente a evidência que fundamentou uma avaliação. As tabelas `compliance_control_evidence`, `compliance_assessment_evidence` e `compliance_action_evidence` continuam a representar relações tipadas do domínio; não usar `entity_type/entity_id` polimórfico.

A autorização é conjunta: o adaptador valida membership, workspace, módulo activo, papel/capacidade e alvo Compliance; o Cofre valida acesso documental e estado de segurança. Nenhum dos dois controlos substitui o outro. Acesso a Editor/Viewer não se presume: depende de operações do Cofre e da matriz de permissões aprovada. Exportações emitidas devem também usar o Cofre como armazenamento canónico, com associação tipada ao registo de exportação.

Esta decisão alinha o modelo lógico com `docs/architecture/fkt-core-document-vault.md` e substitui a decisão anterior de armazenamento dedicado. Não autoriza DDL, bucket, publicação, activação ou uso de dados reais.

### 2.2 Catálogo normativo global

#### Contrato de versionamento e publicação — F1

O catálogo separa o ciclo de vida da fonte, da sua versão, da obrigação e da versão operacional do requisito. A publicação de um requisito não publica automaticamente todas as interpretações ou obrigações relacionadas.

**Estados da versão do requisito:**
- `draft`: editável; não visível como requisito aplicável aos workspaces nem seleccionável para avaliações.
- `in_review`: submetida a revisão; alterações ao conteúdo exigem devolução a `draft`.
- `published`: conteúdo imutável, com revisor identificado, instante de revisão, publicador e instante de publicação. Só esta versão pode ser associada a avaliações novas.
- `withdrawn`: retirada para novas associações; mantém-se consultável no histórico e continua ligada às avaliações anteriores.

Transições permitidas: `draft → in_review → draft` (devolução fundamentada), `in_review → published`, `published → withdrawn`. Não existe transição de `published` para `draft` nem edição in-place. Uma correcção cria uma nova versão em `draft`, com referência explícita à versão substituída; não reescreve avaliações nem snapshots anteriores. Uma versão retirada não é apagada.

**Dados mínimos por versão do requisito:**
- identificador estável do requisito e número sequencial da versão;
- texto operacional, âmbito, jurisdição e população/actividade a que se destina;
- referência à obrigação e à versão exacta da fonte, incluindo disposição/artigo;
- classificação do conteúdo: transcrição oficial, orientação oficial, interpretação profissional ou regra interna;
- estado, autor e data de criação; motivo de cada submissão/devolução/retirada;
- revisor profissional identificado, entidade/qualificação relevante declarada, data e fundamento da revisão;
- publicador global e instante de publicação;
- início/fim de vigência apenas quando sustentados pela fonte; datas de publicação no FKT são campos distintos das datas legais;
- referência à versão anterior substituída, quando aplicável.

**Portas obrigatórias antes de publicar:**
1. Fonte e versão verificadas em fonte oficial, com URL, identificador e disposição exacta.
2. Datas legais de publicação, entrada em vigor e cessação confirmadas ou explicitamente desconhecidas; nunca inferidas.
3. Texto e âmbito revistos por profissional qualificado e identificado. O sistema não atribui qualificações nem certifica a revisão.
4. Distinção explícita entre texto oficial e formulação operacional/interpretação.
5. Revisor e publicador registados separadamente. A publicação é operação do Administrador Global após revisão; o Administrador Global não substitui o revisor profissional.
6. Registo append-only da submissão, revisão, publicação, devolução e retirada, com actor, timestamp do servidor e motivo.
7. Testes provam que utilizadores de workspace, incluindo Owner/Admin/Editor, não publicam nem alteram o catálogo global.

A aplicabilidade é uma decisão do workspace, não uma propriedade global do requisito. Deve ficar ligada ao requisito e à versão exacta considerada, com estado `pending`, `applicable` ou `not_applicable`; os dois últimos exigem fundamento, autor e data. Uma nova versão publicada não altera automaticamente decisões de aplicabilidade nem avaliações anteriores: cria uma revisão pendente para decisão humana. A estrutura física dessa decisão deve ser uma entidade própria com `workspace_id` e FKs compostas para a versão global e workspace, ou uma solução equivalente explicitamente aprovada no ERD; não guardar aplicabilidade como campo mutável do catálogo global.

A avaliação e a relação requisito–controlo devem também referenciar a versão exacta publicada. Uma versão retirada pode continuar a ser consultada em avaliações históricas, mas não pode ser escolhida para uma avaliação nova. Se a obrigação/fonte deixar de vigorar, isso não apaga o histórico: a fonte e o requisito são retirados/versionados e o impacto é revisto pelo workspace.


| Entidade proposta | Conteúdo e responsabilidade |
|---|---|
| `compliance_normative_sources` | Identificação da fonte oficial: instrumento, autoridade, jurisdição e URL oficial. |
| `compliance_source_versions` | Versão temporal da fonte, datas de publicação/entrada em vigor/cessação quando confirmadas, identificador oficial e estado de revisão. |
| `compliance_obligations` | Obrigação/dever identificado na fonte e versão exactas, com referência ao artigo/alínea e classificação da natureza da fonte. |
| `compliance_requirements` | Formulação operacional e verificável que traduz uma obrigação; distingue texto legal, orientação, interpretação profissional e política interna. |
| `compliance_requirement_versions` | Texto e âmbito temporal imutáveis de cada versão do requisito, com estado draft/in_review/published/withdrawn, referência à versão da fonte e obrigação exactas, proveniência, revisão profissional e publicação auditadas. |

O catálogo global não recebe conteúdo jurídico inferido automaticamente. A publicação deve ser uma operação controlada pelo Administrador Global, com revisão profissional identificada. Os workspaces apenas consultam versões publicadas; não alteram a biblioteca global.

### 2.3 Relações conceptuais obrigatórias

A cadeia de referência é:

`fonte normativa → versão da fonte → obrigação → requisito versionado`

A cadeia operacional de cada workspace é:

`versão publicada do requisito → decisão de aplicabilidade do workspace → relação requisito–controlo → evidência → avaliação/gap → decisão → acção → verificação → histórico`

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

**Decisão de modelação para F1:** o papel da organização é registado em cada actividade de tratamento, não no perfil global. O modelo deve distinguir os elementos do registo do responsável (artigo 30.º, n.º 1) dos elementos do registo do subcontratante (artigo 30.º, n.º 2), com campos condicionais ao papel. A estrutura física de categorias, destinatários, transferências e medidas será fechada no dicionário F1, após revisão profissional; não guardar estruturas livres sem validação.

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
- garantir que aplicabilidade, relação requisito–controlo e avaliação apontam para a mesma versão exacta do requisito e para o mesmo workspace;
- impedir avaliações novas contra versões em rascunho, em revisão ou retiradas; permitir leitura histórica de avaliações contra versões entretanto retiradas;
- impedir que uma evidência, avaliação, lacuna ou acção aponte para registos de outro workspace;
- impedir alteração de `workspace_id` após criação;
- activar RLS em todas as tabelas expostas;
- revogar privilégios por defeito e conceder apenas operações necessárias;
- negar escrita directa nas tabelas de histórico e snapshots;
- usar RPCs transaccionais específicas para transições sensíveis;
- validar no servidor a identidade com `auth.uid()`, papel no workspace e módulo activo;
- ao remover um membro, revogar a capacidade de avaliador e registar o evento antes de terminar a membership; uma nova membership não pode reactivar automaticamente uma atribuição antiga;
- não usar `user_metadata` como fonte de autorização.

### Contrato relacional físico — versão, aplicabilidade e avaliação

O contrato físico fica fixado da seguinte forma, sem criar um segundo modelo lógico:

1. `compliance_requirement_controls` inclui `requirement_version_id` e tem chave candidata `UNIQUE (id, workspace_id, requirement_version_id)`. A FK para `compliance_controls` é composta por `(control_id, workspace_id)`. A criação exige que a versão esteja publicada naquele instante, verificado por RPC/trigger transaccional.
2. `compliance_requirement_applicability` é append-only: cada decisão é uma linha com `decision_number` sequencial, `workspace_id`, `requirement_version_id`, estado e fundamento. Chaves únicas `(id, workspace_id, requirement_version_id)` e `(workspace_id, requirement_version_id, decision_number)`. Não existe coluna `is_current` mutável; a decisão actual é a de maior número, atribuído sob serialização transaccional.
3. `compliance_assessments` inclui `workspace_id`, `requirement_version_id`, `requirement_control_id` e `applicability_decision_id`. Duas FKs compostas obrigatórias:
   - `(requirement_control_id, workspace_id, requirement_version_id)` → relação requisito–controlo;
   - `(applicability_decision_id, workspace_id, requirement_version_id)` → decisão de aplicabilidade.
   Assim, a base de dados impede que uma avaliação combine workspaces ou versões diferentes.
4. A RPC de avaliação verifica membership actual, módulo activo, atribuição activa de avaliador, versão actualmente publicada e decisão de aplicabilidade mais recente. Só `applicable` permite estado `conformant`; `pending` e `not_applicable` bloqueiam essa conclusão. A avaliação conserva a decisão exacta que a fundamentou.
5. A decisão inicial `pending` é materializada de forma preguiçosa no primeiro acesso de cada workspace à nova versão publicada. A RPC cria-a de forma idempotente e transaccional com `decision_number = 1`; a chave única `(workspace_id, requirement_version_id, decision_number)` protege contra concorrência. Até existir essa decisão inicial, qualquer avaliação fica bloqueada. Não é necessário percorrer todos os workspaces durante a publicação.
6. Retirar uma versão bloqueia novas relações e avaliações, mas não apaga relações, decisões ou avaliações históricas. Uma versão nova exige nova decisão de aplicabilidade; não copia a decisão anterior.

As FKs garantem igualdade de workspace/versão, mas não substituem validação de estado temporal (publicada/retirada, decisão mais recente, módulo activo ou capacidade). Essas regras são obrigatoriamente aplicadas por RPC/trigger no servidor e cobertas por testes negativos. O catálogo global não recebe `workspace_id`.

Matriz de autorização funcional aprovada para o desenho F1:

| Papel Core | Consultar | Criar/editar rascunhos | Avaliar/decidir | Publicar catálogo global |
|---|---:|---:|---:|---:|
| owner | Sim | Sim | Apenas se tiver capacidade de avaliador atribuída explicitamente | Não |
| admin | Sim | Sim | Apenas se tiver capacidade de avaliador atribuída explicitamente | Não |
| editor | Sim | Sim | Apenas se tiver capacidade de avaliador atribuída explicitamente | Não |
| viewer | Sim | Não | Não | Não |
| Administrador Global | Apenas operações globais de gestão | Não altera dados privados do workspace por defeito | Não decide pelo cliente | Sim, após revisão profissional |

A capacidade de avaliador é sempre uma atribuição funcional explícita, independente do papel Core. Owner ou Editor não a recebem automaticamente. A atribuição não certifica competência profissional. A implementação e revogação devem ser testadas com JWTs reais.

## 6. Evidências, tarefas e histórico

- `core_tasks` já é uma tabela transversal com workspace, prazo, prioridade, estado e referência opcional a registo de módulo. Pode ser reutilizada para tarefas simples, mas não substitui `compliance_actions` nem o histórico imutável das decisões.
- O FKT Cofre é o proprietário da identidade documental, versões, eventos, bytes e ciclo de vida. Compliance não cria bucket, Storage path, scanner, versionamento, serviço de leitura/descarga ou política documental paralela.
- Cada `compliance_evidence` referencia o documento canónico e a versão exacta em `private.fkt_documents` e `private.fkt_document_versions`, com integridade composta por `workspace_id`. O domínio Compliance mantém apenas classificação/contexto e relações tipadas com controlos, avaliações e acções.
- A autorização é conjunta: Compliance valida membership, workspace, módulo activo, papel/capacidade e alvo; o Cofre valida acesso documental e estado de segurança. Acesso de Editor/Viewer não se presume e depende da matriz efectiva do Cofre.
- A leitura, listagem, associação e exportação revalidam autorização em cada operação. Conhecer um identificador documental não confere acesso.
- Substituir um documento no Cofre não altera a versão histórica referenciada por uma evidência já usada numa avaliação.
- Exportações de Compliance são documentos do Cofre, associados ao registo `compliance_exports` e à versão exacta emitida. O manifesto preserva o âmbito e os itens incluídos.
- Retirada/arquivo de uma evidência no domínio Compliance não apaga o documento nem o histórico do Cofre; deve manter a referência histórica e respeitar a política de retenção aplicável.
- Formatos, limites, inspecção antimalware, retenção e permissões são gates do Cofre/F1b; não os reimplementar em Compliance nem declarar capacidades sem prova.

## 7. Activação e publicação

Compliance mantém-se fora da activação normal e da demonstração. A activação futura exige:
- slug aceite pela constraint física sem o tornar seleccionável pelo utilizador comum;
- RPC exclusiva do Administrador Global, com verificação server-side;
- registo append-only da activação e idempotência;
- interface na Consola de Administração Global;
- testes de recusa para owner/editor/viewer e utilizador não autenticado;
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

## 10. Decisões F0 aprovadas e questões técnicas F1

- **Aprovado:** perfil organizacional principal 1:1 por workspace no MVP.
- **Aprovado:** capacidade de avaliador atribuída explicitamente; nunca inferida do papel Core.
- **Aprovado:** evidências referenciam documentos e versões do FKT Cofre; Compliance não possui armazenamento documental próprio.
- **Aprovado:** histórico append-only e snapshots/versionamento das decisões.
- **Aprovado:** sem prazos universais nem eliminação automática no MVP inicial; política por categoria obrigatória antes de dados reais/piloto.
- **Aprovado:** catálogo normativo global separado da revisão jurídica profissional.
- **F1 por fechar:** campos físicos mínimos do perfil e dos tratamentos, exportação inicial e implementação/revogação da capacidade de avaliador. O contrato de ficheiros é do Cofre e está acompanhado em #524; faltam validar adaptador e permissões efectivas.

**Estado actualizado em 05/12/2026:** a arquitectura F0 está aprovada. A `main` contém uma migração candidata F1 para perfil organizacional e registo de actividades de tratamento, testes pgTAP correspondentes e uma interface React para esses dois fluxos, incluindo histórico de revisões e exportação CSV. A migração está identificada como local/CI e não foi confirmada como aplicada à Supabase remota. A interface depende dessa migração. Não estão demonstrados catálogo normativo validado, requisitos/controlos/avaliações/acções operacionais, evidências/Storage F1b, nem validação integrada de segurança. Não existe autorização de activação ou de piloto com dados reais. A migração de suporte FAQ/tickets, por si só, não constitui implementação do módulo.


## 11. ERD conceptual e contrato de relações — F0 aprovado para detalhamento F1

Este desenho é lógico/conceptual. Não define tipos SQL, nomes finais de constraints, índices ou migrações. A cardinalidade do perfil principal 1:1 é decisão F0 aprovada. A decisão antiga de armazenamento privado dedicado foi substituída em 29/12/2026 pela integração com o FKT Cofre; o adaptador e os testes continuam por fechar antes do DDL.

### 11.1 Diagrama

```mermaid
erDiagram
  WORKSPACES ||--|| COMPLIANCE_PROFILES : "perfil principal MVP"
  WORKSPACES ||--o{ COMPLIANCE_TREATMENTS : owns
  COMPLIANCE_TREATMENTS ||--o{ COMPLIANCE_TREATMENT_REVISIONS : versions
  WORKSPACES ||--o{ COMPLIANCE_CONTROLS : owns
  COMPLIANCE_TREATMENTS ||--o{ COMPLIANCE_TREATMENT_CONTROLS : maps
  COMPLIANCE_CONTROLS ||--o{ COMPLIANCE_TREATMENT_CONTROLS : maps

  COMPLIANCE_NORMATIVE_SOURCES ||--o{ COMPLIANCE_SOURCE_VERSIONS : versions
  COMPLIANCE_SOURCE_VERSIONS ||--o{ COMPLIANCE_OBLIGATIONS : contains
  COMPLIANCE_OBLIGATIONS ||--o{ COMPLIANCE_REQUIREMENTS : operationalizes
  COMPLIANCE_REQUIREMENTS ||--o{ COMPLIANCE_REQUIREMENT_VERSIONS : versions

  COMPLIANCE_REQUIREMENT_VERSIONS ||--o{ COMPLIANCE_REQUIREMENT_CONTROLS : maps
  COMPLIANCE_CONTROLS ||--o{ COMPLIANCE_REQUIREMENT_CONTROLS : maps
  COMPLIANCE_REQUIREMENT_CONTROLS ||--o{ COMPLIANCE_ASSESSMENTS : assessed
  COMPLIANCE_ASSESSMENTS ||--o{ COMPLIANCE_ASSESSMENT_EVENTS : history
  WORKSPACES ||--o{ COMPLIANCE_EVALUATOR_ASSIGNMENTS : grants
  WORKSPACE_MEMBERS ||--o{ COMPLIANCE_EVALUATOR_ASSIGNMENTS : member
  COMPLIANCE_EVALUATOR_ASSIGNMENTS ||--o{ COMPLIANCE_EVALUATOR_EVENTS : history
  COMPLIANCE_ASSESSMENTS ||--o{ COMPLIANCE_GAPS : identifies
  COMPLIANCE_GAPS ||--o{ COMPLIANCE_ACTIONS : addressed_by
  COMPLIANCE_ACTIONS ||--o{ COMPLIANCE_ACTION_EVENTS : history

  COMPLIANCE_CONTROLS ||--o{ COMPLIANCE_CONTROL_EVIDENCE : supported_by
  COMPLIANCE_EVIDENCE ||--o{ COMPLIANCE_CONTROL_EVIDENCE : linked
  COMPLIANCE_ASSESSMENTS ||--o{ COMPLIANCE_ASSESSMENT_EVIDENCE : supported_by
  COMPLIANCE_EVIDENCE ||--o{ COMPLIANCE_ASSESSMENT_EVIDENCE : linked
  COMPLIANCE_ACTIONS ||--o{ COMPLIANCE_ACTION_EVIDENCE : resolved_by
  COMPLIANCE_EVIDENCE ||--o{ COMPLIANCE_ACTION_EVIDENCE : linked

  WORKSPACES ||--o{ COMPLIANCE_EXPORTS : owns
```

O diagrama representa relações conceptuais. `compliance_evaluator_assignments` liga um workspace a um membro existente em `workspace_members`; a migração de origem define `UNIQUE (workspace_id, user_id)`, permitindo uma FK composta para impedir atribuições a não-membros. A presença dessa constraint e o contrato actual de papéis têm de ser reconfirmados no ledger/ambiente de teste antes do DDL. O manifesto de cada exportação guarda um snapshot imutável dos itens incluídos, sem introduzir uma referência polimórfica sem integridade.

### 11.2 Cardinalidades propostas

| Relação | Cardinalidade | Regra |
|---|---|---|
| Workspace → perfil | 1:1 no MVP | Decisão F0 aprovada; impor unicidade de `workspace_id`. Rever apenas se o piloto demonstrar necessidade de várias pessoas colectivas autónomas no mesmo workspace. |
| Workspace → tratamentos | 1:N | Um workspace pode manter vários registos de tratamento. |
| Tratamento → revisões | 1:N | Revisões imutáveis; uma revisão actual identificada sem apagar anteriores. |
| Workspace → controlos | 1:N | Controlos pertencem a um único workspace. |
| Tratamento ↔ controlo | N:M | Associação explícita por tabela de ligação com `workspace_id`. |
| Fonte → versões | 1:N | Cada versão é identificável e preservada. |
| Versão da fonte → obrigações | 1:N | A obrigação refere a versão da fonte que a suporta. |
| Obrigação → requisito | 1:N | Requisitos operacionais mantêm a proveniência da obrigação. |
| Requisito → versões | 1:N | Cada versão tem estado editorial e revisão próprios. |
| Versão do requisito ↔ controlo | N:M | Relação privada por workspace; apenas versões globais elegíveis para novas avaliações. |
| Relação requisito–controlo → avaliações | 1:N | Cada avaliação regista uma decisão temporal; não actualizar a anterior. |
| Avaliação → eventos | 1:N | Eventos append-only. |
| Avaliação → lacunas | 1:N | Uma avaliação pode identificar zero ou várias lacunas. |
| Lacuna → acções | 1:N | Uma lacuna pode originar várias acções. |
| Acção → eventos | 1:N | Histórico append-only de atribuição, estado e verificação. |
| Evidência ↔ controlo/avaliação/acção | N:M tipado | Tabelas de ligação separadas; cada ligação inclui workspace e valida autorização. |
| Workspace → exportações | 1:N | Cada emissão preserva âmbito, data, versões e checksum. |

### 11.3 Chaves e integridade referencial

Para todas as entidades privadas de workspace:

- chave primária estável `id`;
- `workspace_id` obrigatório;
- chave candidata `UNIQUE (id, workspace_id)` quando a entidade é referenciada por filhas;
- FKs compostas `(parent_id, workspace_id)` para impedir relações entre workspaces;
- `workspace_id` imutável depois da criação;
- constraints de domínio para estados e transições, complementadas por validação server-side.

Para o catálogo global:

- identificadores globais sem `workspace_id`;
- versões identificadas separadamente da fonte/requisito lógico;
- unicidade de referência oficial dentro do âmbito definido;
- relações sempre para a versão exacta, nunca apenas para o identificador lógico;
- publicação/retirada controlada e auditada.

Não assumir que uma FK composta pode apontar para uma tabela global e simultaneamente garantir o workspace: a ligação global–privada deve conter a chave global exacta e o `workspace_id` da entidade privada, com FKs independentes adequadas.

### 11.4 Avaliação e aplicabilidade

A avaliação deve separar dois eixos:

1. **Aplicabilidade do requisito** ao contexto do workspace: pendente, aplicável ou não aplicável, com fundamento para decisões finais.
2. **Estado da avaliação do controlo**: não avaliado, não verificado, conforme, parcialmente conforme ou não conforme.

A avaliação guarda a versão do requisito e o controlo concretamente considerados. A alteração de aplicabilidade, evidência relevante ou estado do controlo cria uma nova avaliação/evento, segundo a política de versionamento; não reescreve a base histórica.

A combinação de estados tem de ser validada no servidor. Não é permitido marcar como conforme um requisito cuja aplicabilidade esteja pendente ou cuja evidência/fundamento exigido esteja ausente.

### 11.5 Evidências: relações tipadas

Não usar uma única coluna `entity_type/entity_id` como substituto de integridade referencial.

A decisão F0 é uma entidade de metadados `compliance_evidence` e tabelas de ligação próprias:
- `compliance_control_evidence`;
- `compliance_assessment_evidence`;
- `compliance_action_evidence`.

Cada tabela de ligação inclui `workspace_id`, FK composta para a evidência e FK composta para o respectivo alvo. Isto permite reutilizar a mesma evidência em mais do que um contexto sem perder integridade relacional. A autorização de leitura do objecto Storage deve confirmar todas as condições de acesso, não apenas a existência da ligação.

**Nota de supersessão — 29/12/2026:** este parágrafo foi substituído. Compliance usa a identidade documental, versões, eventos, bytes e ciclo de vida do FKT Cofre; não cria bucket nem pipeline próprio. Ver secção 2.4 e `docs/architecture/fkt-compliance-f1b-evidence-storage-contract.md`.

### 11.6 Exportações reproduzíveis

Uma exportação deve ter:
- workspace, autor e timestamp do servidor;
- tipo e âmbito da exportação;
- versões exactas de tratamentos, requisitos e avaliações incluídas;
- identificador do template/versão de geração;
- checksum do artefacto;
- estado de geração e referência privada ao ficheiro.

A exportação não é uma fotografia viva. Uma emissão anterior mantém o conteúdo e âmbito emitidos mesmo que os dados operacionais mudem posteriormente. O artefacto e os snapshots têm de respeitar a política de retenção aprovada.

### 11.7 Dependências e bloqueios antes do DDL

1. Fechar o dicionário físico dos campos do perfil e do registo de tratamentos, distinguindo os artigos 30.º, n.º 1 e n.º 2, com minimização e revisão profissional.
2. Definir a implementação da atribuição/revogação de avaliadores sobre a chave composta `(workspace_id, user_id)` de `workspace_members`, reconfirmando a constraint no ledger, sem herança automática do papel Core e garantindo revogação auditada quando a membership termina.
3. Confirmar a unidade de avaliação requisito–controlo e as constraints que impedem estados incompatíveis.
4. Definir a política de versionamento quando um requisito global é alterado ou retirado.
5. Fechar retenção, arquivo e eliminação de evidências, snapshots e exportações antes de dados reais.
6. Confirmar o contrato de integração com o Cofre, o adaptador, as permissões por perfil, os formatos/limites suportados, a inspecção efectiva e a retenção; não criar Storage Compliance.
7. Definir as operações transaccionais para criar tratamento, revisão, ligações e eventos sem escrita directa não autorizada.
8. Mapear todas as relações para testes SEC-01 a SEC-26.

**Estado:** ERD conceptual F0 aprovado para detalhamento F1. Não é migração, DDL, autorização de escrita remota ou decisão jurídica.


## 12. Decisões F0 aprovadas — 03/12/2026

Este registo prevalece sobre formulações anteriores deste documento que identifiquem as mesmas matérias como propostas ou decisões em aberto.

1. **Workspace e identidade:** o workspace é a fronteira de segurança; reutilizar identidade, membership e papéis Core, sempre validados no servidor. Todas as entidades operacionais privadas incluem `workspace_id` e relações privadas usam FKs compostas.
2. **Perfil organizacional:** um perfil principal por workspace (1:1) no MVP. A hipótese multi-entidade fica fora do MVP e exige revisão antes do DDL se o piloto a demonstrar necessária.
3. **Avaliador:** não existe herança automática da capacidade de avaliar a partir de owner/editor. A capacidade funcional é atribuída explicitamente a membros e validada no servidor. O papel de Administrador Global não confere acesso por defeito aos dados privados nem poder de decisão pelo cliente.
4. **Evidências — decisão substituída em 29/12/2026:** Compliance mantém metadados/contexto e relações tipadas; o FKT Cofre é o proprietário do documento, versões, eventos, armazenamento e pipeline. Não criar bucket nem ciclo documental paralelo.
5. **Histórico:** decisões, avaliações e transições relevantes são append-only, com actor e timestamp obtidos no servidor e snapshots/versionamento do fundamento. UPDATE/DELETE directos pelos papéis aplicacionais ficam proibidos.
6. **Retenção:** não são definidos prazos universais nem eliminação automática no MVP inicial. Não implementar eliminação definitiva. A política por categoria é condição obrigatória antes de dados reais/piloto; esta decisão não equivale a autorização para conservar dados indefinidamente.
7. **Catálogo normativo:** gestão técnica global separada da revisão jurídica. Não publicar requisitos interpretativos nem assinalar revisão concluída sem fonte oficial verificada e revisor profissional identificado.

### Estado de execução

As decisões de arquitectura F0 estão aprovadas e permitem avançar para F1 em ambiente local/CI. O ERD continua conceptual e não constitui DDL. Antes de escrever migrações executáveis, ainda é necessário fechar os campos exactos do perfil e dos tratamentos, a versão física das relações e snapshots, a estratégia de tarefas (não presumir escrita directa em `core_tasks`), o pipeline de ficheiros e o mapeamento SEC-01 a SEC-26. A política de retenção e a revisão jurídica são portas antes de piloto/dados reais.

Não existe autorização para aplicar migrações, alterar grants/policies, escrever dados, activar o módulo ou fazer deploy na Supabase remota. Qualquer futura operação remota exige autorização específica e reconciliação do ledger.


## 13. Auditoria técnica F1 — estado remoto verificado em 03/12/2026

Auditoria de leitura executada no projecto Supabase `gllrqrqonwuacjxbtgnp`. Não foram efectuadas alterações.

### 13.1 Objectos e autorização Core

- Não existem tabelas `public.compliance_*` nem `private.compliance_*`.
- Os helpers disponíveis são `private.workspace_can_read(uuid)`, `private.workspace_can_write(uuid)` e `private.workspace_role_for_current_user(uuid)`. A autorização de workspace usa a sessão corrente (`auth.uid()`).
- `workspace_modules.module_slug` tem actualmente uma constraint que aceita `juridico`, `canil`, `dev`, `obras`, `inspect` e `perito`; não aceita `compliance`.
- As RPCs de selecção/criação de workspace e módulo existem, mas a sua lógica e os testes terão de ser revistos em conjunto com a futura extensão da constraint. Não se pode inferir que adicionar o slug à constraint torne o módulo seleccionável ou activável com segurança.
- `core_tasks` tem RLS activa e políticas de workspace. A reconciliação documentada na issue [#456](https://github.com/hubrollbox/fact-knowledge-tool/issues/456) confirmou privilégios de INSERT/UPDATE por coluna para os campos operacionais previstos, além de SELECT e DELETE ao nível da tabela. Os grants são intencionais e não devem ser alargados. A tabela não tem política de activação do módulo Compliance: as políticas existentes validam workspace e papel, não `workspace_modules.is_active`. Por isso, não deve ser usada directamente como mecanismo de acções Compliance sem uma camada transaccional que imponha o módulo activo e registe a ligação ao domínio.
- **Registo histórico de 03/12/2026, decisão substituída em 29/12/2026:** existia o bucket privado `fkt-perito-evidence`; não criar bucket Compliance. A adequação do Cofre deve ser validada pelos contratos e testes próprios, sem copiar automaticamente as regras do módulo Perito.

### 13.2 Consequências de desenho

1. A primeira migração de domínio tem de incluir a extensão controlada da constraint de slugs. Isso, isoladamente, não autoriza activação: não adicionar `compliance` à lista de `private.can_manage_workspace_module` nem às RPCs normais de selecção/criação. A futura activação deve seguir operação própria do Administrador Global, auditada e testada.
2. As tabelas privadas devem usar os helpers Core existentes e acrescentar a condição de módulo activo nas operações operacionais; a atribuição de capacidade de avaliador é adicional e explícita.
3. As acções de Compliance devem manter identidade, estado e histórico próprios. Uma eventual tarefa Core é uma projecção/atalho, não a fonte de verdade nem o mecanismo de autorização.
4. **Decisão substituída em 29/12/2026:** não criar Storage Compliance. Integrar com o FKT Cofre, referenciar documento e versão exacta e validar autorização conjunta. Formatos, limites, upload, leitura, substituição, retirada, inspecção e retenção seguem o contrato do Cofre.
5. O catálogo normativo global é uma superfície de administração distinta: publicação por Administrador Global, revisão profissional identificada e histórico versionado; não herda automaticamente a permissão de escrita do workspace.

### 13.3 Portas antes do primeiro DDL Compliance

- [ ] Reconciliação do ledger local/remoto concluída por comparação de conteúdo SQL, não apenas por nome.
- [ ] Rever as RPCs `create_workspace_with_module` e `select_workspace_module` e provar que Compliance permanece não seleccionável por utilizadores comuns.
- [ ] Fechar o dicionário físico do perfil e dos tratamentos, distinguindo responsável/subcontratante por actividade, com revisão profissional e minimização de dados.
- [ ] Definir se uma tarefa Core será apenas ligação opcional; não conceder à tarefa Core autoridade sobre a acção Compliance.
- [ ] Fechar o contrato físico e o pipeline de segurança das evidências antes de criar o bucket ou a tabela de metadados.
- [ ] Especificar a tabela/contrato de atribuição e revogação de avaliadores, com eventos append-only, e testar owner/editor/viewer e não-membro com JWTs distintos.

**Resultado:** a arquitectura conceptual F0 está aprovada. A auditoria F1 confirmou que é possível reutilizar helpers de workspace e que `core_tasks` tem privilégios de escrita, mas não isolamento por activação do módulo. A implementação de domínio e qualquer nova migração continuam bloqueadas pela reconciliação do ledger e pelas decisões físicas acima. Nenhuma operação remota foi executada.


## 14. F1 — contrato de intervenientes por actividade (proposta)

**Estado:** proposta de detalhamento F1; não é DDL aprovado nem validação jurídica. Esta secção complementa o ERD conceptual existente sem alterar as decisões F0.

### 14.1 Princípio de identidade e isolamento

Os intervenientes externos são registados no âmbito do workspace que mantém o inventário. Não existe deduplicação global entre workspaces: duas PME podem registar a mesma entidade externa em separado. Esta opção evita criar uma base global de contactos/organizações e reduz o risco de exposição cruzada.

A entidade da própria PME não deve ser duplicada em `compliance_parties`: é representada pelo `compliance_profiles` do workspace. O papel da PME na actividade continua em `compliance_treatments.organisation_role`.

### 14.2 Entidades propostas

| Entidade | Responsabilidade | Cardinalidade |
|---|---|---|
| `compliance_parties` | Identidade mínima de uma contraparte externa, organização ou pessoa singular | Workspace 1:N |
| `compliance_treatment_parties` | Relação da contraparte com uma actividade e papel nessa actividade | Tratamento N:M interveniente |
| `compliance_treatment_designations` | Designações/contactos funcionais associados à actividade, quando necessários, incluindo EPD | Tratamento 1:N |

Campos conceptuais de `compliance_parties`:
- `id`, `workspace_id`;
- `party_kind`: `organisation` ou `natural_person`;
- `display_name`;
- `country_code`;
- identificador fiscal opcional, apenas quando necessário e confirmado;
- contactos institucionais opcionais e estritamente necessários;
- `created_at`, `updated_at`.

Não usar NIF/NIPC como chave primária nem como identificador obrigatório. Não impor unicidade global. Uma eventual unicidade por workspace só deve ser aplicada depois de definir normalização, validação e tratamento de entidades sem número fiscal.

Campos conceptuais de `compliance_treatment_parties`:
- `id`, `workspace_id`, `treatment_id`, `party_id`;
- `relationship_role`;
- `scope_description`, quando necessário;
- referência/tipo de contrato ou acordo, sem guardar documentos nesta tabela;
- datas de início/fim da relação;
- autoria e timestamps do servidor.

Valores iniciais possíveis para `relationship_role`: `controller`, `joint_controller`, `processor`, `subprocessor`, `recipient`, `representative`. A lista final e a semântica de cada valor carecem de revisão profissional. A mesma contraparte pode ter relações diferentes em actividades diferentes; por isso, o papel pertence à associação, nunca à entidade global do workspace.

Campos conceptuais de `compliance_treatment_designations`:
- `id`, `workspace_id`, `treatment_id`, `party_id`;
- `designation_type`, inicialmente `dpo` para contacto do encarregado da protecção de dados;
- dados de contacto mínimos e período de designação;
- fundamento/nota de aplicabilidade quando a designação não exista ou não seja exigível, se o fluxo vier a suportar essa decisão.

A representação do representante do artigo 27.º deve usar a relação `representative` em `compliance_treatment_parties`, e não ser confundida com o EPD. A designação de EPD é uma função/contacto; não é um papel de destinatário nem transforma o EPD em subcontratante.

### 14.3 Regras de integridade

1. Todas as três entidades privadas incluem `workspace_id`.
2. `compliance_treatment_parties` usa FKs compostas para tratamento e interveniente, incluindo `workspace_id`; não pode associar entidades de workspaces diferentes.
3. `compliance_treatment_designations` usa FKs compostas para tratamento e interveniente, incluindo `workspace_id`.
4. Impedir alteração de `workspace_id` após criação.
5. A associação deve ser temporal: não apagar uma relação terminada; fechar a sua vigência e criar evento/histórico.
6. Evitar duplicados activos da mesma relação com uma constraint adequada ao modelo temporal, a definir no DDL.
7. Não guardar dados pessoais de titulares nas tabelas de intervenientes. Contactos de pessoas singulares devem limitar-se ao necessário para identificar e contactar o interveniente/designado.
8. A leitura e edição respeitam membership, papel Core, módulo activo e autorização server-side; o Administrador Global não recebe acesso por defeito.

### 14.4 Regras condicionais do registo

- Se a PME actua como subcontratante, o inventário tem de permitir identificar o(s) responsável(is) por conta de quem trata dados e as categorias de tratamentos efectuados por conta de cada um.
- Se a PME actua como responsável, deve permitir identificar responsáveis conjuntos, representante e EPD quando aplicáveis, bem como categorias de destinatários.
- Não obrigar a identificar nominalmente todos os destinatários quando a informação legalmente exigida e a realidade operacional sejam categorias de destinatários.
- Não inferir que a existência de uma contraparte com papel `processor` prova que existe um contrato conforme ao artigo 28.º. A referência contratual e a evidência do acordo são informação distinta.
- Não concluir automaticamente que existe obrigação de designar EPD ou representante. A aplicabilidade depende de avaliação contextual e jurídica, registada separadamente.

### 14.5 Decisões ainda por fechar antes do DDL

- [ ] Confirmar com revisão profissional a lista de papéis e a correspondência aos artigos 4.º, 27.º, 28.º e 30.º do RGPD.
- [ ] Definir se contactos e designações devem ser versionados em conjunto com a revisão do tratamento ou através de histórico próprio.
- [ ] Definir unicidade por workspace para intervenientes, incluindo entidades sem NIF/NIPC.
- [ ] Definir os campos mínimos diferentes para responsável e subcontratante no registo do artigo 30.º.
- [ ] Mapear as novas relações para os testes SEC-01 a SEC-26, incluindo tentativas de FK cruzada entre workspaces.

**Conclusão:** a proposta evita duplicação global de entidades, mantém os papéis jurídicos ao nível de cada actividade e separa o representante do EPD. A aprovação desta estrutura e a revisão profissional continuam pendentes; não criar migração nem alterar a Supabase remota nesta etapa.
