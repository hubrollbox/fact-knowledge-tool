# FKT Inspect — contrato canónico de não conformidades e acções correctivas

**Estado:** contrato de implementação para revisão; não é migração SQL e não autoriza alterações à Supabase remota.

**Âmbito:** issues #165 e #179. Um único motor para desvios operacionais e não conformidades de auditoria.

## 1. Decisão de modelo

A entidade central é `inspect_nonconformities`. Não criar um segundo motor baseado em `inspect_findings` para o mesmo ciclo de vida.

- Uma não conformidade (NC) pode agregar várias origens.
- Cada registo de origem pode estar associado a, no máximo, uma NC activa/histórica durante o ciclo de vida definido.
- As relações são tipadas por FKs reais; nunca `source_type + source_id` como única ligação.
- O registo operacional/auditado original não é alterado para representar a NC.
- A classificação é interna e configurável; não codificar escalas legais universais.

### 1.1 Entidade `inspect_nonconformities`

Campos mínimos propostos:
- `id uuid PK`, `inspect_organisation_id uuid NOT NULL`, `establishment_id uuid NOT NULL`;
- `reference_code text NOT NULL`, `title text NOT NULL`, `description text NOT NULL`;
- `severity_code text NULL` (vocabulário configurável, não legal);
- `status text NOT NULL`: `open | contained | action_assigned | awaiting_verification | closed | reopened | cancelled`;
- `detected_at timestamptz NOT NULL`, `detected_by uuid NOT NULL`;
- `owner_user_id uuid NULL`, `due_at timestamptz NULL`;
- `closed_at timestamptz NULL`, `closure_reason text NULL`;
- `created_at/created_by`, `updated_at/updated_by` quando editável.
- UNIQUE `(establishment_id, reference_code)`; FKs compostas para organização/estabelecimento; CHECKs de estado/fecho; índices por organização, estabelecimento, estado e prazo.

O identificador do actor é sempre derivado no servidor de `auth.uid()`; nunca confiar em actor, organização ou estabelecimento enviados como autoridade pelo browser.

### 1.2 Ligações tipadas — fase inicial

Criar tabelas de ligação separadas, cada uma com FK composta à NC e à origem no mesmo estabelecimento/organização:

| Ligação | Origem confirmada no esquema actual |
|---|---|
| `inspect_nc_monitoring_sources` | `inspect_monitoring_records(id, inspect_organisation_id, establishment_id)` |
| `inspect_nc_cleaning_sources` | `inspect_cleaning_records(id, inspect_organisation_id, establishment_id)` |
| `inspect_nc_receipt_sources` | `inspect_receipt_items(id, inspect_organisation_id, establishment_id)` |
| `inspect_nc_lot_sources` | `inspect_lot_events(id, inspect_organisation_id, establishment_id)` |
| `inspect_nc_audit_sources` | `inspect_audit_results(id, inspect_organisation_id, audit_id)`, com garantia adicional de que a auditoria pertence ao mesmo estabelecimento |

Cada tabela de ligação:
- tem PK própria ou PK composta NC/origem;
- tem UNIQUE na FK da origem para impedir duas NC para o mesmo registo de origem;
- não tem UNIQUE em `nonconformity_id`, permitindo várias origens por NC;
- preserva `linked_at` e `linked_by` (actor servidor).

A especificação anterior mencionava `finding_id`; esse objecto ainda não existe no esquema remoto. Nesta fase, a origem de auditoria é o resultado de critério (`inspect_audit_results`). Se for necessário um conceito separado de finding, terá de ser justificado como entidade distinta, não como segundo motor de NC.

### Constraints físicas verificadas na Supabase (02/12/2026)

As seguintes chaves compostas existem efectivamente no catálogo remoto:

- Monitorização: `inspect_monitoring_records_id_scope_unique` — UNIQUE `(id, inspect_organisation_id, establishment_id)`.
- Higienização: `inspect_cleaning_records_id_scope_unique` — UNIQUE `(id, inspect_organisation_id, establishment_id)`.
- Linhas de recepção: `inspect_receipt_items_id_inspect_organisation_id_establishm_key` — UNIQUE `(id, inspect_organisation_id, establishment_id)`.
- Resultados de auditoria: `inspect_audit_results_id_audit_org_unique` — UNIQUE `(id, audit_id, inspect_organisation_id)`.
- Auditorias: `inspect_audits_id_org_establishment_unique` — UNIQUE `(id, inspect_organisation_id, establishment_id)`.
- Estabelecimentos: `inspect_establishments_id_org_unique` — UNIQUE `(id, inspect_organisation_id)`.

**Excepção identificada:** `inspect_lot_events` tem PK apenas em `id`; não tem UNIQUE `(id, inspect_organisation_id, establishment_id)`. Para a ligação tipada manter integridade composta, a migração terá de acrescentar essa chave candidata (sem alterar os dados de negócio; o id já é PK) ou usar outra relação que prove a correspondência evento/lote/escopo sem trigger frágil. A opção proposta é acrescentar a UNIQUE composta e testar a migração.

Para a origem de auditoria, a tabela de ligação deve guardar `audit_id`, `establishment_id`, `inspect_organisation_id` e `audit_result_id`; aplicar FK a `inspect_audit_results(id,audit_id,inspect_organisation_id)` e FK a `inspect_audits(id,inspect_organisation_id,establishment_id)`. Isto impede associar um resultado de outra auditoria ou estabelecimento.

Para monitorização, higienização e linhas de recepção, a ligação guarda o id da origem, organização e estabelecimento e usa a UNIQUE composta da origem correspondente. Para eventos de lote, a migração tem primeiro de criar e validar a chave UNIQUE composta indicada acima.

Não inferir FKs apenas a partir de nomes/colunas. A migração local deve ainda confirmar todas as colunas, NULLability, índices e policies antes de executar pgTAP.

### 1.3 Acções e verificações

`inspect_corrective_actions`:
- `id`, organização/estabelecimento, `nonconformity_id`;
- `action_type`: `containment | correction | corrective_action | verification`;
- descrição, responsável interno/externo, prazo, estado;
- `completed_at`, `verified_by`, `verified_at`, `verification_result`;
- timestamps e actor.

Estados propostos: `pending | in_progress | submitted | verified | rejected | cancelled`.

Regras:
- distinguir contenção, correcção pontual e acção correctiva;
- “declarada concluída” não significa “eficácia verificada”;
- quem executa não valida a eficácia da própria acção, salvo excepção configurada e auditada;
- reabertura não elimina verificações anteriores.

`inspect_corrective_action_events` é append-only, com estado anterior/novo, actor, instante e motivo. As verificações de eficácia são também registos append-only, com autor, data, resultado e justificação.

### 1.4 Evidências

Reutilizar `inspect-evidencias` e o serviço existente de evidências; não criar bucket paralelo. Evidências da acção/NC devem usar relações tipadas a `inspect_audit_evidence` ou a uma futura entidade de evidência comum, conforme decisão de integração. Não copiar ficheiros nem criar metadados duplicados sem necessidade.

O acesso externo é sempre à resposta submetida e aos anexos explicitamente publicados/concedidos; nunca dá acesso directo à edição da NC ou da acção interna.

## 2. Autorização e histórico

- Internos: membership Inspect activa, papel Core compatível e âmbito de estabelecimento; auditores têm também de ter atribuição activa na auditoria quando a origem é auditoria.
- Externos: apenas grants activos na auditoria/publicação concreta e permissões explícitas de resposta/anexo.
- Viewer/observer: leitura no âmbito autorizado; sem escrita.
- Cada RPC valida actor, membership, atribuição/grant, organização, estabelecimento e transição.
- Sem CRUD indiscriminado. RLS activa na criação; GRANT mínimo; funções privilegiadas apenas em schema não exposto, `search_path` fixo, actor de `auth.uid()` e EXECUTE restrito.
- Eventos e verificações sem UPDATE/DELETE concedidos ao cliente.

## 3. Fases de implementação

1. **Foundation NC:** tabela central, estados, constraints, RLS/GRANT e testes pgTAP de isolamento.
2. **Origens tipadas:** auditoria/resultados, monitorização, higienização, recepção/linhas e eventos de lote.
3. **Acções:** contenção, correcção, acção correctiva, responsáveis, prazos e eventos append-only.
4. **Verificação:** verificação independente, eficácia, encerramento e reabertura.
5. **UI interna:** lista por estabelecimento, detalhe, timeline, origens, responsáveis e prazos.
6. **Portal externo:** resposta e evidência limitadas à publicação/grant; teste de revogação.
7. **Relatórios:** incluir origem, resposta e verificação, sem expor notas internas.

Cada fase tem migração própria, testes locais/CI e revisão. Não aplicar remotamente sem autorização explícita.

## 4. Lacunas confirmadas na Supabase em 02/12/2026

Consulta read-only à única Supabase do FKT:
- não existem tabelas `inspect_nonconformities`, `inspect_findings`, `inspect_corrective_actions` ou tabelas de ligação de origens NC;
- não existem funções públicas com nomes correspondentes ao motor NC/acções correctivas;
- as tabelas de origem operacionais e de auditoria listadas na secção 1.2 existem, mas as constraints compostas exactas devem ser inspeccionadas antes de gerar DDL.

Logo, o motor NC ainda não está implementado na BD remota. Este documento fecha a decisão de arquitectura, não a implementação funcional.

## 5. Decisões em aberto antes do DDL

- Confirmar a cardinalidade e ciclo de vida da ligação de origem: uma origem não pode ser associada a uma segunda NC após encerramento, ou pode ser reaberta/reutilizada? A regra proposta é manter a ligação histórica única e reabrir a mesma NC.
- Definir vocabulário de gravidade por organização, sem valores legais predefinidos.
- Definir se uma NC pode existir sem origem tipada (p.ex. observação manual); proposta: não no MVP, excepto criação manual com motivo e actor auditável.
- Definir matriz exacta de papéis internos para abrir, atribuir, executar, verificar e fechar.
- Definir a integração de evidência sem duplicar `inspect_record_evidence` e `inspect_audit_evidence`.

