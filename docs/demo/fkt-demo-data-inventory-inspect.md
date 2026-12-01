# FKT Demo — inventário de dados Inspect

**Data:** 01-12-2026  
**Base verificada:** Supabase FKT `gllrqrqonwuacjxbtgnp` (consulta read-only)  
**Código de referência:** `main` em `24c4884e2d0c161dce2e1748e7a9122014ce4ff5`

Este bloco cobre o módulo Inspect, obrigatório no conjunto de demonstração. O inventário físico dos restantes módulos está em `fkt-demo-data-inventory-core-modules.md`. Estes documentos são mapas de schema e referências de UI; não afirmam que os módulos estejam validados para uso profissional/HACCP.

## 1. Regras para os dados Demo

- Todos os registos devem pertencer exclusivamente à organização Inspect associada ao workspace Demo.
- O workspace Demo é identificado por `app_metadata.fkt_demo = true` e `app_metadata.fkt_demo_workspace_id = workspace.id`; nunca pelo nome do workspace, email ou `user_metadata`.
- Não criar contas, enviar emails, notificações externas, pagamentos ou dados fora do workspace Demo.
- Dados de exemplo devem ser claramente rotulados como **DEMO / ILUSTRATIVO — não validado para operação HACCP**.
- Não inventar limites legais, frequências obrigatórias ou critérios universais. Valores de controlo fictícios devem ser identificados como parâmetros internos de demonstração e nunca apresentados como conformidade legal.
- Usar RPCs para publicação HACCP, geração/submissão/correcção de monitorização e higienização, finalização de recepções, registo de lotes, transformações, aberturas e operações. Não inserir directamente eventos append-only.
- O seed/reset deve ser idempotente e limitado a IDs pertencentes à organização Demo; não apagar dados por nome de utilizador, email ou prefixo genérico.
- A migração `20261201103000_restrict_prepared_module_activation.sql` continua pendente em produção. Não executar provisionamento real até revisão e aplicação autorizada.

## 2. Páginas e RPCs observadas

### InspectCleaning.tsx
- Tabelas: `inspect_areas`, `inspect_cleaning_assignments`, `inspect_cleaning_plans`, `inspect_cleaning_record_events`, `inspect_cleaning_records`, `inspect_cleaning_tasks`, `inspect_equipment`, `inspect_establishment_memberships`, `inspect_establishments`, `inspect_food_safety_plan_versions`
- RPCs: `inspect_correct_cleaning_record`, `inspect_generate_cleaning_tasks`, `inspect_submit_cleaning_record`

### InspectDashboard.tsx
- Tabelas: `inspect_client_establishments`, `inspect_clients`, `inspect_establishments`, `inspect_organisations`
- RPCs: nenhuma detectada

### InspectEstablishmentSetup.tsx
- Tabelas: `inspect_areas`, `inspect_equipment`, `inspect_establishment_memberships`, `inspect_establishments`
- RPCs: nenhuma detectada

### InspectHaccpPlanEditor.tsx
- Tabelas: `inspect_control_measures`, `inspect_control_parameters`, `inspect_establishment_memberships`, `inspect_establishments`, `inspect_food_safety_plan_versions`, `inspect_food_safety_plans`, `inspect_haccp_version_events`, `inspect_hazards`, `inspect_process_steps`, `inspect_processes`
- RPCs: `inspect_approve_publish_haccp_version`, `inspect_create_haccp_plan`, `inspect_create_haccp_version`, `inspect_submit_haccp_version`

### InspectLotTransformation.tsx
- Tabelas: `inspect_establishment_memberships`, `inspect_establishments`, `inspect_food_products`, `inspect_lots`, `inspect_organisations`
- RPCs: `inspect_record_lot_transformation`

### InspectMonitoring.tsx
- Tabelas: `inspect_areas`, `inspect_control_measures`, `inspect_control_parameters`, `inspect_equipment`, `inspect_establishment_memberships`, `inspect_establishments`, `inspect_food_safety_plan_versions`, `inspect_food_safety_plans`, `inspect_monitoring_assignments`, `inspect_monitoring_controls`, `inspect_monitoring_record_events`, `inspect_monitoring_records`, `inspect_monitoring_tasks`
- RPCs: `inspect_correct_monitoring_record`, `inspect_generate_monitoring_tasks`, `inspect_submit_monitoring_record`

### InspectReceiving.tsx
- Tabelas: `inspect_establishment_memberships`, `inspect_establishments`, `inspect_food_products`, `inspect_lot_receipt_items`, `inspect_organisations`, `inspect_receipt_items`, `inspect_receipts`, `inspect_suppliers`
- RPCs: `inspect_finalize_receipt`, `inspect_register_supplier_lot`

### InspectTraceability.tsx
- Tabelas: `inspect_establishments`, `inspect_lots`, `inspect_organisations`
- RPCs: `inspect_get_lot_traceability`, `inspect_record_lot_operation`

## 3. Estrutura física — 39 tabelas

A consulta ao catálogo encontrou 39 tabelas `inspect_*`; todas têm RLS activa. A lista seguinte contém as colunas, tipos, nulabilidade e defaults observados em produção. As colunas de auditoria que referem `auth.users` devem usar os quatro utilizadores Demo existentes; não criar utilizadores auxiliares.

### `inspect_areas`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `code` text NOT NULL
- `name` text NOT NULL
- `description` text
- `status` text NOT NULL DEFAULT `'active'::text`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_cleaning_assignments`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `cleaning_plan_id` uuid NOT NULL
- `user_id` uuid NOT NULL
- `valid_from` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `valid_until` timestamp with time zone
- `assigned_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `inspect_cleaning_plans`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `plan_id` uuid NOT NULL
- `plan_version_id` uuid NOT NULL
- `area_id` uuid
- `equipment_id` uuid
- `code` text NOT NULL
- `name` text NOT NULL
- `method` text NOT NULL
- `products_description` text
- `frequency_value` integer NOT NULL
- `frequency_unit` text NOT NULL
- `first_due_at` timestamp with time zone NOT NULL
- `due_window_minutes` integer
- `is_active` boolean NOT NULL DEFAULT `true`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_cleaning_record_events`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `cleaning_record_id` uuid NOT NULL
- `event_type` text NOT NULL
- `previous_value` jsonb
- `new_value` jsonb
- `reason` text NOT NULL
- `actor_id` uuid NOT NULL
- `occurred_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `inspect_cleaning_records`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `task_id` uuid NOT NULL
- `cleaning_plan_id` uuid NOT NULL
- `performed_at` timestamp with time zone NOT NULL
- `recorded_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `performed_by` uuid NOT NULL
- `result_status` text NOT NULL
- `products_used` text
- `dilution_or_method` text
- `comment` text
- `is_retroactive` boolean NOT NULL DEFAULT `false`
- `retroactive_reason` text
- `instruction_snapshot` jsonb NOT NULL
- `submitted_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `inspect_cleaning_schedule_cursors`
- `cleaning_plan_id` uuid NOT NULL
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `generated_through` timestamp with time zone NOT NULL
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `inspect_cleaning_tasks`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `cleaning_plan_id` uuid NOT NULL
- `scheduled_for` timestamp with time zone NOT NULL
- `due_until` timestamp with time zone
- `status` text NOT NULL DEFAULT `'pending'::text`
- `waiver_reason` text
- `instruction_snapshot` jsonb NOT NULL
- `generated_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `completed_at` timestamp with time zone

### `inspect_client_establishments`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `client_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `valid_from` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `valid_until` timestamp with time zone
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_clients`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `display_name` text NOT NULL
- `external_reference` text
- `notes` text
- `status` text NOT NULL DEFAULT `'active'::text`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid
- `party_id` uuid

### `inspect_control_measures`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `plan_id` uuid NOT NULL
- `plan_version_id` uuid NOT NULL
- `hazard_id` uuid NOT NULL
- `measure_type` text NOT NULL
- `description` text NOT NULL
- `responsible_role` text
- `verification_method` text
- `corrective_reference` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_control_parameters`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `plan_id` uuid NOT NULL
- `plan_version_id` uuid NOT NULL
- `control_measure_id` uuid NOT NULL
- `parameter_code` text NOT NULL
- `parameter_name` text NOT NULL
- `comparison_operator` text NOT NULL
- `lower_value` numeric
- `upper_value` numeric
- `text_value` text
- `unit_code` text
- `limit_class` text NOT NULL
- `source_reference` text
- `source_version` text
- `applicability` text
- `effective_from` timestamp with time zone
- `effective_until` timestamp with time zone
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_equipment`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `area_id` uuid
- `equipment_type` text NOT NULL
- `code` text NOT NULL
- `name` text NOT NULL
- `manufacturer` text
- `model` text
- `serial_number` text
- `status` text NOT NULL DEFAULT `'active'::text`
- `installed_at` date
- `retired_at` date
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_establishment_memberships`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `user_id` uuid NOT NULL
- `role` text NOT NULL
- `valid_from` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `valid_until` timestamp with time zone
- `granted_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_establishments`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `display_name` text NOT NULL
- `activity_description` text
- `address_line` text
- `postal_code` text
- `locality` text
- `country_code` character NOT NULL DEFAULT `'PT'::bpchar`
- `status` text NOT NULL DEFAULT `'active'::text`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid
- `operator_party_id` uuid
- `operator_identification_status` text NOT NULL DEFAULT `'pending'::text`
- `operator_verified_at` timestamp with time zone
- `operator_verified_by` uuid
- `time_zone` text

### `inspect_food_products`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `product_code` text
- `name` text NOT NULL
- `description` text
- `category` text
- `storage_condition_text` text
- `allergen_information` text
- `status` text NOT NULL DEFAULT `'active'::text`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_food_safety_plan_versions`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `plan_id` uuid NOT NULL
- `version_number` integer NOT NULL
- `status` text NOT NULL DEFAULT `'draft'::text`
- `version_note` text
- `valid_from` timestamp with time zone
- `valid_until` timestamp with time zone
- `prepared_by` uuid NOT NULL DEFAULT `auth.uid()`
- `approved_by` uuid
- `approved_at` timestamp with time zone
- `external_validator_name` text
- `external_validator_qualification` text
- `snapshot` jsonb NOT NULL DEFAULT `'{}'::jsonb`
- `content_hash` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `submitted_by` uuid
- `submitted_at` timestamp with time zone

### `inspect_food_safety_plans`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `plan_code` text NOT NULL
- `title` text NOT NULL
- `scope_description` text
- `status` text NOT NULL DEFAULT `'draft'::text`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_haccp_version_events`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `plan_id` uuid NOT NULL
- `plan_version_id` uuid NOT NULL
- `event_type` text NOT NULL
- `from_status` text
- `to_status` text NOT NULL
- `actor_id` uuid NOT NULL
- `snapshot_hash` text
- `note` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `inspect_hazards`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `plan_id` uuid NOT NULL
- `plan_version_id` uuid NOT NULL
- `process_step_id` uuid NOT NULL
- `hazard_category` text NOT NULL
- `description` text NOT NULL
- `cause` text
- `severity_basis` text
- `likelihood_basis` text
- `risk_assessment` text
- `significance_decision` text NOT NULL DEFAULT `'pending'::text`
- `decision_justification` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_lot_events`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `lot_id` uuid NOT NULL
- `event_type` text NOT NULL
- `event_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `actor_id` uuid NOT NULL
- `payload` jsonb NOT NULL DEFAULT `'{}'::jsonb`

### `inspect_lot_openings`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `lot_id` uuid NOT NULL
- `opened_at` timestamp with time zone NOT NULL
- `opened_quantity` numeric NOT NULL
- `unit_code` text NOT NULL
- `use_by_date` date NOT NULL
- `basis_type` text NOT NULL
- `basis_reference` text NOT NULL
- `notes` text
- `recorded_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `recorded_by` uuid NOT NULL DEFAULT `auth.uid()`

### `inspect_lot_receipt_items`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `lot_id` uuid NOT NULL
- `receipt_item_id` uuid NOT NULL
- `quantity` numeric
- `unit_code` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`

### `inspect_lot_transformation_inputs`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `transformation_id` uuid NOT NULL
- `input_lot_id` uuid NOT NULL
- `quantity` numeric
- `unit_code` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`

### `inspect_lot_transformations`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `output_lot_id` uuid NOT NULL
- `performed_at` timestamp with time zone NOT NULL
- `performed_by` uuid NOT NULL DEFAULT `auth.uid()`
- `description` text NOT NULL
- `procedure_reference` text
- `procedure_version` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`

### `inspect_lots`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `food_product_id` uuid NOT NULL
- `internal_lot_code` text NOT NULL
- `supplier_lot_code` text
- `origin_type` text NOT NULL
- `supplier_id` uuid
- `received_on` date
- `prepared_at` timestamp with time zone
- `expiry_date` date
- `status` text NOT NULL DEFAULT `'active'::text`
- `quantity` numeric
- `unit_code` text
- `notes` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_monitoring_assignments`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `monitoring_control_id` uuid NOT NULL
- `user_id` uuid NOT NULL
- `valid_from` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `valid_until` timestamp with time zone
- `assigned_by` uuid NOT NULL DEFAULT `auth.uid()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `inspect_monitoring_controls`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `plan_id` uuid NOT NULL
- `plan_version_id` uuid NOT NULL
- `control_measure_id` uuid NOT NULL
- `control_parameter_id` uuid NOT NULL
- `area_id` uuid
- `equipment_id` uuid
- `control_code` text NOT NULL
- `title` text NOT NULL
- `method` text NOT NULL
- `frequency_value` integer
- `frequency_unit` text NOT NULL
- `first_due_at` timestamp with time zone
- `due_window_minutes` integer
- `is_active` boolean NOT NULL DEFAULT `true`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_monitoring_record_events`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `monitoring_record_id` uuid NOT NULL
- `event_type` text NOT NULL
- `previous_value` jsonb
- `new_value` jsonb
- `reason` text NOT NULL
- `actor_id` uuid NOT NULL
- `occurred_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `inspect_monitoring_records`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `task_id` uuid NOT NULL
- `monitoring_control_id` uuid NOT NULL
- `plan_id` uuid NOT NULL
- `plan_version_id` uuid NOT NULL
- `control_measure_id` uuid NOT NULL
- `control_parameter_id` uuid NOT NULL
- `observed_value` numeric
- `observed_text` text
- `unit_code` text
- `observed_at` timestamp with time zone NOT NULL
- `recorded_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `recorded_by` uuid NOT NULL
- `is_retroactive` boolean NOT NULL DEFAULT `false`
- `retroactive_reason` text
- `result_status` text NOT NULL
- `comment` text
- `parameter_snapshot` jsonb NOT NULL
- `submitted_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`

### `inspect_monitoring_schedule_cursors`
- `monitoring_control_id` uuid NOT NULL
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `generated_through` timestamp with time zone NOT NULL
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`

### `inspect_monitoring_tasks`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `monitoring_control_id` uuid NOT NULL
- `scheduled_for` timestamp with time zone NOT NULL
- `due_until` timestamp with time zone
- `status` text NOT NULL DEFAULT `'pending'::text`
- `waiver_reason` text
- `instruction_snapshot` jsonb NOT NULL
- `generated_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `completed_at` timestamp with time zone

### `inspect_organisations`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `workspace_id` uuid NOT NULL
- `organisation_type` text NOT NULL
- `display_name` text NOT NULL
- `status` text NOT NULL DEFAULT `'active'::text`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_parties`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `party_type` text NOT NULL
- `display_name` text NOT NULL
- `legal_name` text
- `tax_country_code` character
- `tax_identifier` text
- `status` text NOT NULL DEFAULT `'active'::text`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_process_steps`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `plan_id` uuid NOT NULL
- `plan_version_id` uuid NOT NULL
- `process_id` uuid NOT NULL
- `step_code` text NOT NULL
- `name` text NOT NULL
- `description` text
- `sequence_no` integer NOT NULL DEFAULT `0`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_processes`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `plan_id` uuid NOT NULL
- `plan_version_id` uuid NOT NULL
- `code` text NOT NULL
- `name` text NOT NULL
- `description` text
- `sequence_no` integer NOT NULL DEFAULT `0`
- `status` text NOT NULL DEFAULT `'active'::text`
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_receipt_events`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `receipt_id` uuid NOT NULL
- `event_type` text NOT NULL
- `event_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `actor_id` uuid NOT NULL
- `payload` jsonb NOT NULL DEFAULT `'{}'::jsonb`

### `inspect_receipt_items`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `receipt_id` uuid NOT NULL
- `food_product_id` uuid NOT NULL
- `quantity` numeric
- `unit_code` text
- `temperature_value` numeric
- `temperature_unit` text
- `condition_status` text NOT NULL DEFAULT `'pending'::text`
- `rejection_reason` text
- `evidence_reference` text
- `notes` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

### `inspect_receipts`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `supplier_id` uuid NOT NULL
- `received_at` timestamp with time zone NOT NULL
- `recorded_at` timestamp with time zone NOT NULL DEFAULT `clock_timestamp()`
- `received_by` uuid NOT NULL DEFAULT `auth.uid()`
- `delivery_reference` text
- `overall_status` text NOT NULL DEFAULT `'pending_review'::text`
- `notes` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid
- `finalized_at` timestamp with time zone
- `finalized_by` uuid

### `inspect_suppliers`
- `id` uuid NOT NULL DEFAULT `gen_random_uuid()`
- `inspect_organisation_id` uuid NOT NULL
- `establishment_id` uuid NOT NULL
- `party_id` uuid
- `display_name` text NOT NULL
- `supplier_reference` text
- `status` text NOT NULL DEFAULT `'active'::text`
- `notes` text
- `created_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `created_by` uuid NOT NULL DEFAULT `auth.uid()`
- `updated_at` timestamp with time zone NOT NULL DEFAULT `now()`
- `updated_by` uuid

## 4. Relações e integridade

As relações abaixo foram extraídas de `pg_constraint`. As FKs compostas com `inspect_organisation_id` e `establishment_id` são essenciais: não podem ser substituídas por ligações apenas por ID, pois garantem o mesmo âmbito organizacional/estabelecimento.

- `inspect_areas.inspect_areas_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_areas.inspect_areas_establishment_org_fk`: `FOREIGN KEY (establishment_id, inspect_organisation_id) REFERENCES inspect_establishments(id, inspect_organisation_id) ON DELETE RESTRICT`
- `inspect_areas.inspect_areas_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_cleaning_assignments.inspect_cleaning_assignments_assigned_by_fkey`: `FOREIGN KEY (assigned_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_cleaning_assignments.inspect_cleaning_assignments_plan_fk`: `FOREIGN KEY (cleaning_plan_id, inspect_organisation_id, establishment_id) REFERENCES inspect_cleaning_plans(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_cleaning_assignments.inspect_cleaning_assignments_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_cleaning_plans.inspect_cleaning_plans_area_fk`: `FOREIGN KEY (area_id, inspect_organisation_id, establishment_id) REFERENCES inspect_areas(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_cleaning_plans.inspect_cleaning_plans_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_cleaning_plans.inspect_cleaning_plans_equipment_fk`: `FOREIGN KEY (equipment_id, inspect_organisation_id, establishment_id) REFERENCES inspect_equipment(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_cleaning_plans.inspect_cleaning_plans_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_cleaning_plans.inspect_cleaning_plans_version_fk`: `FOREIGN KEY (plan_version_id, inspect_organisation_id, establishment_id, plan_id) REFERENCES inspect_food_safety_plan_versions(id, inspect_organisation_id, establishment_id, plan_id) ON DELETE RESTRICT`
- `inspect_cleaning_record_events.inspect_cleaning_record_events_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_cleaning_record_events.inspect_cleaning_record_events_record_fk`: `FOREIGN KEY (cleaning_record_id, inspect_organisation_id, establishment_id) REFERENCES inspect_cleaning_records(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_cleaning_records.inspect_cleaning_records_performed_by_fkey`: `FOREIGN KEY (performed_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_cleaning_records.inspect_cleaning_records_plan_fk`: `FOREIGN KEY (cleaning_plan_id, inspect_organisation_id, establishment_id) REFERENCES inspect_cleaning_plans(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_cleaning_records.inspect_cleaning_records_task_fk`: `FOREIGN KEY (task_id, inspect_organisation_id, establishment_id, cleaning_plan_id) REFERENCES inspect_cleaning_tasks(id, inspect_organisation_id, establishment_id, cleaning_plan_id) ON DELETE RESTRICT`
- `inspect_cleaning_schedule_cursors.inspect_cleaning_schedule_cursors_plan_fk`: `FOREIGN KEY (cleaning_plan_id, inspect_organisation_id, establishment_id) REFERENCES inspect_cleaning_plans(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_cleaning_tasks.inspect_cleaning_tasks_plan_fk`: `FOREIGN KEY (cleaning_plan_id, inspect_organisation_id, establishment_id) REFERENCES inspect_cleaning_plans(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_client_establishments.inspect_client_establishments_client_org_fk`: `FOREIGN KEY (client_id, inspect_organisation_id) REFERENCES inspect_clients(id, inspect_organisation_id) ON DELETE RESTRICT`
- `inspect_client_establishments.inspect_client_establishments_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_client_establishments.inspect_client_establishments_establishment_org_fk`: `FOREIGN KEY (establishment_id, inspect_organisation_id) REFERENCES inspect_establishments(id, inspect_organisation_id) ON DELETE RESTRICT`
- `inspect_client_establishments.inspect_client_establishments_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_clients.inspect_clients_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_clients.inspect_clients_inspect_organisation_id_fkey`: `FOREIGN KEY (inspect_organisation_id) REFERENCES inspect_organisations(id) ON DELETE RESTRICT`
- `inspect_clients.inspect_clients_party_org_fk`: `FOREIGN KEY (party_id, inspect_organisation_id) REFERENCES inspect_parties(id, inspect_organisation_id) ON DELETE RESTRICT`
- `inspect_clients.inspect_clients_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_control_measures.inspect_control_measures_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_control_measures.inspect_control_measures_hazard_fk`: `FOREIGN KEY (hazard_id, inspect_organisation_id, establishment_id, plan_id, plan_version_id) REFERENCES inspect_hazards(id, inspect_organisation_id, establishment_id, plan_id, plan_version_id) ON DELETE RESTRICT`
- `inspect_control_measures.inspect_control_measures_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_control_parameters.inspect_control_parameters_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_control_parameters.inspect_control_parameters_measure_fk`: `FOREIGN KEY (control_measure_id, inspect_organisation_id, establishment_id, plan_id, plan_version_id) REFERENCES inspect_control_measures(id, inspect_organisation_id, establishment_id, plan_id, plan_version_id) ON DELETE RESTRICT`
- `inspect_control_parameters.inspect_control_parameters_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_equipment.inspect_equipment_area_scope_fk`: `FOREIGN KEY (area_id, inspect_organisation_id, establishment_id) REFERENCES inspect_areas(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_equipment.inspect_equipment_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_equipment.inspect_equipment_establishment_org_fk`: `FOREIGN KEY (establishment_id, inspect_organisation_id) REFERENCES inspect_establishments(id, inspect_organisation_id) ON DELETE RESTRICT`
- `inspect_equipment.inspect_equipment_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_establishment_memberships.inspect_establishment_memberships_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_establishment_memberships.inspect_establishment_memberships_establishment_org_fk`: `FOREIGN KEY (establishment_id, inspect_organisation_id) REFERENCES inspect_establishments(id, inspect_organisation_id) ON DELETE RESTRICT`
- `inspect_establishment_memberships.inspect_establishment_memberships_granted_by_fkey`: `FOREIGN KEY (granted_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_establishment_memberships.inspect_establishment_memberships_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_establishment_memberships.inspect_establishment_memberships_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_establishments.inspect_establishments_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_establishments.inspect_establishments_inspect_organisation_id_fkey`: `FOREIGN KEY (inspect_organisation_id) REFERENCES inspect_organisations(id) ON DELETE RESTRICT`
- `inspect_establishments.inspect_establishments_operator_party_org_fk`: `FOREIGN KEY (operator_party_id, inspect_organisation_id) REFERENCES inspect_parties(id, inspect_organisation_id) ON DELETE RESTRICT`
- `inspect_establishments.inspect_establishments_operator_verified_by_fkey`: `FOREIGN KEY (operator_verified_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_establishments.inspect_establishments_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_food_products.inspect_food_products_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_food_products.inspect_food_products_establishment_id_inspect_organisatio_fkey`: `FOREIGN KEY (establishment_id, inspect_organisation_id) REFERENCES inspect_establishments(id, inspect_organisation_id) ON DELETE RESTRICT`
- `inspect_food_products.inspect_food_products_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_food_safety_plan_versions.inspect_food_safety_plan_versions_approved_by_fkey`: `FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_food_safety_plan_versions.inspect_food_safety_plan_versions_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_food_safety_plan_versions.inspect_food_safety_plan_versions_plan_fk`: `FOREIGN KEY (plan_id, inspect_organisation_id, establishment_id) REFERENCES inspect_food_safety_plans(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_food_safety_plan_versions.inspect_food_safety_plan_versions_prepared_by_fkey`: `FOREIGN KEY (prepared_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_food_safety_plan_versions.inspect_food_safety_plan_versions_submitted_by_fkey`: `FOREIGN KEY (submitted_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_food_safety_plans.inspect_food_safety_plans_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_food_safety_plans.inspect_food_safety_plans_establishment_fk`: `FOREIGN KEY (establishment_id, inspect_organisation_id) REFERENCES inspect_establishments(id, inspect_organisation_id) ON DELETE RESTRICT`
- `inspect_food_safety_plans.inspect_food_safety_plans_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_haccp_version_events.inspect_haccp_version_events_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_haccp_version_events.inspect_haccp_version_events_version_fk`: `FOREIGN KEY (plan_version_id, inspect_organisation_id, establishment_id, plan_id) REFERENCES inspect_food_safety_plan_versions(id, inspect_organisation_id, establishment_id, plan_id) ON DELETE RESTRICT`
- `inspect_hazards.inspect_hazards_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_hazards.inspect_hazards_step_fk`: `FOREIGN KEY (process_step_id, inspect_organisation_id, establishment_id, plan_id, plan_version_id) REFERENCES inspect_process_steps(id, inspect_organisation_id, establishment_id, plan_id, plan_version_id) ON DELETE RESTRICT`
- `inspect_hazards.inspect_hazards_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_lot_events.inspect_lot_events_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_lot_events.inspect_lot_events_lot_id_inspect_organisation_id_establis_fkey`: `FOREIGN KEY (lot_id, inspect_organisation_id, establishment_id) REFERENCES inspect_lots(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_lot_openings.inspect_lot_openings_lot_id_inspect_organisation_id_establ_fkey`: `FOREIGN KEY (lot_id, inspect_organisation_id, establishment_id) REFERENCES inspect_lots(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_lot_openings.inspect_lot_openings_recorded_by_fkey`: `FOREIGN KEY (recorded_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_lot_receipt_items.inspect_lot_receipt_items_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_lot_receipt_items.inspect_lot_receipt_items_lot_id_inspect_organisation_id_e_fkey`: `FOREIGN KEY (lot_id, inspect_organisation_id, establishment_id) REFERENCES inspect_lots(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_lot_receipt_items.inspect_lot_receipt_items_receipt_item_id_inspect_organisa_fkey`: `FOREIGN KEY (receipt_item_id, inspect_organisation_id, establishment_id) REFERENCES inspect_receipt_items(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_lot_transformation_inputs.inspect_lot_transformation_in_input_lot_id_inspect_organis_fkey`: `FOREIGN KEY (input_lot_id, inspect_organisation_id, establishment_id) REFERENCES inspect_lots(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_lot_transformation_inputs.inspect_lot_transformation_in_transformation_id_inspect_or_fkey`: `FOREIGN KEY (transformation_id, inspect_organisation_id, establishment_id) REFERENCES inspect_lot_transformations(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_lot_transformation_inputs.inspect_lot_transformation_inputs_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_lot_transformations.inspect_lot_transformations_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_lot_transformations.inspect_lot_transformations_output_lot_id_inspect_organisa_fkey`: `FOREIGN KEY (output_lot_id, inspect_organisation_id, establishment_id) REFERENCES inspect_lots(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_lot_transformations.inspect_lot_transformations_performed_by_fkey`: `FOREIGN KEY (performed_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_lots.inspect_lots_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_lots.inspect_lots_establishment_id_inspect_organisation_id_fkey`: `FOREIGN KEY (establishment_id, inspect_organisation_id) REFERENCES inspect_establishments(id, inspect_organisation_id) ON DELETE RESTRICT`
- `inspect_lots.inspect_lots_food_product_id_inspect_organisation_id_estab_fkey`: `FOREIGN KEY (food_product_id, inspect_organisation_id, establishment_id) REFERENCES inspect_food_products(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_lots.inspect_lots_supplier_id_inspect_organisation_id_establish_fkey`: `FOREIGN KEY (supplier_id, inspect_organisation_id, establishment_id) REFERENCES inspect_suppliers(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_lots.inspect_lots_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_monitoring_assignments.inspect_monitoring_assignments_assigned_by_fkey`: `FOREIGN KEY (assigned_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_monitoring_assignments.inspect_monitoring_assignments_control_fk`: `FOREIGN KEY (monitoring_control_id, inspect_organisation_id, establishment_id) REFERENCES inspect_monitoring_controls(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_monitoring_assignments.inspect_monitoring_assignments_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_monitoring_controls.inspect_monitoring_controls_area_fk`: `FOREIGN KEY (area_id, inspect_organisation_id, establishment_id) REFERENCES inspect_areas(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_monitoring_controls.inspect_monitoring_controls_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_monitoring_controls.inspect_monitoring_controls_equipment_fk`: `FOREIGN KEY (equipment_id, inspect_organisation_id, establishment_id) REFERENCES inspect_equipment(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_monitoring_controls.inspect_monitoring_controls_parameter_fk`: `FOREIGN KEY (control_parameter_id, inspect_organisation_id, establishment_id, plan_id, plan_version_id, control_measure_id) REFERENCES inspect_control_parameters(id, inspect_organisation_id, establishment_id, plan_id, plan_version_id, control_measure_id) ON DELETE RESTRICT`
- `inspect_monitoring_controls.inspect_monitoring_controls_plan_measure_fk`: `FOREIGN KEY (control_measure_id, inspect_organisation_id, establishment_id, plan_id, plan_version_id) REFERENCES inspect_control_measures(id, inspect_organisation_id, establishment_id, plan_id, plan_version_id) ON DELETE RESTRICT`
- `inspect_monitoring_controls.inspect_monitoring_controls_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_monitoring_record_events.inspect_monitoring_record_events_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_monitoring_record_events.inspect_monitoring_record_events_record_fk`: `FOREIGN KEY (monitoring_record_id, inspect_organisation_id, establishment_id) REFERENCES inspect_monitoring_records(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_monitoring_records.inspect_monitoring_records_control_fk`: `FOREIGN KEY (monitoring_control_id, inspect_organisation_id, establishment_id, plan_id, plan_version_id) REFERENCES inspect_monitoring_controls(id, inspect_organisation_id, establishment_id, plan_id, plan_version_id) ON DELETE RESTRICT`
- `inspect_monitoring_records.inspect_monitoring_records_parameter_fk`: `FOREIGN KEY (control_parameter_id, inspect_organisation_id, establishment_id, plan_id, plan_version_id, control_measure_id) REFERENCES inspect_control_parameters(id, inspect_organisation_id, establishment_id, plan_id, plan_version_id, control_measure_id) ON DELETE RESTRICT`
- `inspect_monitoring_records.inspect_monitoring_records_recorded_by_fkey`: `FOREIGN KEY (recorded_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_monitoring_records.inspect_monitoring_records_task_fk`: `FOREIGN KEY (task_id, inspect_organisation_id, establishment_id, monitoring_control_id) REFERENCES inspect_monitoring_tasks(id, inspect_organisation_id, establishment_id, monitoring_control_id) ON DELETE RESTRICT`
- `inspect_monitoring_schedule_cursors.inspect_monitoring_schedule_cursors_control_fk`: `FOREIGN KEY (monitoring_control_id, inspect_organisation_id, establishment_id) REFERENCES inspect_monitoring_controls(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_monitoring_tasks.inspect_monitoring_tasks_control_fk`: `FOREIGN KEY (monitoring_control_id, inspect_organisation_id, establishment_id) REFERENCES inspect_monitoring_controls(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_organisations.inspect_organisations_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_organisations.inspect_organisations_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_organisations.inspect_organisations_workspace_id_fkey`: `FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE RESTRICT`
- `inspect_parties.inspect_parties_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_parties.inspect_parties_inspect_organisation_id_fkey`: `FOREIGN KEY (inspect_organisation_id) REFERENCES inspect_organisations(id) ON DELETE RESTRICT`
- `inspect_parties.inspect_parties_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_process_steps.inspect_process_steps_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_process_steps.inspect_process_steps_process_fk`: `FOREIGN KEY (process_id, inspect_organisation_id, establishment_id, plan_id, plan_version_id) REFERENCES inspect_processes(id, inspect_organisation_id, establishment_id, plan_id, plan_version_id) ON DELETE RESTRICT`
- `inspect_process_steps.inspect_process_steps_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_processes.inspect_processes_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_processes.inspect_processes_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_processes.inspect_processes_version_fk`: `FOREIGN KEY (plan_version_id, inspect_organisation_id, establishment_id, plan_id) REFERENCES inspect_food_safety_plan_versions(id, inspect_organisation_id, establishment_id, plan_id) ON DELETE RESTRICT`
- `inspect_receipt_events.inspect_receipt_events_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_receipt_events.inspect_receipt_events_receipt_id_inspect_organisation_id__fkey`: `FOREIGN KEY (receipt_id, inspect_organisation_id, establishment_id) REFERENCES inspect_receipts(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_receipt_items.inspect_receipt_items_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_receipt_items.inspect_receipt_items_food_product_id_inspect_organisation_fkey`: `FOREIGN KEY (food_product_id, inspect_organisation_id, establishment_id) REFERENCES inspect_food_products(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_receipt_items.inspect_receipt_items_receipt_id_inspect_organisation_id_e_fkey`: `FOREIGN KEY (receipt_id, inspect_organisation_id, establishment_id) REFERENCES inspect_receipts(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_receipt_items.inspect_receipt_items_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_receipts.inspect_receipts_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_receipts.inspect_receipts_establishment_id_inspect_organisation_id_fkey`: `FOREIGN KEY (establishment_id, inspect_organisation_id) REFERENCES inspect_establishments(id, inspect_organisation_id) ON DELETE RESTRICT`
- `inspect_receipts.inspect_receipts_finalized_by_fkey`: `FOREIGN KEY (finalized_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_receipts.inspect_receipts_received_by_fkey`: `FOREIGN KEY (received_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_receipts.inspect_receipts_supplier_id_inspect_organisation_id_estab_fkey`: `FOREIGN KEY (supplier_id, inspect_organisation_id, establishment_id) REFERENCES inspect_suppliers(id, inspect_organisation_id, establishment_id) ON DELETE RESTRICT`
- `inspect_receipts.inspect_receipts_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_suppliers.inspect_suppliers_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `inspect_suppliers.inspect_suppliers_establishment_id_inspect_organisation_id_fkey`: `FOREIGN KEY (establishment_id, inspect_organisation_id) REFERENCES inspect_establishments(id, inspect_organisation_id) ON DELETE RESTRICT`
- `inspect_suppliers.inspect_suppliers_party_id_inspect_organisation_id_fkey`: `FOREIGN KEY (party_id, inspect_organisation_id) REFERENCES inspect_parties(id, inspect_organisation_id) ON DELETE RESTRICT`
- `inspect_suppliers.inspect_suppliers_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE RESTRICT`

## 5. RPCs que devem ser usadas no seed

- HACCP: `inspect_create_haccp_plan`, `inspect_create_haccp_version`, `inspect_submit_haccp_version`, `inspect_approve_publish_haccp_version`.
- Monitorização: `inspect_generate_monitoring_tasks`, `inspect_submit_monitoring_record`, `inspect_correct_monitoring_record`.
- Higienização: `inspect_generate_cleaning_tasks`, `inspect_submit_cleaning_record`, `inspect_correct_cleaning_record`.
- Recepção: `inspect_finalize_receipt`, `inspect_register_supplier_lot`.
- Transformação: `inspect_record_lot_transformation`.
- Rastreabilidade/operações: `inspect_get_lot_traceability`, `inspect_record_lot_operation`, `inspect_record_package_opening`.

Os nomes foram confirmados nas páginas Inspect e/ou nas migrações e catálogo de produção. Antes de escrever o seed, confirmar as assinaturas exactas e os argumentos obrigatórios em cada RPC.

## 6. Amostra de dados pretendida (proposta de trabalho, não executada)

1. Uma organização Inspect Demo e um estabelecimento de restauração Demo, com fuso IANA Europe/Lisbon.
2. Um operador legal fictício claramente marcado como Demo, uma entidade cliente e um fornecedor fictício; nenhuma identificação fiscal real.
3. Áreas coerentes (recepção, armazenamento refrigerado, preparação, cozinha, expedição) e equipamentos associados.
4. Produtos alimentares de demonstração com descrição, categoria, condições de conservação e alergénios como texto ilustrativo.
5. Um plano de segurança alimentar com versão rascunho e versão publicada por RPC; processos e etapas coerentes, perigos, medidas de controlo e parâmetros identificados como internos/ilustrativos.
6. Controlos de monitorização com tarefas geradas por RPC; pelo menos uma execução conforme e uma execução fora do parâmetro Demo, com correcção auditada sem apagar o original.
7. Planos de higienização associados à versão publicada; atribuição ao colaborador Demo, tarefas geradas, execução e correcção auditada.
8. Recepção de uma entrega com vários artigos, pelo menos um lote rejeitado e um lote aceite; finalização por RPC e registo dos lotes.
9. Transformação de lotes com entradas e lote de saída; abertura de embalagem com data/hora no fuso local; operações de utilização/devolução/eliminação no histórico.
10. Consulta de rastreabilidade inversa e directa a partir do lote final.

**Limite:** qualquer exemplo de HACCP, alergénios, temperaturas, prazos, frequências ou medidas correctivas é dado fictício de interface, não recomendação profissional nem prova de conformidade. A validação do plano cabe a profissional competente/estabelecimento piloto (#176).

## 7. Dados existentes na produção (consulta exacta de 01-12-2026)

| Tabela | Linhas |
|---|---:|
| `inspect_organisations` | 0 |
| `inspect_establishments` | 0 |
| `inspect_food_safety_plans` | 0 |
| `inspect_food_safety_plan_versions` | 0 |
| `inspect_monitoring_controls` | 0 |
| `inspect_monitoring_tasks` | 0 |
| `inspect_cleaning_plans` | 0 |
| `inspect_cleaning_tasks` | 0 |
| `inspect_receipts` | 0 |
| `inspect_lots` | 0 |

Os contadores acima são exactos para as dez tabelas consultadas, não uma afirmação de que todas as 39 tabelas estão vazias.

## 8. Próxima etapa

1. Rever este mapa com os formulários reais e identificar campos editáveis vs. campos calculados/snapshot/evento.
2. Completar o inventário equivalente para Works, Lex, Vet e Dev.
3. O selector Demo e o provisionador multi-módulo estão integrados pela PR #307; validar o runtime após deploy e aplicar a migração de autorização com autorização específica.
4. Implementar seed idempotente, com transacções e testes locais; só depois provisionar contas/workspace Demo.
5. Validar o percurso com as quatro contas e confirmar que nenhuma operação dispara email ou notificação externa.

**Estado:** inventário físico e mapeamento inicial de páginas Inspect registados; seed não implementado nem executado.


## 9. Contratos RPC para a construção do seed — verificação de produção, 01-12-2026

As assinaturas e propriedades seguintes foram obtidas do catálogo PostgreSQL de produção. Todas as 16 RPCs têm `search_path = ''`, EXECUTE para `authenticated` e `service_role`, e não têm EXECUTE para `anon`. A coluna de segurança distingue o modo de execução; os grants não provam, por si só, que uma chamada com service role satisfaça as verificações de actor e de função que existem no corpo de cada RPC.

| RPC | Argumentos exactos | Modo | search_path | authenticated | service_role | anon |
|---|---|---|---|---:|---:|---:|
| `inspect_approve_publish_haccp_version` | `_version_id uuid` | SECURITY INVOKER | vazio | Sim | Sim | Não |
| `inspect_correct_cleaning_record` | `_record_id uuid, _result_status text, _products_used text, _dilution_or_method text, _comment text, _reason text` | SECURITY DEFINER | vazio | Sim | Sim | Não |
| `inspect_correct_monitoring_record` | `_record_id uuid, _observed_value numeric, _observed_text text, _comment text, _reason text` | SECURITY DEFINER | vazio | Sim | Sim | Não |
| `inspect_create_haccp_plan` | `_organisation_id uuid, _establishment_id uuid, _plan_code text, _title text, _scope_description text` | SECURITY INVOKER | vazio | Sim | Sim | Não |
| `inspect_create_haccp_version` | `_plan_id uuid, _version_note text` | SECURITY INVOKER | vazio | Sim | Sim | Não |
| `inspect_finalize_receipt` | `_receipt_id uuid` | SECURITY DEFINER | vazio | Sim | Sim | Não |
| `inspect_generate_cleaning_tasks` | `_establishment_id uuid, _from timestamp with time zone, _through timestamp with time zone` | SECURITY DEFINER | vazio | Sim | Sim | Não |
| `inspect_generate_monitoring_tasks` | `_establishment_id uuid, _from timestamp with time zone, _through timestamp with time zone` | SECURITY DEFINER | vazio | Sim | Sim | Não |
| `inspect_get_lot_traceability` | `_lot_id uuid` | SECURITY DEFINER | vazio | Sim | Sim | Não |
| `inspect_record_lot_operation` | `_lot_id uuid, _event_type text, _reason text, _quantity numeric, _unit_code text, _reference text` | SECURITY DEFINER | vazio | Sim | Sim | Não |
| `inspect_record_lot_transformation` | `_output_internal_lot_code text, _output_food_product_id uuid, _performed_at timestamp with time zone, _description text, _inputs jsonb, _output_expiry_date date, _output_quantity numeric, _output_unit_code text, _procedure_reference text, _procedure_version text` | SECURITY DEFINER | vazio | Sim | Sim | Não |
| `inspect_record_package_opening` | `_lot_id uuid, _opened_at timestamp with time zone, _opened_quantity numeric, _unit_code text, _use_by_date date, _basis_type text, _basis_reference text, _notes text` | SECURITY DEFINER | vazio | Sim | Sim | Não |
| `inspect_register_supplier_lot` | `_receipt_item_id uuid, _internal_lot_code text, _supplier_lot_code text, _expiry_date date, _quantity numeric, _unit_code text, _notes text` | SECURITY DEFINER | vazio | Sim | Sim | Não |
| `inspect_submit_cleaning_record` | `_task_id uuid, _result_status text, _products_used text, _dilution_or_method text, _comment text, _performed_at timestamp with time zone, _is_retroactive boolean, _retroactive_reason text` | SECURITY DEFINER | vazio | Sim | Sim | Não |
| `inspect_submit_haccp_version` | `_version_id uuid` | SECURITY INVOKER | vazio | Sim | Sim | Não |
| `inspect_submit_monitoring_record` | `_task_id uuid, _observed_value numeric, _observed_text text, _result_override text, _comment text, _observed_at timestamp with time zone, _is_retroactive boolean, _retroactive_reason text` | SECURITY DEFINER | vazio | Sim | Sim | Não |

### Implicações para o seed

- O seed não deve assumir que EXECUTE por `service_role` substitui a identidade do actor exigida pela lógica interna das RPCs.
- As quatro contas Demo têm de ser provisionadas antes de executar os fluxos que dependem de `auth.uid()` e dos papéis Inspect.
- Para cada RPC, ainda é necessário testar o fluxo com a conta Demo e o papel adequado; esta tabela não substitui os testes comportamentais.
- Não executar RPCs nem criar dados na produção durante esta fase de inventário.
