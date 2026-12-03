# FKT Inspect — dicionário físico de dados

> **Estado actualizado — 03/12/2026:** este dicionário contém secções históricas e notas de estado que foram ultrapassadas por integrações posteriores. Para o estado real do repositório e da única Supabase, prevalece [FKT Inspect — reconciliação entre arquitectura e implementação](fkt-inspect-implementation-reconciliation.md), incluindo as actualizações de 02/12/2026. Não usar descrições históricas deste ficheiro como prova de estado actual.

**Estado da proposta original:** a descrição seguinte foi redigida antes das integrações subsequentes e está desactualizada. A monitorização, higienização e restantes domínios indicados na reconciliação foram entretanto implementados; consultar o documento de reconciliação antes de qualquer decisão técnica. Este dicionário continua a ser referência histórica de modelo, não prova autónoma do estado actual nem autorização para aplicar DDL.  
**Âmbito:** gestão HACCP operacional de um estabelecimento de restauração, com auditorias integradas.  
**Regra de segurança:** não aplicar propostas à BD remota sem revisão do esquema Core, RLS/GRANT, migrações locais, pgTAP e autorização explícita.

## 1. Convenções físicas

- Schema: `public` para tabelas de negócio; funções privilegiadas em `private`.
- PK: `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`.
- Identificadores de tenant: `inspect_organisation_id uuid NOT NULL`; acrescentar `establishment_id uuid NOT NULL` em todos os dados operacionais específicos de local.
- Usar FKs compostas `(id, inspect_organisation_id)` e, quando aplicável, `(id, inspect_organisation_id, establishment_id)` para impedir ligações entre tenants/estabelecimentos.
- Datas de evento: `occurred_at timestamptz NOT NULL`; registo no servidor: `created_at timestamptz NOT NULL DEFAULT now()`. Quando o utilizador declara hora de recolha, preservar ambos.
- Autoria: `created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT`; preencher/validar por trigger ou RPC no servidor. Nunca aceitar actor/tenant do browser como autoridade.
- Dados mutáveis usam `created_at/created_by/updated_at/updated_by`; eventos históricos são append-only e não têm UPDATE/DELETE concedidos.
- Quantidades: `numeric(12,3)`; valores de medição: `numeric(12,4)`; dinheiro não pertence a este domínio.
- Códigos externos e números de lote não são globalmente únicos. A unicidade é sempre contextual.
- Não guardar dados relacionais essenciais em JSONB. JSONB é permitido apenas para snapshots/exportação ou payload auxiliar não relacional.
- Todas as enumerações usam CHECK explícito ou tabela de referência versionada; não criar enums PostgreSQL prematuramente.
- Não criar soft-delete para eventos. Entidades de configuração podem ter `status` e datas de vigência.

## 2. Carteira, identidades e estabelecimento

### 2.1 `inspect_organisations` — já existe na migração de fundação
Campos confirmados: `id uuid PK`, `workspace_id uuid UNIQUE NOT NULL FK workspaces`, `organisation_type text CHECK consultant/operator/hybrid`, `display_name varchar/text NOT NULL`, `status text`, `created_at`, `created_by`, `updated_at`, `updated_by`. Tem UNIQUE `(id, workspace_id)`.

### 2.2 `inspect_parties` — já existe na Fase 1; expansão funcional pendente
Representa pessoa singular/colectiva ou entidade identificável no contexto da organização Inspect.
- `id uuid PK`
- `inspect_organisation_id uuid NOT NULL FK inspect_organisations`
- `party_type text NOT NULL CHECK ('person','legal_entity','public_entity','other')`
- `display_name text NOT NULL CHECK length(trim) 2..200`
- `legal_name text NULL`
- `tax_country_code char(2) NULL`
- `tax_identifier text NULL` — opcional; guardar apenas se necessário e com controlo de acesso.
- `status text NOT NULL CHECK ('active','inactive','archived')`
- auditoria de criação/actualização.
- UNIQUE `(id, inspect_organisation_id)`; índice parcial por identificador fiscal normalizado, apenas quando preenchido, com unicidade por organização e país.
- Não presumir que duas parties com o mesmo nome são a mesma entidade.

### 2.3 `inspect_clients` — existente, extensão
Manter os campos existentes; adicionar `party_id uuid NULL`.
- FK composta `(party_id, inspect_organisation_id) -> inspect_parties(id, inspect_organisation_id)`.
- NULL permitido durante reconciliação; não inferir party com base em `display_name`.
- Depois de validar dados reais, decidir se `party_id` passa a NOT NULL numa migração posterior.

### 2.4 `inspect_establishments` — existente, extensão
Manter os campos existentes; adicionar:
- `operator_party_id uuid NULL`
- FK composta `(operator_party_id, inspect_organisation_id) -> inspect_parties(id, inspect_organisation_id)`.
- `operator_identification_status text NOT NULL DEFAULT 'pending' CHECK ('pending','identified','not_applicable')`.
- `operator_verified_at timestamptz NULL`, `operator_verified_by uuid NULL FK auth.users`.
- CHECK: estado `identified` exige `operator_party_id IS NOT NULL`; estado `pending` não declara identidade confirmada.
- O operador é distinto do cliente contratual. Pode coincidir, mas a BD não o assume.

### 2.5 `inspect_client_establishments` — já existe na Fase 2
Manter relação N:M temporal de carteira. A vigência usa intervalo `[valid_from, valid_until)`; impedir sobreposições para a mesma organização/cliente/estabelecimento. Não usar esta relação como prova de quem explora legalmente o restaurante.

### 2.6 `inspect_establishment_memberships` — definida em migração local; não aplicada à produção
Atribui utilizadores às funções do restaurante, sem criar membership Core nem conceder acesso operacional por defeito. A migração `20261128220000_fkt_inspect_establishment_structure.sql` cria a tabela e as políticas RLS; a autorização comportamental é coberta por `fkt_inspect_establishment_membership_authorization.test.sql`. A migração permanece em revisão e não deve ser aplicada remotamente antes de CI e aprovação explícita.
- `id uuid PK`, `inspect_organisation_id uuid NOT NULL`, `establishment_id uuid NOT NULL`, `user_id uuid NOT NULL FK auth.users`
- `role text NOT NULL CHECK ('manager','haccp_responsible','staff')`
- `valid_from timestamptz NOT NULL`, `valid_until timestamptz NULL`, `status text CHECK ('active','revoked','expired')`
- `granted_by uuid NOT NULL FK auth.users`, `created_at timestamptz`.
- FKs compostas para estabelecimento; CHECK de intervalo; índice por `(establishment_id,user_id,valid_from)`.
- Impedir atribuições sobrepostas iguais por utilizador/função/estabelecimento. Uma pessoa pode acumular funções.
- Consultores/auditores mantêm atribuições específicas nos modelos de auditoria/concessão externa; não usar estes papéis de restaurante para lhes dar acesso implícito.

## 3. Plano HACCP e conteúdo versionado

### 3.1 `inspect_food_safety_plans`
Um plano estável por estabelecimento e âmbito.
- `id uuid PK`, `inspect_organisation_id uuid NOT NULL`, `establishment_id uuid NOT NULL`
- `plan_code text NOT NULL`, `title text NOT NULL`, `scope_description text NULL`
- `status text CHECK ('draft','active','suspended','archived')`
- A versão corrente é obtida pela versão com estado `published`; não guardar ponteiro redundante em `current_published_version_id`.
- `created_at/created_by/updated_at/updated_by`
- UNIQUE `(id, inspect_organisation_id, establishment_id)`; UNIQUE `(establishment_id, plan_code)`.
- FK composta para estabelecimento.

### 3.2 `inspect_food_safety_plan_versions`
- `id uuid PK`, `inspect_organisation_id uuid NOT NULL`, `establishment_id uuid NOT NULL`, `plan_id uuid NOT NULL`
- `version_number integer NOT NULL CHECK > 0`
- `status text CHECK ('draft','in_review','approved','published','superseded','withdrawn')`
- `valid_from timestamptz NULL`, `valid_until timestamptz NULL`
- `prepared_by uuid FK auth.users`, `approved_by uuid FK auth.users NULL`, `approved_at timestamptz NULL`
- `external_validator_name text NULL`, `external_validator_qualification text NULL`, `validation_evidence_document_id uuid NULL`
- `snapshot jsonb NOT NULL DEFAULT '{}'` apenas para reprodução exacta/exportação; os dados técnicos permanecem normalizados.
- `content_hash text NULL`, `created_at/created_by`.
- UNIQUE `(plan_id,version_number)`, UNIQUE `(id,inspect_organisation_id,establishment_id,plan_id)`.
- Índice único parcial em `(plan_id) WHERE status = 'published'`; a RPC de publicação muda a versão anterior para `superseded` e publica a nova na mesma transacção.
- Publicada/aprovada não pode ser editada; nova alteração cria versão nova. A publicação deve ocorrer por RPC transaccional e validar que só há uma versão corrente.

### 3.3 Conteúdo da versão
Todas as tabelas seguintes têm `inspect_organisation_id`, `establishment_id`, `plan_version_id`, PK UUID e FK composta para a versão:
- `inspect_processes`: `code`, `name`, `description`, `sequence_no`, `status`.
- `inspect_process_steps`: `process_id`, `step_code`, `name`, `description`, `sequence_no`; FK composta para processo da mesma versão.
- `inspect_hazards`: `process_step_id`, `hazard_category`, `description`, `cause`, `severity_basis`, `likelihood_basis`, `risk_assessment`, `significance_decision`, `decision_justification`.
- `inspect_control_measures`: `hazard_id`, `measure_type`, `description`, `responsible_role`, `verification_method`, `corrective_reference`.
- `inspect_control_parameters`: `control_measure_id`, `parameter_code`, `parameter_name`, `comparison_operator`, `lower_value numeric(12,4) NULL`, `upper_value numeric(12,4) NULL`, `text_value text NULL`, `unit_code text NULL`, `limit_class text CHECK ('legal','guidance','validated_plan','internal')`, `source_reference text`, `source_version text`, `applicability text`, `effective_from/effective_until`.
- CHECK em parâmetros: não aceitar limites numéricos invertidos; exigir pelo menos um valor numérico ou textual; não aceitar unidade numérica sem valor numérico.
- A classificação legal/orientação/plano/interno é explícita. Não codificar valores universais no software.

### 3.4 `inspect_haccp_documents`
- `id`, tenant/local/versão, `document_type`, `title`, `storage_path`, `mime_type`, `byte_size`, `sha256`, `uploaded_by`, `uploaded_at`, `valid_from`, `valid_until`.
- Storage privado; path inclui organização/estabelecimento e UUID, nunca nome de ficheiro fornecido como caminho.
- FK para versão; sem URL pública permanente.

## 4. Áreas, equipamentos e monitorização

### 4.1 `inspect_areas`
`id`, tenant/local, `code`, `name`, `description`, `status`, datas/autoria. UNIQUE `(establishment_id,code)`.

### 4.2 `inspect_equipment`
`id`, tenant/local, `area_id`, `equipment_type`, `code`, `name`, `manufacturer`, `model`, `serial_number`, `status`, `installed_at`, `retired_at`, datas/autoria. FK composta para área; UNIQUE parcial por código activo dentro do estabelecimento. Não impor tipo ou intervalo de temperatura universal.

### 4.3 `inspect_monitoring_controls`
Liga uma medida de controlo do plano a um objecto observado.
- `id`, tenant/local, `plan_version_id`, `control_measure_id`, `equipment_id NULL`, `area_id NULL`, `control_code`, `title`, `method`, `frequency_value integer`, `frequency_unit text CHECK ('minute','hour','day','week','event')`, `local_time time NULL`, `due_window_minutes integer NULL`, `is_active boolean`.
- CHECK exige equipamento ou área; ambos podem ser nulos apenas se o controlo for geral e isso estiver explicitamente modelado. Frequência positiva.
- A versão do plano determina os parâmetros. Não guardar limites duplicados nesta tabela.

### 4.4 `inspect_monitoring_assignments`
`id`, tenant/local, `monitoring_control_id`, `user_id`, `valid_from`, `valid_until`, `assigned_by`, `status`. FK composta para controlo e utilizador auth. Atribuição temporal; índice para tarefas activas.

### 4.5 `inspect_monitoring_tasks`
Instância devida, não é a medição. A tarefa preserva `plan_version_id` e snapshot da instrução/controlo apresentado, mesmo depois de uma nova versão do plano ser publicada.
- `id`, tenant/local, `monitoring_control_id`, `scheduled_for timestamptz`, `due_until timestamptz NULL`
- `status CHECK ('pending','completed','missed','waived','cancelled')`
- `waiver_reason text NULL`, `generated_at timestamptz`, `completed_at timestamptz NULL`
- UNIQUE `(monitoring_control_id,scheduled_for)`; CHECK waiver exige motivo.
- Não criar tarefas em massa infinitas; geração por janela temporal idempotente via função/worker.

### 4.6 `inspect_monitoring_records`
Registo de execução/medição, imutável depois de submetido.
- `id`, tenant/local, `task_id`, `monitoring_control_id`, `plan_version_id`, `control_parameter_id`
- `observed_value numeric(12,4) NULL`, `observed_text text NULL`, `unit_code text NULL`
- `observed_at timestamptz NOT NULL`, `recorded_at timestamptz NOT NULL DEFAULT now()`, `recorded_by uuid NOT NULL`
- `is_retroactive boolean NOT NULL DEFAULT false`, `retroactive_reason text NULL`
- `result_status CHECK ('within_limit','deviation','not_applicable','not_verifiable')`, `comment text NULL`, `submitted_at timestamptz NULL`
- Snapshot obrigatório do parâmetro aplicado: `parameter_snapshot jsonb NOT NULL` com operador, limites/valor, unidade, classificação, fonte e versão. Snapshot não substitui FK.
- CHECK: registo retroactivo exige justificação; resultado quantitativo exige valor; resultado não aplicável exige motivo.
- UNIQUE `(id,inspect_organisation_id,establishment_id)`; índice por local/observed_at e por task_id.
- Não permitir UPDATE/DELETE depois de submetido; correcção através de evento.

### 4.7 `inspect_monitoring_record_events`
Append-only: `id`, tenant/local, `monitoring_record_id`, `event_type CHECK ('correction_requested','corrected','reviewed','rejected','voided')`, `previous_value jsonb`, `new_value jsonb`, `reason text NOT NULL`, `actor_id`, `occurred_at`, `created_at`. FK composta para registo. Sem UPDATE/DELETE para authenticated.

## 5. Higienização

### 5.1 `inspect_cleaning_plans`
Tenant/local, versão do plano, `code`, `name`, `area_id`, `method`, `products_description`, `frequency_value`, `frequency_unit`, `status`, vigência. A frequência é definida no plano aprovado, não pelo sistema.

### 5.2 `inspect_cleaning_tasks`
Instância programada: tenant/local, `cleaning_plan_id`, `plan_version_id`, `scheduled_for`, `due_until`, `status CHECK ('pending','completed','missed','waived','cancelled')`, `waiver_reason`, `instruction_snapshot jsonb`, `generated_at`. UNIQUE `(cleaning_plan_id,scheduled_for)`. A tarefa mantém a versão e instrução mostradas no momento da geração.

### 5.3 `inspect_cleaning_records`
Execução: tenant/local, `cleaning_task_id`, `performed_at`, `recorded_at`, `performed_by`, `result_status CHECK ('completed','incomplete','failed')`, `products_used text NULL`, `dilution_or_method text NULL`, `comment`, `is_retroactive boolean`, `retroactive_reason text NULL`, `submitted_at`, datas/autoria. Evidências em tabela de anexos com Storage privado. Uma tarefa concluída exige registo válido; execução retroactiva exige motivo e evento auditável.

## 6. Fornecedores, recepção e rastreabilidade

### 6.1 `inspect_suppliers`
Tenant/local, `party_id NULL`, `display_name`, `supplier_reference`, `status`, datas/autoria. FK composta para party, quando exista. UNIQUE parcial por referência não vazia dentro do estabelecimento. Não guardar informação comercial desnecessária.

### 6.2 `inspect_food_products`
Tenant/local, `product_code`, `name`, `description`, `category`, `storage_condition_text`, `allergen_information`, `status`, datas/autoria. UNIQUE `(establishment_id,product_code)`. A ficha não substitui a rotulagem/documentação do fornecedor.

### 6.3 `inspect_receipts`
Cabeçalho de recepção: tenant/local, `supplier_id`, `received_at`, `recorded_at`, `received_by`, `delivery_reference`, `overall_status CHECK ('accepted','partially_accepted','rejected','pending_review')`, `notes`. Uma recepção contém uma ou mais linhas.

### 6.4 `inspect_receipt_items`
Tenant/local, `receipt_id`, `food_product_id`, `quantity numeric(12,3) NULL`, `unit_code NULL`, `temperature_value numeric(12,4) NULL`, `temperature_unit text NULL`, `condition_status CHECK ('accepted','rejected','pending')`, `rejection_reason`, `evidence_reference`. CHECK: quantidade e unidade ambas preenchidas ou ambas nulas. O código de lote do fornecedor pertence ao lote, não à linha da recepção. Uma linha pode originar vários lotes através de `inspect_lot_receipt_items`.

### 6.5 `inspect_lots`
Tenant/local, `food_product_id`, `internal_lot_code`, `supplier_lot_code NULL`, `origin_type CHECK ('supplier','internal_preparation','transformation')`, `received_on date NULL`, `prepared_at timestamptz NULL`, `expiry_date date NULL`, `status CHECK ('active','blocked','consumed','discarded','recalled')`, `quantity numeric(12,3) NULL`, `unit_code NULL`, datas/autoria. CHECK: quantidade e unidade ambas preenchidas ou ambas nulas. UNIQUE `(establishment_id,internal_lot_code)`; não impor unicidade global ao lote do fornecedor.

### 6.6 `inspect_lot_receipt_items`
Ligação N:M entre lotes e linhas de recepção: `receipt_item_id`, `lot_id`, `quantity numeric(12,3) NULL`, `unit_code NULL`. UNIQUE `(receipt_item_id,lot_id)`; FKs compostas no mesmo tenant/local.

### 6.7 `inspect_lot_transformations` e `inspect_lot_transformation_inputs`
Transformação/preparação que gera lote interno:
- transformação: `id`, tenant/local, `output_lot_id`, `process_step_id NULL`, `performed_at`, `performed_by`, `description`, `procedure_version_id`.
- inputs: `transformation_id`, `input_lot_id`, `quantity numeric(12,3) NULL`, `unit_code NULL`; CHECK: quantidade e unidade ambas preenchidas ou ambas nulas.
- Um lote resultante pode ter várias entradas; um lote de entrada pode alimentar várias transformações. CHECK impede que output_lot_id também seja input na mesma transformação.
- FKs compostas impedem cruzamento de estabelecimento. Não é um livro de stock.

### 6.8 `inspect_lot_events` — implementação física actual
A tabela real já integrada na `main` tem `inspect_organisation_id`, `establishment_id`, `lot_id`, `event_type`, `event_at`, `actor_id` e `payload jsonb`, com FK composta para o lote. O histórico é append-only, com trigger que rejeita UPDATE/DELETE e sem escrita directa concedida a `authenticated`.

Tipos automáticos actuais: `created`, `status_changed`, `receipt_linked`, `transformation_recorded`, `transformation_input_linked` e `package_opened`. A migração `20261130033000_fkt_inspect_lot_operation_events.sql` acrescenta `used`, `returned` e `discarded`, criados exclusivamente pela RPC `inspect_record_lot_operation`.
- A RPC valida sessão, membership, papel, estado activo do lote, motivo e par opcional quantidade/unidade. `used` admite `manager`, `haccp_responsible` e `staff`; `returned` e `discarded` exigem `manager` ou `haccp_responsible`.
- `returned` só se aplica a lote de fornecedor e regista a devolução à origem identificada no lote.
- Estes eventos não alteram quantidade, saldo ou estado do lote. Não são um livro de stock.
- Transferências não estão implementadas: exigem primeiro definir se significam mudança de localização no mesmo estabelecimento ou transferência entre estabelecimentos, com destino relacional e autorização próprios. Não registar uma transferência como texto livre.
- Para relações críticas, manter FKs dedicadas/tabelas de ligação; o payload é apenas detalhe complementar.

### 6.9 `inspect_product_life_records`
Abertura/preparação de embalagem ou produto sem transformação de lote:
`id`, tenant/local, `food_product_id`, `source_lot_id NULL`, `internal_label_code`, `opened_at`, `prepared_at NULL`, `use_by_at NULL`, `procedure_version_id`, `performed_by`, `status CHECK ('active','consumed','discarded','expired')`, `closed_at NULL`, `close_reason NULL`.
CHECK exige source_lot_id ou justificação de origem não rastreável; prazo de utilização deriva de procedimento configurado e é preservado. Não inventar prazos por categoria.

## 7. Não conformidades e acções correctivas transversais

### 7.1 `inspect_nonconformities`
Entidade de tratamento formal:
- `id`, tenant/local, `reference_code`, `title`, `description`, `severity_code text` — classificação interna configurável, não classificação legal universal.
- `status CHECK ('open','contained','action_assigned','awaiting_verification','closed','reopened','cancelled')`
- `detected_at`, `detected_by`, `owner_user_id NULL`, `due_at NULL`, `closed_at NULL`, `closure_reason NULL`.
- UNIQUE `(establishment_id,reference_code)`.
- Não duplicar finding da auditoria; criar ligação tipada à origem.

### 7.2 Ligações tipadas de origem
Tabelas de ligação separadas por tipo, com FK composta real para a origem e para a NC:
- `inspect_nc_monitoring_sources` -> `monitoring_record_id`;
- `inspect_nc_cleaning_sources` -> `cleaning_record_id`;
- `inspect_nc_receipt_sources` -> `receipt_item_id`;
- `inspect_nc_lot_sources` -> `lot_event_id`;
- `inspect_nc_audit_sources` -> `finding_id`;
- acrescentar origens tipadas para validades, óleos e verificações de equipamento antes do DDL operacional.

**Cardinalidade fechada:** uma NC pode agregar várias origens; cada registo de origem pode estar ligado a, no máximo, uma NC durante o seu ciclo de vida. Assim, cada tabela de ligação tem UNIQUE no FK da origem, mas NÃO tem UNIQUE em `nonconformity_id`. Não usar `source_type + source_id` como relação principal.

### 7.3 `inspect_corrective_actions`
`id`, tenant/local, `nonconformity_id`, `action_type CHECK ('containment','correction','corrective_action','verification')`, `description`, `assigned_to`, `due_at`, `status CHECK ('pending','in_progress','submitted','verified','rejected','cancelled')`, `completed_at`, `verified_by`, `verified_at`, `verification_result`, `created_at/created_by`.
- Não permitir que quem executa a acção valide a sua eficácia, salvo excepção configurada e auditada.
- Eventos de estado em `inspect_corrective_action_events`, append-only, com estado anterior/novo, actor, instante e motivo.

## 8. Auditorias e integração

Manter os modelos existentes `inspect_audits`, `inspect_findings`, evidências, medições e submissões conforme as issues #161/#163/#165/#167.
- Uma auditoria referencia `establishment_id` e, opcionalmente, `plan_version_id` concreta.
- Um finding pode originar uma NC formal por FK tipada; não duplicar o finding nem a evidência.
- Auditorias consultam amostras de registos operacionais por referências tipadas, respeitando atribuição e concessão explícita.
- A submissão de auditoria continua snapshot/hash imutável.

## 9. Integridade, índices e retenção

1. FKs compostas em todas as relações tenant/local.
2. Índices B-tree nas FKs, colunas de estado e datas de pesquisa; índices parciais para registos activos.
3. Índices GIN só para pesquisa real de JSONB snapshot, após justificar a consulta.
4. Exclusion constraint temporal, ou trigger transaccional com advisory lock se extensão GiST não for aprovada, para membership e vigências.
5. Tarefas geradas com chave natural única para idempotência.
6. Não permitir cascatas destrutivas em dados operacionais; usar RESTRICT. Eventos append-only sem DELETE.
7. Definir política de retenção com enquadramento legal/contratual antes de configurar expurgo; não escolher prazo arbitrário.
8. Anexos: bucket privado, limites MIME/tamanho, hash, autorização por registo pai, download assinado de curta duração.

## 10. RLS e GRANT — desenho obrigatório

- `anon`: sem acesso a todas as tabelas operacionais.
- `authenticated`: GRANT mínimo por tabela; RLS activada e FORCE ROW LEVEL SECURITY quando compatível com o modelo de funções.
- Gerente: gestão de configuração/utilizadores e leitura operacional do estabelecimento.
- Responsável HACCP: gestão do plano e controlos, revisão de registos e NC.
- Colaborador: só tarefas atribuídas e criação de execução/desvio; sem UPDATE/DELETE de histórico submetido.
- Consultor: apenas por grant explícito, com estabelecimento, domínios, operações e período definidos.
- Auditor: apenas amostras/conteúdo atribuídos à auditoria, sem acesso geral ao histórico operacional.
- Workspace owner/admin não tem acesso automático ao conteúdo operacional.
- RPC SECURITY DEFINER só para operações transaccionais que não possam ser garantidas por RLS; `search_path` fixo, validação de `auth.uid()`, sem actor/tenant recebido do cliente, EXECUTE revogado de PUBLIC/anon e concedido apenas a authenticated quando aplicável.
- Cada tabela deve ter testes positivos e negativos para organização, estabelecimento, perfil, atribuição revogada e acesso externo.

## 11. Decisões de arquitectura fechadas para o MVP

As decisões seguintes fecham o desenho técnico. Não substituem validação profissional dos planos, parâmetros e procedimentos aplicados em cada restaurante.

1. **Parties e isolamento:** `inspect_parties` é local à organização Inspect. Não haverá identidade global partilhada entre consultoras no MVP. A duplicação de uma entidade legal em duas organizações é intencional e protege o isolamento entre clientes. Cada organização mantém a sua própria ficha e evidências; não há pesquisa transversal por NIF. Dentro da mesma organização, cliente e operador podem apontar para a mesma party.
2. **Operador alimentar:** `inspect_establishments.operator_party_id` aponta para party da mesma organização. Em modo operador directo, a organização cria a party da sua própria entidade. Em modo consultoria, cria/associa a party do operador. A relação comercial de cliente não determina o operador.
3. **Geração de tarefas:** geração persistida on-demand por RPC, idempotente e limitada a uma janela de datas. A RPC avança um watermark por controlo sob lock transaccional, cria instâncias em falta e não duplica `(monitoring_control_id, scheduled_for)`. O dashboard invoca-a ao abrir tarefas; tarefas vencidas são classificadas como `missed` quando consultadas/actualizadas. Não exigir Supabase Cron para o MVP. Se o volume justificar, migrar depois para geração agendada sem alterar o modelo de tarefa.
4. **Quantidades:** quantidade e unidade são opcionais na recepção e nos lotes no MVP; quando uma é preenchida, a outra é obrigatória. São obrigatórias apenas em processos de transformação/preparação em que o procedimento do estabelecimento as exija. O FKT não é inventário nem sistema de balanço de massas.
5. **Não conformidades:** uma NC pode agregar várias origens tipadas. Cada origem operacional pode estar ligada a uma única NC durante todo o seu ciclo de vida; se voltar a ocorrer, reabre-se a NC existente ou cria-se uma nova origem/evento, não uma duplicação silenciosa. As tabelas tipadas de origem têm UNIQUE sobre o identificador de origem e FK real. Um finding de auditoria pode originar NC sem duplicar finding/evidência.
6. **Perfis do MVP:** gerente, responsável HACCP e colaborador são os três papéis internos. Consultor e auditor continuam a usar atribuições/grants específicos já previstos no modelo de auditoria/partilha, não são novos papéis gerais do restaurante. Uma pessoa pode acumular funções.
7. **Registos retroactivos:** permitidos no MVP, mas exigem motivo, distinguem `observed_at` de `recorded_at`, são visualmente identificados e geram evento auditável. Não impor um limite temporal universal; o estabelecimento pode configurar uma janela máxima. Sem janela configurada, só responsável HACCP/gerente podem submeter retroactivos.
8. **Óleos alimentares:** incluídos no MVP como registo manual simples ligado ao equipamento/zona de fritura: tipo de evento (verificação, filtração, substituição/eliminação), instante, actor, observação e evidência opcional. Não incluir sensores, análise laboratorial, limiares legais codificados nem gestão de resíduos avançada. Frequência e critérios são definidos pelo plano/procedimento do estabelecimento.

## 12. Ajustamentos obrigatórios ao esquema físico

- Usar cursores separados com FKs reais: `inspect_monitoring_schedule_cursors(monitoring_control_id PK/FK, tenant/local, generated_through, updated_at)` e `inspect_cleaning_schedule_cursors(cleaning_plan_id PK/FK, tenant/local, generated_through, updated_at)`. Não usar `schedule_type + schedule_id` polimórfico.
- Adicionar CHECK de paridade quantidade/unidade em `inspect_receipt_items`, `inspect_lot_receipt_items` e inputs de transformação.
- Criar `inspect_oil_control_records`: tenant/local, `equipment_id` ou `area_id`, `event_type CHECK ('check','filter','replace','dispose')`, `occurred_at`, `recorded_at`, `performed_by`, `result_text`, `measurement_value NULL`, `measurement_unit NULL`, `notes`, `evidence_document_id NULL`; paridade valor/unidade; sem limiares universais.
- Nas tabelas tipadas de origem NC, permitir várias origens por `nonconformity_id` e aplicar UNIQUE ao FK da origem. Uma origem permanece ligada à mesma NC, mesmo após fecho/reabertura.
- O estado `missed` é actualizado pela RPC transaccional de geração/consulta apenas depois de `due_until`; não marcar tarefas como perdidas antes de terminar a janela.
- Definir explicitamente qual o plano de higienização e versão aplicável a cada tarefa; a execução preserva snapshot da instrução/produto/método que foi apresentado ao colaborador.
- A publicação de versão HACCP e a geração de tarefas têm de ocorrer por RPC transaccional, com lock e testes de concorrência.

## 13. Questões que permanecem dependentes de validação externa

Não bloqueiam o desenho relacional, mas bloqueiam a publicação de configurações HACCP concretas:
- perigos significativos, limites críticos, frequências, métodos e responsáveis de cada estabelecimento;
- prazos de conservação após abertura/preparação;
- critérios e frequência de controlo de óleos;
- campos obrigatórios por categoria de produto/recepção;
- retenção documental e prazos aplicáveis a cada tipo de registo.

Estes elementos são parametrizados por estabelecimento e versão do plano, e validados por profissional competente. Não são valores predefinidos pelo FKT.

## 14. Critérios para aprovar este dicionário

- [ ] Cada tabela tem tenant/local e FKs compostas aplicáveis.
- [ ] Campos e estados são validados com fluxos reais.
- [ ] Relações de origem de NC estão definidas e testáveis.
- [ ] Plano publicado e registos submetidos são imutáveis.
- [ ] RLS/GRANT está descrita por tabela/operação, não apenas por perfil genérico.
- [ ] Esquema Core e migrações reais foram comparados antes de SQL.
- [ ] Testes pgTAP cobrem isolamento e transições.
- [ ] Profissional HACCP e restaurante piloto validam o conteúdo operacional.


## 15. Precisões físicas adicionais

### 15.1 Cursores de geração sem FKs polimórficas

Não usar uma tabela genérica `schedule_type + schedule_id` sem FK real. Criar:
- `inspect_monitoring_schedule_cursors`: `monitoring_control_id uuid PRIMARY KEY`, tenant/local, `generated_through timestamptz NOT NULL`, `updated_at`; FK composta para `inspect_monitoring_controls`.
- `inspect_cleaning_schedule_cursors`: `cleaning_plan_id uuid PRIMARY KEY`, tenant/local, `generated_through timestamptz NOT NULL`, `updated_at`; FK composta para `inspect_cleaning_plans`.

A RPC bloqueia a linha do cursor, gera apenas a janela em falta e avança o cursor na mesma transacção. A unicidade da tarefa continua a ser a última defesa contra duplicados.

### 15.2 Versionamento e publicação do plano

A versão corrente não é guardada como ponteiro editável no plano. É a única versão com estado `published`, garantida por índice único parcial por plano. A RPC de publicação:
1. valida a versão e os campos obrigatórios;
2. confirma aprovação/validação técnica exigida para aquele estabelecimento;
3. marca a versão publicada anterior como `superseded`;
4. publica a nova versão e define a vigência;
5. gera snapshot/hash e regista actor/instante;
6. faz tudo numa transacção.

Os filhos do plano usam FK composta para a versão e não podem ser alterados depois de publicada.

### 15.3. Regras de paridade e cardinalidade

- Em recepção, lote e input de transformação: `quantity IS NULL = (unit_code IS NULL)`.
- Uma recepção tem uma ou mais linhas; uma linha pode originar vários lotes; cada ligação lote/linha tem quantidade opcional.
- Uma transformação tem um lote de saída e uma ou mais linhas de entrada; impedir que o lote de saída seja também um input da mesma transformação.
- Uma NC tem uma ou mais origens tipadas; cada origem pode estar associada a uma única NC. A FK da origem é UNIQUE na tabela de ligação.
- Não usar `reference_type/reference_id` como relação de integridade; apenas FKs reais.

### 15.4. Dependência Core e estado de produção

Estado confirmado em 28/11/2026: a fundação Inspect e as relações da carteira estão aplicadas no projecto remoto único. A Fase 3 de permissões da carteira foi integrada pela PR #189 e aplicada pela migração `20261128193443_fkt_inspect_portfolio_permissions`. As cinco tabelas da carteira têm RLS activa; `anon` não tem privilégios; não há DELETE directo; a escrita autenticada é limitada por policies e GRANTs por coluna.

A existência da fundação e das permissões da carteira NÃO significa que o módulo esteja disponível para uso operacional. O domínio HACCP descrito neste dicionário continua proposta técnica: ainda não existem tabelas/fluxos para planos, tarefas, medições, higienização, recepção, lotes, validades, óleos e NC. A activação pública/selector continua bloqueada até implementação e validação desses fluxos.


## 16. Revisão de coerência do dicionário — 28/11/2026

- `inspect_parties` e `inspect_client_establishments` já existem fisicamente; as expansões de identidade/operador e memberships operacionais continuam pendentes.
- Uma NC agrega várias origens tipadas; a unicidade pertence à origem, não à FK `nonconformity_id`.
- A severidade é uma classificação interna configurável/versionada, não uma enumeração universal fixa. A escala concreta fica para validação do processo e do piloto (#176).
- Antes do DDL, completar origens de NC para validade, óleo e verificações de equipamento, e clarificar a cardinalidade de execução por tarefa (uma tarefa pode exigir mais de um parâmetro/leitura?).
- O documento funcional também menciona `inspect_equipment_checks` e `inspect_cleaning_products`; faltam especificações físicas completas destas entidades e das respectivas relações. Não as omitir da reconciliação do modelo.
- `inspect_control_parameters` precisa de relação composta que prove que o parâmetro pertence à mesma `control_measure_id`/versão de plano do `inspect_monitoring_control`; a descrição actual deve tornar essa integridade explícita.
- A referência `validation_evidence_document_id` na versão do plano e a FK do documento à própria versão podem criar dependência circular; resolver a ordem de criação e a regra de validação antes de DDL (por exemplo, entidade/evento de validação separado ou FK diferida cuidadosamente testada).


## 17. Implementação inicial de monitorização — PR #208

A primeira fatia física implementa as seguintes tabelas:
- `inspect_monitoring_controls`: controlo recorrente ligado a medida e parâmetro de uma versão publicada, com alvo exclusivo de área ou equipamento, frequência e janela de execução.
- `inspect_monitoring_assignments`: atribuição temporal de controlo a membro do estabelecimento.
- `inspect_monitoring_schedule_cursors`: cursor por controlo, sem FK polimórfica.
- `inspect_monitoring_tasks`: instâncias de execução com unicidade por controlo/instante e snapshot de instrução/parâmetro/local.
- `inspect_monitoring_records`: leitura submetida com actor, instante observado e registado, unidade e snapshot da regra.
- `inspect_monitoring_record_events`: eventos append-only de submissão e correcção.

A migração acrescenta chaves únicas compostas para provar que o parâmetro pertence à mesma medida e versão do controlo e que o registo pertence à mesma tarefa/controlo. A geração é feita por `inspect_generate_monitoring_tasks`, com janela máxima de 14 dias e limite de 5000 tarefas por chamada. A submissão é feita por `inspect_submit_monitoring_record`; a correcção é feita por `inspect_correct_monitoring_record` e cria evento sem alterar o registo original.

A implementação inicial suporta frequências recorrentes em minutos, horas, dias e semanas. Não cria tarefas por evento. A PR #208 foi integrada na main; a migração de monitorização ainda não foi aplicada à BD remota.


## 18. Primeira implementação de higienização — PR #210

A migração `20261129130000_fkt_inspect_cleaning_hygiene.sql` prepara a primeira fatia de higienização, ainda sem aplicação à BD remota.

Entidades:
- `inspect_cleaning_plans`: plano recorrente por estabelecimento, ligado a uma versão HACCP publicada, área ou equipamento, método, produtos descritos e frequência definida pelo operador.
- `inspect_cleaning_assignments`: atribuições temporais a membros activos do estabelecimento.
- `inspect_cleaning_schedule_cursors`: cursor próprio com FK real, sem associação polimórfica.
- `inspect_cleaning_tasks`: tarefas geradas on-demand, com unicidade por plano/instante e snapshot da instrução.
- `inspect_cleaning_records`: execução com autor, instante, resultado, produtos/método usados e motivo para registo retroactivo.
- `inspect_cleaning_record_events`: histórico append-only para submissão e correcções.

As RPCs `inspect_generate_cleaning_tasks`, `inspect_submit_cleaning_record` e `inspect_correct_cleaning_record` controlam geração idempotente, submissão e correcção auditada. A janela de geração é limitada a 14 dias e 5000 tarefas por chamada. Os registos originais não são sobrescritos.

A primeira fatia não inclui catálogo estruturado de produtos de limpeza, anexos/evidências, alertas, desvios/NC, relatórios nem interface de utilização. Produtos e métodos são capturados em texto no registo. Não são definidos produtos, concentrações, tempos de contacto, frequências ou limites universais pelo FKT.

**Estado:** migração e teste pgTAP preparados na branch da PR #210. CI e reconstrução local ainda por validar. Não aplicar à BD remota sem revisão SQL/RLS e autorização explícita.


## Correcção de estado — 01/12/2026

As notas históricas de 28/11 nas secções anteriores que descrevem HACCP, monitorização, higienização, recepção e rastreabilidade como propostas por implementar estão desactualizadas. Estes domínios operacionais estão implementados e aplicados na única Supabase. O serviço de evidências operacionais está agora publicado para monitorização, higienização, recepção e artigos recebidos. Não confundir este serviço com o domínio genérico de evidências de auditoria, que continua pendente. O estado actual é mantido em `fkt-inspect-implementation-reconciliation.md`.
