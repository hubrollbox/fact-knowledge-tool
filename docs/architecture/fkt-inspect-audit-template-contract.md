# FKT Inspect — contrato físico da primeira fase de auditorias

**Estado: proposta física para revisão; não é migração nem autorização de produção.**

Este contrato cobre apenas modelos de auditoria versionados: templates, versões, secções e critérios. Não cria auditorias executadas, resultados, medições, evidências, findings, não conformidades, relatórios ou partilha externa. Esses domínios mantêm as dependências próprias das issues #161, #163, #165 e #167.

## 1. Separação de domínios

- Um **template de auditoria** é um modelo reutilizável da organização Inspect.
- Uma **versão** é uma revisão concreta do template. Só uma versão em rascunho pode ser alterada.
- **Secções** e **critérios** pertencem a uma versão concreta, nunca directamente ao template.
- A publicação congela a versão e todo o seu conteúdo. Uma alteração posterior cria uma nova versão.
- A versão do plano HACCP (inspect_food_safety_plan_versions) é um domínio diferente. Uma futura auditoria poderá referenciar uma versão HACCP concreta, mas não reutiliza nem altera os seus critérios.
- Os estados de resposta (conforme, não conforme, não aplicável, não verificado) pertencem aos resultados da auditoria (#161), não ao estado editorial do critério.

## 2. Esquema proposto

Todas as tabelas incluem id UUID com geração na BD, inspect_organisation_id obrigatório, created_at e created_by derivado de auth.uid(). Todas têm RLS activa na migração de criação, grants explícitos e sem acesso de anon.

### 2.1 inspect_audit_templates

| Coluna | Tipo | Regra |
|---|---|---|
| code | text | Obrigatório, normalizado, único por organização |
| name | text | Obrigatório, 2–160 caracteres |
| description | text | Opcional |
| status | text | active, archived |
| updated_at | timestamptz | Actualizado por trigger |

Constraints: UNIQUE(id, inspect_organisation_id); índice único por expressão em (inspect_organisation_id, lower(btrim(code))) — deve ser criado com CREATE UNIQUE INDEX, não como constraint UNIQUE; nome entre 2 e 160 caracteres; não apagar fisicamente, arquivar.

### 2.2 inspect_audit_template_versions

| Coluna | Tipo | Regra |
|---|---|---|
| template_id | uuid | FK composta para template e organização |
| version_number | integer | Inteiro positivo, sequencial por template |
| status | text | draft, in_review, published, retired |
| change_summary | text | Obrigatório a partir da versão 2 |
| published_at / published_by | timestamptz / uuid | Nulos até publicação; published_by referencia auth.users(id) |
| retired_at / retired_by | timestamptz / uuid | Nulos até retirada; retired_by referencia auth.users(id) |
| content_hash | text | SHA-256 do snapshot canónico, preenchido na publicação |

Constraints: UNIQUE(id, inspect_organisation_id); UNIQUE(template_id, version_number); FK composta para template e organização; version_number > 0; estado published exige data, actor e hash; estados não publicados não podem ter metadados de publicação; retired exige retired_at e retired_by, e os restantes estados não os podem ter. Uma versão publicada não é editável nem eliminável; retirada é transição auditada, sem reescrita do conteúdo. Concorrência na criação da versão seguinte resolve-se por transacção/lock do template e constraint única, não por cálculo no browser.

### 2.3 inspect_audit_sections

| Coluna | Tipo | Regra |
|---|---|---|
| template_version_id | uuid | Versão concreta |
| code | text | Obrigatório e único na versão |
| title | text | Obrigatório, 2–160 caracteres |
| description | text | Opcional |
| sort_order | integer | Inteiro não negativo |

Constraints: UNIQUE(id, template_version_id, inspect_organisation_id); UNIQUE(template_version_id, code); FK composta para versão e organização; alteração apenas enquanto a versão estiver em rascunho.

### 2.4 inspect_audit_criteria

| Coluna | Tipo | Regra |
|---|---|---|
| template_version_id | uuid | Versão concreta |
| section_id | uuid | Secção da mesma versão e organização |
| code | text | Obrigatório e único na versão |
| title | text | Obrigatório |
| guidance | text | Orientação factual para o auditor |
| response_type | text | binary, text, numeric, choice, measurement |
| is_mandatory | boolean | Default true |
| applicability_rule | text | Descrição da aplicabilidade; não é decisão automática |
| reference_source | text | Fonte identificada, não URL isolado |
| reference_locator | text | Artigo/ponto/secção, quando aplicável |
| reference_version | text | Versão/data da fonte consultada |
| applicability_note | text | Limites e nota de interpretação |

Constraints: UNIQUE(id, template_version_id, inspect_organisation_id); UNIQUE(template_version_id, code); FK composta (section_id, template_version_id, inspect_organisation_id) para secção da mesma versão; response_type limitado aos valores acima; alteração apenas enquanto a versão estiver em rascunho.

**Limite jurídico/profissional:** a estrutura permite identificar fontes e aplicabilidade, mas não declara que um critério está legalmente validado. Catálogos e critérios que dependam de revisão profissional continuam sujeitos a #159. Não introduzir limites HACCP universais.

## 3. Imutabilidade e publicação

A publicação deve ser uma operação transaccional (RPC), não um UPDATE livre do browser:

1. Bloquear a linha da versão.
2. Confirmar que está em in_review e que pertence à organização autorizada.
3. Confirmar pelo menos uma secção e um critério válido por secção aplicável.
4. Validar códigos únicos, tipos de resposta e referências declaradas.
5. Gerar snapshot canónico ordenado por sort_order e código.
6. Calcular SHA-256 no servidor.
7. Definir published_at, published_by = auth.uid(), content_hash e estado published.
8. Registar evento append-only de publicação na mesma transacção.

O mecanismo de publicação e o evento ficam na fase de execução #161; este contrato não autoriza ainda criar uma RPC incompleta. Uma versão publicada não volta a rascunho. Para corrigir, cria-se a versão seguinte.

## 4. GRANT e RLS propostos

Os helpers Core fornecem autorização transversal: `private.workspace_can_read(workspace_id)` valida leitura do workspace e `private.workspace_can_write(workspace_id)` permite escrita ao Owner-equivalente (Owner real ou Administrador Global) e a membros Editor. Para o ciclo editorial dos templates, a migration `20261208161000_global_admin_owner_equivalent_workspace_access.sql` introduziu o helper dedicado `private.inspect_can_manage_audit_templates(organisation_id)`, que acrescenta as condições de organização activa e módulo Inspect activo. A organização Inspect obtém o workspace através de `inspect_organisations.workspace_id`; não aceitar workspace_id do cliente como autoridade.

| Tabela | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| Templates | A definir: gestão Inspect autorizada, sem acesso externo | Papel Inspect explícito + workspace Core activo + organização active | Mesma autorização; apenas metadados | Negado |
| Versões | Conforme papel Inspect de gestão e regra de histórico | Criar draft com autorização explícita | Colunas editoriais apenas em draft; estado e metadados protegidos por RPC | Negado |
| Secções | Acesso herdado da versão-pai | Actor com permissão de gestão de modelos e versão-pai draft | Apenas quando versão-pai draft | Negado directamente |
| Critérios | Acesso herdado da versão-pai | Actor com permissão de gestão de modelos e versão-pai draft | Apenas quando versão-pai draft | Negado directamente |

Regras obrigatórias:
- REVOKE ALL de PUBLIC, anon e authenticated antes de grants mínimos.
- GRANT SELECT a authenticated nas quatro tabelas; INSERT/UPDATE apenas nas colunas editáveis e apenas após RLS.
- Não conceder DELETE directo.
- Cada policy verifica a organização através da relação da tabela até `inspect_organisations` e usa o helper dedicado de gestão editorial `private.inspect_can_manage_audit_templates(organisation_id)` quando a operação exige poderes de Owner.
- Policies de escrita das secções/critério exigem que a versão-pai esteja em draft; trigger de imutabilidade bloqueia alterações de versão publicada/retirada e alterações às secções/critério cuja versão-pai não esteja em draft, inclusive por RPCs futuras. A transição para published/retired só ocorre por RPC transaccional que define os metadados de actor/data/hash.
- Externos não têm acesso a templates nem versões por concessão de auditoria. A projecção externa só é criada nas fases de submissão/publicação.
- Não usar service_role para simular actor nos testes.

## 5. Índices e integridade

- Índice por (inspect_organisation_id, status, name) em templates.
- Índice por (template_id, version_number desc) em versões.
- Índice por (template_version_id, sort_order) em secções e critérios.
- Índices nas FKs compostas que não estejam cobertas pelo prefixo de uma chave única.
- Todas as relações carregam inspect_organisation_id; constraints compostas impedem secções/critério de outra organização.
- ON DELETE RESTRICT para relações históricas.
- Não guardar critérios inteiros apenas em JSONB. JSONB só pode ser usado para snapshot canónico imutável adicional, nunca como substituto das linhas normalizadas.

## 6. Testes pgTAP exigidos antes de #158 poder ser fechada

1. As quatro tabelas existem e têm RLS activa.
2. anon e PUBLIC não têm SELECT/INSERT/UPDATE/DELETE.
3. Membro autorizado lê templates da própria organização.
4. Utilizador sem membership não lê nem escreve.
5. Apenas Owner e Administrador Global, através do helper Inspect dedicado e com organização/módulo activos, criam template e versão draft; Editor, Viewer e membership `admin` legada são recusados.
6. Viewer não cria nem altera modelos.
7. Não é possível inserir versão ligada a template de outra organização.
8. Não é possível ligar secção/critério a versão de outra organização.
9. Não é possível ligar critério a secção de outra versão.
10. Códigos e números de versão duplicados são recusados.
11. Versão publicada não permite UPDATE/DELETE de versão, secções ou critérios.
12. Alterar template publicado cria uma nova versão sem alterar auditorias que referenciem a anterior.
13. Duas transacções concorrentes não criam o mesmo número de versão.
14. RLS continua a isolar duas organizações e não afecta Works, Lex, Vet ou Dev.

## 7. Fora desta primeira fase

- Auditorias, atribuições auditor/reviewer/observer e estados de execução (#161).
- Resultados, medições e notas internas (#161).
- Evidências genéricas e medições ligadas a critérios (#163).
- Findings e NC/acções correctivas (#165).
- Submissões, relatórios, convites, grants e projecção externa (#167).
- Reutilização do bucket operacional inspect-evidencias: não o duplicar; a integração futura exige extensão tipada e políticas próprias para os objectos de auditoria.

## 8.1. Condição de estado da organização e autorização de gestão

A migration `20261208161000_global_admin_owner_equivalent_workspace_access.sql` introduziu `private.inspect_can_manage_audit_templates(_organisation_id uuid)`. O helper valida cumulativamente: sessão autenticada; organização Inspect existente e `active`; `private.workspace_has_owner_access(workspace_id)` (Owner real ou Administrador Global); e módulo Inspect efectivamente activo. Por isso, as policies e RPCs de gestão do catálogo devem usar este helper dedicado, não inferir capacidade editorial apenas de `private.workspace_can_write(uuid)`.

A equivalência do Administrador Global é operacional: não cria membership nem altera a titularidade. Também não atribui funções de auditor, reviewer, observer ou manager. A execução de auditorias e o acesso ao respectivo conteúdo continuam sujeitos às atribuições e aos controlos de domínio definidos para cada auditoria.

A leitura histórica e a escrita são decisões distintas: suspender/arquivar a organização bloqueia as escritas editoriais previstas, sem apagar nem reescrever versões publicadas. Os testes pgTAP devem provar separadamente: (a) Owner e Administrador Global conseguem gerir modelos quando organização e módulo estão activos; (b) Editor/Viewer e membership `admin` legada não conseguem gerir modelos; (c) organização `suspended`/`archived` ou módulo inactivo bloqueiam a gestão; (d) a execução de auditorias continua dependente de atribuição activa.

## 8.2. Transições e imutabilidade do ciclo de vida

A versão não pode controlar o próprio estado através de UPDATE directo do cliente. O GRANT de UPDATE em `inspect_audit_template_versions` não deve incluir `status`, `published_at`, `published_by`, `content_hash`, `retired_at` ou `retired_by`.

As transições de estado são operações de servidor transaccionais, com actor derivado de `auth.uid()` e evento append-only:
- `draft -> in_review`: submissão para revisão por actor com permissão de gestão de modelos;
- `in_review -> draft`: devolução fundamentada por reviewer autorizado, se forem necessárias alterações;
- `in_review -> published`: publicação por RPC que valida conteúdo, gera snapshot/hash e preenche actor/data;
- `published -> retired`: retirada por RPC, sem alterar conteúdo ou metadados da publicação.

Uma versão em `in_review`, `published` ou `retired` não permite INSERT/UPDATE/DELETE de secções ou critérios. O conteúdo só é editável em `draft`; a devolução `in_review -> draft` exige motivo e evento append-only, após o que a edição volta a ser permitida. Não permitir saltos de estado nem UPDATE directo para simular uma transição. O trigger de imutabilidade deve proteger também chamadas futuras de RPC e operações privilegiadas que não sejam a transição autorizada.

Testes pgTAP devem tentar alterar cada coluna protegida e forçar cada transição inválida com `authenticated`, bem como verificar a devolução fundamentada e a publicação transaccional.

## 8.3. Decisão de autorização — actualizada em 08/12/2026

A decisão inicial de 01/12/2026 foi actualizada pela issue #576 e pela migration integrada na PR #606. A gestão do ciclo de vida dos modelos é permitida ao Owner real do workspace e ao Administrador Global através de `private.inspect_can_manage_audit_templates(uuid)`. Não existe papel `admin` de workspace; memberships `admin` legadas não conferem autoridade. Editor e Viewer mantêm os limites definidos na secção 9. A execução de auditorias continua dependente de função/atribuição Inspect própria.

## 8. Condições para avançar a DDL

Este documento é uma proposta detalhada para revisão. Antes da migração:
- confirmar nomes/assinaturas e semântica dos helpers Core na versão actual;
- rever com o modelo relacional e a matriz RLS, incluindo as diferenças entre owner/editor/viewer;
- decidir se response_type e os campos de referência normativa cobrem o piloto sem criar defaults legais;
- gerar a migração com Supabase CLI no checkout do repositório, testar localmente e em CI;
- não aplicar à Supabase remota sem revisão e autorização específica.


## 9. Decisão aprovada de papéis para gestão de modelos — regra vigente após 08/12/2026

A gestão do ciclo de vida dos modelos é permitida ao Owner real do workspace e ao Administrador Global, através de `private.inspect_can_manage_audit_templates(uuid)`. Esta capacidade não cria um papel Core adicional nem membership implícita.

| Identidade/papel | Templates e versões | Execução de auditorias | Consulta |
|---|---|---|---|
| Owner do workspace | Criar, editar drafts, submeter para revisão, devolver, publicar e retirar | Apenas quando tiver atribuição explícita à auditoria | Modelos e âmbito operacional autorizado |
| Administrador Global | Igual ao Owner para a gestão do catálogo, quando organização e módulo estão activos | Não recebe função Inspect por ser Administrador Global; continua sujeito à atribuição e aos controlos da auditoria | Conforme autorização operacional e âmbito permitido |
| `editor` | Sem criar, editar, submeter, devolver, publicar ou retirar modelos | Executa apenas auditorias com atribuição activa e permissões da atribuição | Apenas recursos dentro do âmbito autorizado |
| `viewer` | Sem escrita | Não executa nem altera auditorias | Apenas leitura dos recursos dentro do âmbito autorizado |

### Regras obrigatórias de autorização

1. A capacidade de gestão de modelos é derivada no servidor/BD através de `private.inspect_can_manage_audit_templates(organisation_id)`, que verifica actor autenticado, organização activa, módulo Inspect activo e acesso Owner-equivalente pelo helper central. Não aceitar papel, user_id, workspace_id ou capacidade enviados pelo cliente.
2. A organização Inspect tem de estar `active` para criar/editar drafts, submeter, devolver, publicar ou retirar. A suspensão/arquivamento bloqueia todas estas escritas; não apaga modelos nem versões publicadas.
3. Para gestão do catálogo organizacional, não se exige membership Inspect por estabelecimento: o catálogo pertence à organização/workspace, e a fundação só modela memberships Inspect ao nível do estabelecimento. Exige-se acesso Owner-equivalente pelo helper dedicado, que reconhece o Owner real ou o Administrador Global. A execução de auditorias continua a exigir função Inspect e atribuição próprias do estabelecimento/auditoria.
4. `editor` nunca recebe capacidade de gestão de modelos por ser `editor` Core ou por ter uma atribuição de auditoria. Atribuições `auditor`/`reviewer` só autorizam operações de execução/revisão da auditoria, não a gestão do catálogo de modelos. A membership Core `admin` legada também não confere capacidade de gestão nem qualquer privilégio Core.
5. `viewer` é estritamente read-only. Não pode criar/editar modelos, executar auditorias, registar resultados, medições ou NC, nem chamar RPCs de escrita. A leitura continua limitada à membership e ao âmbito de recursos autorizado; não equivale a acesso global a todas as auditorias da organização.
6. Nem Owner nem Administrador Global obtêm acesso automático a notas internas, medições ou evidências de auditorias concretas. O conteúdo operacional continua sujeito às atribuições explícitas por auditoria e às regras de publicação.
7. A autorização é negada por defeito, incluindo quando falta membership Core, a organização não está activa, ou o estado/atribuição não permite a operação.

### Transições do ciclo de vida

- Owner do workspace e Administrador Global podem criar e editar conteúdo apenas em `draft` e submeter para `in_review`, desde que organização e módulo estejam activos.
- Owner do workspace e Administrador Global podem devolver uma versão `in_review` a `draft`, com motivo obrigatório e evento append-only.
- Owner do workspace e Administrador Global podem publicar uma versão `in_review` por operação transaccional, com validação, snapshot/hash, actor/data e evento append-only.
- Owner do workspace e Administrador Global podem retirar uma versão publicada por operação transaccional; o conteúdo publicado permanece imutável.
- Nenhum papel pode editar directamente uma versão `in_review`, `published` ou `retired`. Não existe DELETE directo.

### Testes pgTAP adicionais obrigatórios

- Owner do workspace e Administrador Global conseguem executar cada transição editorial permitida, quando organização e módulo estão activos;
- memberships Core `admin` legadas, Editor e Viewer são recusadas nas operações editoriais;
- editor e viewer são recusados em todas as operações editoriais, incluindo RPC directa;
- editor sem atribuição activa não executa auditoria; editor com atribuição activa só executa as operações dessa atribuição;
- viewer consegue apenas SELECT dentro do âmbito autorizado e é recusado em INSERT/UPDATE/DELETE e RPC de escrita;
- Owner ou Administrador Global sem atribuição não lê conteúdo operacional privado da auditoria;
- membership Core removida e organização suspensa/arquivada bloqueiam escrita; ausência de membership Inspect por estabelecimento não bloqueia a gestão do catálogo;
- a remoção de papel ou membership produz negação imediata em novos pedidos;
- tentativas de forjar papel, actor ou workspace no payload não alteram a decisão do servidor.

Esta decisão fecha o bloqueio de papéis referido na secção 8.3. Mantêm-se obrigatórios o DDL, RLS, GRANT mínimo, triggers/RPC de transição e testes locais/CI. **Não autoriza aplicação à Supabase remota**, que continua sujeita a revisão e autorização específica.
