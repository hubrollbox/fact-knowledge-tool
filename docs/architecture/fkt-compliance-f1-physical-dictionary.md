# FKT Compliance — dicionário físico F1

> **Correcção de guardas administrativos em produção (26/12/2026):** migration `restore_lex_and_compliance_activation_guards` aplicada e registada no ledger remoto (`20261226130742`). A função final bloqueia activação directa de Lex, mantém Compliance fora da allow-list e mantém Fleet permitido. Verificação read-only posterior confirmou os três pontos. CI geral e Supabase Database Tests concluídos com sucesso para o commit `3ad0746de8425cc81d78516e5e09503e07865217`.

> A cobertura do artigo 30.º do RGPD foi analisada em `docs/architecture/fkt-compliance-article-30-gap-analysis.md`. O modelo lógico já prevê intervenientes, responsáveis conjuntos, representantes, EPD/DPO e categorias de actividades por responsável; estas entidades ainda não constam da migration F1 candidata. Mantêm-se lacunas de implementação física, prazos por categoria, transferências e exportação integral. Não é parecer jurídico nem autoriza aplicação da F1.


**Estado actualizado em 26/12/2026:** F1 continua candidata local/CI em `20261204180000_fkt_compliance_treatment_register.sql`; não foi aplicada à Supabase oficial. A migração candidata contém perfil organizacional, registo de tratamentos, RPCs, RLS/grants mínimos e revisões append-only com trigger de imutabilidade. A CI geral passou no commit `d6c4cbd`; a execução DB Tests `51951106790` confirmou três falhas nas asserções administrativas porque o workflow reaplicava a migration Fleet histórica depois dos guards Compliance. O workflow foi corrigido no commit `bfd8398` para reaplicar os dois guards no fim; a nova execução `51951576099` está em curso. A interface continua parcial. Em produção, Conformidade está desactivado nos dois workspaces históricos e as RPCs de Administração Global já não permitem listar nem activar o módulo. Esta protecção operacional não equivale a aprovação de F1.  
**Base:** decisões F0 aprovadas em #433; modelo lógico `fkt-compliance-data-model.md`.  
**Âmbito F1:** fundação relacional inicial do perfil organizacional e registo de tratamentos, com UI parcial na `main`. Sem activação, catálogo jurídico pré-carregado, nem escrita na Supabase remota.

## 1. Contratos que não podem ser violados

- `workspace_id` é obrigatório em todas as tabelas operacionais privadas.
- FKs compostas `(id, workspace_id)` ligam entidades privadas; IDs isolados não são autorização.
- O catálogo normativo é global e não contém `workspace_id`.
- RLS activa em todas as tabelas expostas. `authenticated` recebe apenas SELECT; nenhuma escrita directa nesta fase.
- A escrita futura será feita por RPCs transaccionais com `SECURITY DEFINER`, `SET search_path = ''`, actor derivado de `auth.uid()`, papel Core, módulo activo e capacidade funcional verificados no servidor.
- Wrappers públicos serão `SECURITY INVOKER`; execução revogada a `PUBLIC` e `anon`.
- Histórico, revisões e eventos são append-only. Não permitir UPDATE/DELETE a utilizadores nem por RPC de edição corrente.
- Compliance permanece fora dos allow-lists de activação e listagem da Administração Global. As constraints de slug conservam o valor histórico `compliance` para compatibilidade dos dois registos desactivados; não constituem autorização de activação.
- Não usar `core_tasks` como fonte de verdade de avaliações/acções.
- Nenhuma tabela de evidências nem bucket é criada nesta primeira migração: Compliance integra com o FKT Cofre segundo F1b; não cria armazenamento paralelo.

## 2. Tipos e convenções

- PK: `id uuid primary key default gen_random_uuid()`.
- Datas de evento: `created_at timestamptz not null default clock_timestamp()`; actor: `created_by uuid not null references auth.users(id)`.
- Identificadores globais de catálogo não são expostos para escrita por workspaces.
- Texto livre é limitado por validação de comprimento na RPC; estados usam CHECK constraints.
- Não guardar nomes, emails, moradas ou identificadores de titulares dos dados tratados. O inventário descreve categorias, não registos individuais.

## 3. Tabelas operacionais privadas — proposta de colunas

### `compliance_profiles` (1:1 por workspace)

- `workspace_id uuid primary key references public.workspaces(id) on delete restrict`
- `legal_name text not null`, `trading_name text null`
- `country_code char(2) not null default 'PT'`
- `tax_id text null` (identificador da pessoa colectiva/actividade, não obrigatório no F1)
- `registered_address text null`
- `contact_email text null`, `contact_phone text null`
- `created_by uuid not null references auth.users(id)`, `created_at`, `updated_at`
- CHECK de país ISO-3166-1 alpha-2 e limites de comprimento; unicidade de `workspace_id` já assegura 1:1.

O perfil não guarda um papel RGPD global. O papel é definido por actividade.

### `compliance_treatments`

- `id uuid`, `workspace_id uuid not null`
- `reference text not null`, `name text not null`, `description text null`
- `organisation_role text not null`: `controller | processor` (não fixar outros papéis da organização sem revisão profissional; relações com terceiros são modeladas nas tabelas de intervenientes)
- `purposes text[] null` — obrigatório por validação server-side quando `organisation_role='controller'`; não deve ser requisito físico universal para o registo do subcontratante.
- `data_subject_categories text[] null` e `personal_data_categories text[] null` — informação útil do inventário, mas a obrigatoriedade deve depender do papel e da revisão do conteúdo; não presumir que os elementos do n.º 1 se aplicam sem adaptação ao registo do n.º 2.
- `recipient_categories text[] not null default '{}'` — categorias de destinatários no percurso de responsável pelo tratamento.
- `third_country_transfers boolean not null default false`
- `transfer_destinations text[] not null default '{}'`
- `transfer_safeguards text null`
- `retention_period text null` (descrição documentada; não converter em prazo universal)
- A proposta para evolução deste campo para regras por categoria está em `fkt-compliance-treatment-retention-model.md`; não é DDL aprovado nem motor de eliminação.
- `security_measures text null` — descrição geral das medidas técnicas e organizativas, quando possível.
- `article_30_exception_claimed boolean not null default false`
- `article_30_exception_reason text null`
- `status text not null default 'draft'`: `draft | active | archived`
- `created_by uuid`, `created_at`, `updated_at`
- UNIQUE `(id, workspace_id)`, UNIQUE `(workspace_id, reference)`.
- CHECK: se `third_country_transfers=false`, destinos e garantias vazios/nulos; se excepção art. 30.º invocada, fundamento obrigatório.
- A validação da obrigatoriedade por papel deve ocorrer na RPC e ser coberta por pgTAP; não impor arrays comuns a responsável e subcontratante apenas por conveniência de interface.
- Os responsáveis conjuntos, representantes, destinatários e responsáveis por conta de quem a PME trata dados são relações com `compliance_parties`, não campos de texto repetidos.

**Distinção normativa a preservar:** o artigo 30.º, n.º 1, enumera os elementos do registo do responsável pelo tratamento; o n.º 2 estabelece um conjunto diferente para o subcontratante, incluindo as categorias de tratamentos efectuados por conta de cada responsável. A estrutura não deve tratar os dois conjuntos como formulários idênticos. Fonte primária: [RGPD, artigo 30.º, EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=pt).


### Intervenientes externos por workspace

O modelo lógico F0 inclui três entidades privadas adicionais. Não são contactos globais partilhados entre clientes.

#### `compliance_parties`
- `id uuid`, `workspace_id uuid not null`
- `party_kind text not null`: `organisation | natural_person`
- `display_name text not null`, `country_code char(2) null`
- `tax_identifier text null` (opcional; nunca chave primária nem obrigatório)
- `institutional_email text null`, `institutional_phone text null`
- `created_by uuid`, `created_at`, `updated_at`
- UNIQUE `(id, workspace_id)`; sem unicidade global ou deduplicação entre workspaces.
- Contactos de pessoas singulares limitados ao estritamente necessário; não registar titulares dos dados tratados.

#### `compliance_treatment_parties`
- `id uuid`, `workspace_id uuid not null`, `treatment_id uuid not null`, `party_id uuid not null`
- `relationship_role text not null`: `controller | joint_controller | processor | subprocessor | recipient | representative` (lista sujeita a revisão profissional antes do DDL)
- `scope_description text null`, `agreement_reference text null`
- `processing_categories text[] not null default '{}'` — categorias de tratamentos efectuados por conta do responsável associado; relevantes quando a organização actua como subcontratante e a relação identifica o responsável por conta de quem trata dados. Não confundir com finalidades do responsável.
- `starts_on date null`, `ends_on date null`
- `created_by uuid`, `created_at`, `updated_at`
- UNIQUE `(id, workspace_id)`; FKs compostas para tratamento e interveniente.
- Relações terminadas são fechadas temporalmente, não apagadas. Impedir duplicados activos da mesma relação no DDL.
- A RPC deve exigir `processing_categories` no contexto de subcontratante quando a relação representa o responsável por conta de quem a organização trata dados; para os restantes papéis, a lista deve permanecer vazia. A regra carece de revisão profissional antes de DDL.

#### `compliance_treatment_designations`
- `id uuid`, `workspace_id uuid not null`, `treatment_id uuid not null`, `party_id uuid not null`
- `designation_type text not null` (valor inicial `dpo`; extensões dependem de revisão)
- `contact_email text null`, `contact_phone text null`
- `starts_on date null`, `ends_on date null`, `designation_note text null`
- `created_by uuid`, `created_at`, `updated_at`
- UNIQUE `(id, workspace_id)`; FKs compostas para tratamento e interveniente.
- O representante do artigo 27.º é uma relação `representative` em `compliance_treatment_parties`, não uma designação EPD.

### `compliance_treatment_revisions`

- `id uuid`, `workspace_id uuid not null`, `treatment_id uuid not null`
- `revision_number integer not null check (revision_number > 0)`
- `snapshot jsonb not null` (representação integral e validada dos campos da actividade, não dados pessoais individuais)
- `change_reason text not null`
- `created_by uuid not null`, `created_at timestamptz not null default clock_timestamp()`
- UNIQUE `(treatment_id, revision_number)`, UNIQUE `(id, workspace_id)`
- FK composta `(treatment_id, workspace_id)` → `compliance_treatments(id, workspace_id)`.
- Sem UPDATE/DELETE; uma revisão é criada na mesma transacção que altera a actividade.

### `compliance_controls`

- `id uuid`, `workspace_id uuid not null`
- `reference text not null`, `name text not null`, `description text null`
- `control_type text not null`: `technical | organisational | contractual | physical | other`
- `owner_user_id uuid null` (UUID histórico; RPC valida membership actual antes de atribuir)
- `status text not null default 'planned'`: `planned | implemented | not_operating | retired`
- `created_by uuid`, `created_at`, `updated_at`
- UNIQUE `(id, workspace_id)`, UNIQUE `(workspace_id, reference)`.

### `compliance_treatment_controls`

- `id uuid`, `workspace_id uuid not null`, `treatment_id uuid not null`, `control_id uuid not null`
- `created_by uuid`, `created_at`
- UNIQUE `(treatment_id, control_id)`; FK compostas para tratamento e controlo.

### Catálogo normativo global

#### `compliance_normative_sources`
- `id uuid`, `jurisdiction text not null`, `instrument_type text not null`
- `official_title text not null`, `official_identifier text null`, `official_url text not null`
- `created_at`; sem escrita por clientes.

#### `compliance_source_versions`
- `id uuid`, `source_id uuid not null`, `version_label text not null`
- `official_identifier text null`, `official_url text not null`
- `published_at date null`, `effective_from date null`, `effective_until date null` — datas legais confirmadas na fonte; NULL significa desconhecido, não inferido.
- `review_status text not null`: `draft | reviewed | withdrawn`
- `reviewed_by text null`, `reviewed_at timestamptz null`, `review_note text null`
- UNIQUE `(source_id, version_label)`; CHECK coerência temporal e revisão completa quando reviewed. A revisão da fonte não substitui a revisão profissional do requisito derivado.

#### `compliance_obligations`
- `id uuid`, `source_version_id uuid not null`, `article_reference text not null`
- `source_excerpt text null`, `obligation_summary text not null`, `nature text not null`
- `created_at`; FK para versão da fonte. A referência à versão da fonte é imutável; mudança da fonte exige nova obrigação/versão conforme decisão do ERD.

#### `compliance_requirements`
- `id uuid`, `obligation_id uuid not null`, `requirement_code text not null unique`
- `requirement_kind text not null`: `legal_text | authority_guidance | professional_interpretation | internal_policy`
- `created_at`.

#### `compliance_requirement_versions`
- `id uuid`, `requirement_id uuid not null`, `version_number integer not null`
- `title text not null`, `requirement_text text not null`, `scope_note text null`
- `status text not null`: `draft | in_review | published | withdrawn`
- `source_version_id uuid not null` (ou FK não redundante validada através da obrigação, se esta mantiver a versão de fonte); `supersedes_version_id uuid null`
- `created_by uuid not null`, `created_at timestamptz not null`
- `reviewer_reference text null`, `reviewer_qualification_note text null`, `reviewed_at timestamptz null`, `review_reason text null`
- `published_by uuid null`, `published_at timestamptz null`, `withdrawn_by uuid null`, `withdrawn_at timestamptz null`, `withdrawal_reason text null`
- UNIQUE `(requirement_id, version_number)`; CHECK: published exige revisor, data de revisão, publicador e data de publicação; withdrawn exige actor, data e motivo.
- Conteúdo de versão publicada/retirada é imutável. Correcções criam nova versão com `supersedes_version_id`; não existe regressão de publicada para draft.
- Só o Administrador Global publica, depois de revisão profissional identificada. Revisor e publicador são actores distintos; o sistema regista a referência/qualificação declarada, não certifica credenciais.

#### `compliance_requirement_version_events`
- Entidade append-only para submissão, devolução, revisão, publicação e retirada; inclui versão, estado anterior/novo, actor, timestamp do servidor e motivo. FKs e unicidade têm de impedir evento sem transição válida.

### Relação, avaliação e acções

#### `compliance_requirement_controls`
- `id uuid`, `workspace_id uuid not null`, `requirement_version_id uuid not null`, `control_id uuid not null`
- Não contém estado de aplicabilidade: é uma relação operacional entre a versão do requisito e o controlo.
- UNIQUE `(id, workspace_id, requirement_version_id)`; UNIQUE `(workspace_id, requirement_version_id, control_id)`.
- FK composta `(control_id, workspace_id)` → `compliance_controls(id, workspace_id)`.
- FK composta `(requirement_version_id)` → catálogo global. Uma RPC/trigger de escrita valida que a versão está `published` no momento de criar a relação. Retirar a versão impede novas relações/avaliações, mas não apaga relações históricas.
- A coluna `requirement_version_id` é mantida na relação para permitir FKs compostas que provem igualdade de versão na avaliação.

#### `compliance_requirement_applicability`
- Cada linha é uma decisão imutável, não um registo mutável de estado actual. Campos: `id uuid`, `workspace_id uuid not null`, `requirement_version_id uuid not null`, `decision_number integer not null check (decision_number > 0)`, `status text not null` (`pending | applicable | not_applicable`), `reason text null`, `decided_by uuid not null`, `decided_at timestamptz not null`, `created_at timestamptz not null`.
- UNIQUE `(id, workspace_id, requirement_version_id)`; UNIQUE `(workspace_id, requirement_version_id, decision_number)`.
- FK composta `(requirement_version_id)` → versão global. Cada nova decisão insere uma linha com número sequencial; não actualiza nem elimina decisões anteriores.
- A primeira linha por workspace/versão é `pending` e pode ter motivo introdutório; `applicable` e `not_applicable` exigem fundamento não vazio. `pending` nunca permite avaliação `conformant`.
- A RPC serializa decisões por workspace/versão, atribui `decision_number` e valida membership, capacidade e módulo activo. A decisão actual é a de maior número; não manter flag mutável `is_current`.
- A decisão inicial `pending` é materializada de forma preguiçosa no primeiro acesso de cada workspace à versão publicada. A RPC faz insert idempotente sob transacção, protegido por `UNIQUE (workspace_id, requirement_version_id)` para a decisão inicial (ou chave equivalente que distinga a decisão inicial das decisões subsequentes). Até existir a decisão inicial, qualquer avaliação é recusada. Não é necessário percorrer todos os workspaces durante a publicação.

#### `compliance_assessments`
- `id uuid`, `workspace_id uuid not null`, `requirement_version_id uuid not null`, `requirement_control_id uuid not null`, `applicability_decision_id uuid not null`
- `assessment_status text not null`: `not_assessed | not_verified | conformant | partially_conformant | non_conformant`
- `assessment_reason text not null`, `scope_note text null`
- `assessed_by uuid not null`, `assessed_at timestamptz not null`, `created_at timestamptz not null`.
- UNIQUE `(id, workspace_id)` e, se necessário para FKs descendentes, UNIQUE `(id, workspace_id, requirement_version_id)`.
- FK composta `(requirement_control_id, workspace_id, requirement_version_id)` → `compliance_requirement_controls(id, workspace_id, requirement_version_id)`.
- FK composta `(applicability_decision_id, workspace_id, requirement_version_id)` → `compliance_requirement_applicability(id, workspace_id, requirement_version_id)`. Estas duas FKs impedem estruturalmente que avaliação associe controlo e decisão de aplicabilidade de versões diferentes ou workspaces diferentes.
- RPC/trigger valida que a decisão referenciada é a mais recente e tem estado `applicable` antes de aceitar `conformant`; para qualquer estado, bloqueia nova avaliação quando a versão não está actualmente `published`. Uma avaliação histórica conserva a decisão exacta mesmo após nova decisão ou retirada posterior.
- Cada decisão é uma nova linha; não actualizar avaliações anteriores.

#### `compliance_assessment_events`
- `id uuid`, `workspace_id uuid not null`, `assessment_id uuid not null`
- `event_type text not null`, `previous_state jsonb null`, `new_state jsonb not null`
- `reason text not null`, `actor_id uuid not null`, `created_at`
- FK composta; sem UPDATE/DELETE.

#### `compliance_gaps`
- `id uuid`, `workspace_id uuid not null`, `assessment_id uuid not null`
- `description text not null`, `priority text not null`: `low | medium | high | critical`
- `status text not null default 'open'`: `open | in_progress | resolved | accepted`
- `created_by uuid`, `created_at`, `updated_at`; FK composta para avaliação.

#### `compliance_actions`
- `id uuid`, `workspace_id uuid not null`, `gap_id uuid not null`
- `title text not null`, `description text null`, `responsible_user_id uuid null` (UUID histórico; RPC valida membership actual antes de atribuir)
- `due_at date null`, `status text not null default 'open'`: `open | in_progress | completed | cancelled`
- `created_by uuid`, `created_at`, `updated_at`; FK composta para lacuna.

#### `compliance_action_events`
- `id uuid`, `workspace_id uuid not null`, `action_id uuid not null`
- `event_type text not null`, `previous_state jsonb null`, `new_state jsonb not null`
- `reason text not null`, `actor_id uuid not null`, `created_at`
- FK composta; sem UPDATE/DELETE.

## 4. Capacidade de avaliador

A atribuição é independente do papel Core. Owner/Editor/Viewer não são avaliadores por defeito.

- `compliance_evaluator_assignments`: `id`, `workspace_id`, `member_user_id`, `granted_by`, `granted_at`, `revoked_at`, `revoked_by`, `reason`; uma única atribuição activa por membro/workspace.
- `compliance_evaluator_events`: eventos append-only de concessão/revogação/utilização, com actor, membro, tipo, motivo e timestamp.
- Não criar FK que impeça remover para sempre uma membership. A RPC só concede capacidade se existir membership actual no workspace; ao remover membro, revogar atribuições activas e emitir evento antes da eliminação. O UUID histórico permanece nos eventos.
- A operação de avaliação verifica membership actual, atribuição activa e workspace em cada chamada.

## 5. Estados e regras de coerência

- `not_applicable` e `applicable` exigem fundamento e autor/data na entidade `compliance_requirement_applicability`.
- Aplicabilidade é independente do controlo; a mesma decisão não é duplicada por cada controlo ligado ao requisito.
- Só versões `published` podem ser usadas em novas relações/avaliações; versões `withdrawn` permanecem disponíveis apenas para leitura histórica.
- `conformant` não pode coexistir com aplicabilidade `pending` ou `not_applicable`.
- `partially_conformant` e `non_conformant` exigem lacuna aberta ou justificação de resolução.
- Ausência de evidência não produz `conformant`.
- Revisões e eventos são criados na mesma transacção da alteração corrente.
- `article_30_exception_claimed` não é inferido pelo número de trabalhadores.

## 6. Itens deliberadamente fora desta migração

1. Bucket e tabela `compliance_evidence`: especificação F1b de Storage e validação de ficheiros ainda por fechar.
2. Exportações: snapshot/manifesto e checksum exigem contrato documental privado F1c.
3. Activação global, selector de Administração Global e dados de demonstração. As rotas/UI parciais existentes não constituem autorização de utilização; o acesso permanece bloqueado enquanto a fundação F1 não for aprovada.
4. Catálogo jurídico publicado ou requisitos sem revisão profissional.
5. Incidentes, direitos dos titulares, AIPD/DPIA, NIS2, DORA e AI Act como workflows.

## 7. Portas antes do DDL

- [x] Confirmar chave `UNIQUE (workspace_id, user_id)` em `workspace_members`; os campos históricos de responsável/avaliador não bloqueiam remoção de membership.
- [x] Confirmar helpers `private.workspace_can_read(uuid)`, `private.workspace_can_write(uuid)` e `private.is_fkt_global_admin()`; os três são `SECURITY DEFINER`, executáveis por `authenticated` e não por `anon`.
- [x] Confirmar que `compliance` permanece apenas como slug histórico nas constraints e que as RPCs de Administração Global excluem o módulo dos allow-lists.
- [ ] Definir política de retenção por categoria antes de dados reais/piloto; não assumir retenção ilimitada.
- [x] Fechar o contrato de chaves compostas: avaliação referencia a mesma versão/workspace na relação requisito–controlo e na decisão de aplicabilidade; decisões são linhas imutáveis sequenciais.
- [ ] Fechar e testar transições draft/in_review/published/withdrawn, imutabilidade após publicação, revisão profissional separada do publicador e histórico append-only.
- [ ] Confirmar que uma nova versão publicada cria uma decisão de aplicabilidade pendente, sem copiar decisões/avaliações anteriores.
- [ ] Validar com profissional de privacidade a distinção dos campos do artigo 30.º, n.os 1 e 2, incluindo `processing_categories` por responsável associado e regras condicionais por papel.
- [ ] Rever se os campos opcionais de categorias de titulares/dados são necessários no registo do subcontratante e evitar obrigatoriedade indevida.
- [ ] Completar testes pgTAP positivos/negativos para isolamento, viewer, membro sem atribuição, avaliador revogado, módulo inactivo e histórico imutável. Cobertura parcial adicionada em `supabase/tests/fkt_compliance_f1_authorization.test.sql`; isolamento básico, recusa de Viewer/externo, módulo inactivo, alteração cross-workspace via RPC e imutabilidade UPDATE/DELETE passaram em pgTAP no commit `33d2fd85352a071cf8aad4a8f3ae72f2c20745da` (run `51952868157`). A matriz SEC-01 a SEC-26 permanece aberta.
- [ ] Executar apenas em CI/local; sem aplicação remota.

## 8. Resultado da auditoria read-only — 04/12/2026

Na Supabase única, foram confirmadas as colunas base:
- `workspaces(id, user_id, modulo, created_at, updated_at, name)`;
- `workspace_members(id, workspace_id, user_id, role, created_at, updated_at)`;
- `workspace_modules(id, workspace_id, module_slug, is_active, activated_at, activated_by, created_at, updated_at)`.

A consulta de constraints confirmou `UNIQUE (workspace_id, user_id)`, `PRIMARY KEY (id)`, FK para `workspaces` com `ON DELETE CASCADE` e CHECK de papéis owner/editor/viewer. Não existe `UNIQUE (id, workspace_id)`. O contrato de remoção de membership terá de revogar atribuições activas e registar o evento antes de remover o membro.

Nenhuma escrita foi executada na Supabase remota.


## 9. Reconciliação read-only com a Supabase única — 04/12/2026

**Projecto confirmado:** `gllrqrqonwuacjxbtgnp` (FKT - Facts Knowledge Tool), PostgreSQL 17.6.1, estado `ACTIVE_HEALTHY`.

Consultas read-only executadas directamente na base de dados:

- [x] Antes de F1, não existiam tabelas `public.compliance_*` nem funções `public.compliance_*`; continuam ausentes na Supabase oficial em 26/12/2026.
- [x] A última migração registada é `20261204152816 publish_fkt_user_manual_faq`.
- [x] A constraint `workspace_modules_slug_check` conserva `compliance` como slug histórico; os dois registos correspondentes estão desactivados.
- [x] `workspaces_modulo_check` aceita apenas `juridico`, `canil`, `dev`, `obras` e `inspect`; não aceita `compliance`.
- [x] Os helpers `private.workspace_can_read(uuid)`, `private.workspace_can_write(uuid)` e `private.is_fkt_global_admin()` são SECURITY DEFINER; `anon` não tem EXECUTE e `authenticated` tem EXECUTE. `is_fkt_global_admin` usa `search_path = ''`; os outros dois usam `search_path = pg_catalog, public, auth`. Esta diferença fica registada para revisão de hardening antes de expor novas RPCs.
- [x] As policies existentes de `workspaces` e `workspace_members` aplicam helpers privados de autorização e restringem operações a membros/papéis autorizados.

**Consequência actualizada em 05/12/2026:** Compliance já não é apenas uma entrada de suporte: existe uma fundação F1 candidata na `main`, com tabelas, RPCs, RLS/grants declarados e interface limitada ao perfil organizacional e registo de tratamentos. A migração não está confirmada como aplicada remotamente; o módulo permanece sem activação. Catálogo normativo, controlos, avaliações, acções e evidências não estão demonstrados como fluxos completos.

### Ajustes obrigatórios antes do DDL

1. Rever a relação entre o campo legado `workspaces.modulo` e o catálogo actual `workspace_modules`. Não alargar mecanicamente ambas as constraints: definir qual é a fonte de verdade para novos workspaces e preservar compatibilidade dos registos existentes.
2. Quando a migração de domínio for criada, declarar explicitamente os privilégios de schema/tabela e RLS. A Data API já não expõe automaticamente novas tabelas públicas por defeito; não presumir exposição só por criar tabelas.
3. Manter `compliance` fora dos allow-lists administrativos e do selector até existir migração validada, RPCs, testes e autorização de activação. Não remover o slug das constraints sem plano de migração dos registos históricos.
4. A migração deve ser criada no ambiente local através do fluxo oficial do Supabase CLI e validada localmente/CI. Não usar `apply_migration` nem `execute_sql` para alterar produção nesta fase.

### Portas ainda abertas

- [ ] Decisão documentada sobre `workspaces.modulo` versus `workspace_modules`.
- [ ] Revisão profissional dos campos e regras condicionais do artigo 30.º, n.os 1 e 2.
- [ ] Política de retenção por categoria, incluindo evidências, arquivo e eliminação.
- [ ] Contrato F1b de Storage: bucket privado, caminhos vinculados a workspace/registo, MIME allowlist, tamanho máximo, checksum, antivírus/inspecção quando disponível, URLs assinados curtos, remoção lógica e retenção.
- [ ] Matriz pgTAP SEC-01 a SEC-26 com testes positivos e negativos.
- [x] Migração candidata F1, grants mínimos, RLS e RPCs presentes na `main`.
- [ ] Confirmar execução da migração F1 em base local limpa e CI, com evidência ligada ao commit. A última execução falhou em três asserções administrativas devido à ordem de reaplicação das migrations no workflow; corrigido em `bfd8398`, aguardar o resultado de `51951576099`.
- [ ] Validar a interface com sessões reais e papéis autorizados; confirmar o comportamento após aplicação da migração.

### Nota sobre Supabase Data API

O changelog oficial da Supabase indica que, desde 30/10/2026, novas tabelas deixam de ser automaticamente expostas à Data API. A migração terá de configurar explicitamente o acesso necessário, sem conceder privilégios genéricos, e manter RLS activa. Referência: https://supabase.com/changelog?types=breaking-change

Nenhuma escrita ou alteração de schema F1 foi executada na Supabase remota. As únicas alterações remotas posteriores foram a desactivação autorizada dos dois registos de Compliance e a aplicação das duas migrations de bloqueio administrativo (`fkt_compliance_activation_guard` e `fkt_compliance_activation_listing_guard`).
