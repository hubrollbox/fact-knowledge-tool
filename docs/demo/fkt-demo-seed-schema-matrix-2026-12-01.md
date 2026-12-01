# FKT Demo — matriz de dependências do esquema

**Fonte:** catálogo PostgreSQL da Supabase de produção `gllrqrqonwuacjxbtgnp`  
**Data da extracção:** 1 de Dezembro de 2026  
**Âmbito:** tabelas base do schema `public`; colunas, campos obrigatórios sem valor por omissão e chaves estrangeiras.  
**Objectivo:** preparar seeds fictícios idempotentes, respeitando a ordem real das relações.

> Esta matriz descreve o esquema, não contém dados de clientes nem demonstra que os fluxos de interface estão cobertos. Os campos obrigatórios indicados são os que têm `NOT NULL` e não têm `DEFAULT`; constraints CHECK, unicidade parcial, triggers, RLS e regras de negócio exigem validação adicional antes de inserir dados.

**Total inspeccionado:** 146 tabelas públicas.

## Core (9 tabelas)

| Tabela | Colunas | Obrigatórios sem default | Campos obrigatórios | FKs | Referências |
|---|---:|---:|---|---:|---|
| `alertas` | 12 | 4 | workspace_id, modulo, tipo, titulo | 0 | — |
| `core_tasks` | 12 | 2 | workspace_id, title | 2 | auth.users, workspaces |
| `countdown_events` | 7 | 3 | title, target_date, workspace_id | 1 | workspaces |
| `movimentos` | 8 | 3 | user_id, descricao, valor | 0 | — |
| `user_workspace_preferences` | 5 | 2 | workspace_id, user_id | 3 | auth.users, workspace_modules, workspaces |
| `workspace_members` | 6 | 2 | workspace_id, user_id | 1 | workspaces |
| `workspace_module_onboarding` | 7 | 2 | workspace_id, module_slug | 1 | workspace_modules |
| `workspace_modules` | 8 | 2 | workspace_id, module_slug | 2 | auth.users, workspaces |
| `workspaces` | 6 | 1 | user_id | 0 | — |

## Works (46 tabelas)

| Tabela | Colunas | Obrigatórios sem default | Campos obrigatórios | FKs | Referências |
|---|---:|---:|---|---:|---|
| `obras` | 11 | 2 | workspace_id, nome | 1 | workspaces |
| `obras_acoes` | 14 | 3 | obra_id, workspace_id, descricao | 5 | auth.users, obras, obras_ocorrencias, obras_visitas, workspaces |
| `obras_acoes_anexos` | 7 | 4 | acao_id, documento_versao_id, workspace_id, obra_id | 3 | auth.users, obras_acoes, obras_documento_versoes |
| `obras_acoes_comentarios` | 7 | 4 | acao_id, workspace_id, obra_id, mensagem | 2 | auth.users, obras_acoes |
| `obras_acoes_verificacoes` | 11 | 5 | acao_id, ocorrencia_id, workspace_id, resultado, descricao | 4 | auth.users, obras_acoes, obras_fotos, workspaces |
| `obras_actividades` | 19 | 3 | workspace_id, obra_id, titulo | 6 | auth.users, auth.users, obras, obras_acoes, obras_ocorrencias, workspaces |
| `obras_actividades_dependencias` | 7 | 4 | workspace_id, obra_id, actividade_id, depende_de_id | 5 | auth.users, obras, obras_actividades, obras_actividades, workspaces |
| `obras_documento_versoes` | 12 | 8 | documento_id, workspace_id, obra_id, numero_versao, storage_path, nome_ficheiro, mime_type, tamanho_bytes | 1 | obras_documentos |
| `obras_documentos` | 12 | 3 | workspace_id, obra_id, titulo | 2 | obras, workspaces |
| `obras_documentos_ligacoes` | 8 | 3 | documento_id, workspace_id, obra_id | 3 | obras_documentos, obras_ocorrencias, obras_visitas |
| `obras_execucao_eventos` | 10 | 4 | execucao_id, workspace_id, obra_id, tipo_evento | 2 | auth.users, obras_execucoes |
| `obras_execucoes` | 18 | 7 | workspace_id, obra_id, orcamento_id, versao_contratual_id, periodo_inicio, periodo_fim, data_execucao | 4 | auth.users, auth.users, auth.users, obras_orcamento_versoes |
| `obras_execucoes_linhas` | 11 | 7 | execucao_id, workspace_id, obra_id, linha_orcamento_id, quantidade_reportada, unidade_snapshot, descricao_snapshot | 3 | auth.users, obras_execucoes, obras_orcamento_linhas |
| `obras_formularios` | 12 | 2 | workspace_id, nome | 4 | auth.users, auth.users, obras_formularios_versoes, workspaces |
| `obras_formularios_respostas` | 16 | 8 | workspace_id, obra_id, visita_id, formulario_id, versao_id, definicao_snapshot, created_by, updated_by | 7 | auth.users, auth.users, auth.users, obras, obras_formularios_versoes, obras_ocorrencias, obras_visitas |
| `obras_formularios_versoes` | 7 | 4 | formulario_id, workspace_id, numero_versao, definicao | 2 | auth.users, obras_formularios |
| `obras_fotos` | 10 | 2 | workspace_id, storage_path | 3 | obras_ocorrencias, obras_visitas, workspaces |
| `obras_historico_eventos` | 11 | 4 | workspace_id, entidade, entidade_id, operacao | 1 | workspaces |
| `obras_medicao_eventos` | 10 | 4 | medicao_id, workspace_id, obra_id, tipo_evento | 2 | auth.users, obras_medicoes |
| `obras_medicao_referencias` | 10 | 3 | medicao_id, workspace_id, obra_id | 6 | auth.users, obras_acoes, obras_documento_versoes, obras_medicoes, obras_ocorrencias, obras_visitas |
| `obras_medicoes` | 18 | 7 | workspace_id, obra_id, orcamento_id, versao_contratual_id, periodo_inicio, periodo_fim, data_medicao | 4 | auth.users, auth.users, auth.users, obras_orcamento_versoes |
| `obras_medicoes_linhas` | 11 | 7 | medicao_id, workspace_id, obra_id, linha_orcamento_id, quantidade_periodo, unidade_snapshot, descricao_snapshot | 3 | auth.users, obras_medicoes, obras_orcamento_linhas |
| `obras_ocorrencia_analises` | 11 | 2 | ocorrencia_id, workspace_id | 4 | auth.users, auth.users, obras_ocorrencias, workspaces |
| `obras_ocorrencia_causas` | 11 | 4 | ocorrencia_id, workspace_id, descricao, fundamentacao | 4 | auth.users, auth.users, obras_ocorrencias, workspaces |
| `obras_ocorrencia_factos` | 12 | 4 | analise_id, ocorrencia_id, workspace_id, descricao | 6 | auth.users, auth.users, obras_fotos, obras_ocorrencia_analises, obras_ocorrencia_referencias, workspaces |
| `obras_ocorrencia_reaberturas` | 6 | 3 | ocorrencia_id, workspace_id, motivo | 3 | auth.users, obras_ocorrencias, workspaces |
| `obras_ocorrencia_referencias` | 17 | 5 | analise_id, ocorrencia_id, workspace_id, tipo, titulo | 5 | auth.users, auth.users, obras_documento_versoes, obras_ocorrencia_analises, workspaces |
| `obras_ocorrencias` | 13 | 3 | obra_id, workspace_id, titulo | 3 | obras, obras_visitas, workspaces |
| `obras_ocorrencias_relacoes` | 6 | 3 | workspace_id, ocorrencia_id, ocorrencia_relacionada_id | 4 | auth.users, obras_ocorrencias, obras_ocorrencias, workspaces |
| `obras_orcamento_aprovacoes` | 13 | 5 | orcamento_id, versao_id, workspace_id, obra_id, estado | 6 | auth.users, auth.users, obras_documentos, obras_orcamento_aprovadores, obras_orcamento_versoes, obras_orcamentos |
| `obras_orcamento_aprovadores` | 5 | 3 | obra_id, workspace_id, user_id | 3 | auth.users, obras, workspace_members |
| `obras_orcamento_custos` | 13 | 7 | linha_id, workspace_id, obra_id, categoria, descricao, custo_unitario, custo_total | 2 | auth.users, obras_orcamento_linhas |
| `obras_orcamento_eventos` | 11 | 4 | orcamento_id, workspace_id, obra_id, tipo_evento | 3 | auth.users, obras_orcamento_versoes, obras_orcamentos |
| `obras_orcamento_importacoes` | 13 | 4 | workspace_id, obra_id, documento_versao_id, formato_origem | 4 | auth.users, obras_documento_versoes, obras_orcamento_versoes, obras_orcamentos |
| `obras_orcamento_linhas` | 25 | 5 | orcamento_versao_id, workspace_id, obra_id, ordem, descricao | 3 | auth.users, obras_orcamento_versoes, obras_taxas_iva |
| `obras_orcamento_notificacoes` | 12 | 9 | workspace_id, obra_id, orcamento_id, versao_id, destinatario_id, tipo, titulo, mensagem, created_by | 3 | auth.users, auth.users, obras_orcamento_versoes |
| `obras_orcamento_variacao_documentos` | 7 | 4 | variacao_id, workspace_id, obra_id, documento_versao_id | 3 | auth.users, obras_documento_versoes, obras_orcamento_variacoes |
| `obras_orcamento_variacoes` | 10 | 7 | workspace_id, obra_id, tipo_variacao, versao_contratual_base_id, orcamento_id, versao_orcamento_id, justificacao | 4 | auth.users, obras_orcamento_versoes, obras_orcamento_versoes, obras_orcamentos |
| `obras_orcamento_versoes` | 22 | 5 | orcamento_id, workspace_id, obra_id, numero_versao, titulo | 5 | auth.users, obras_orcamento_versoes, obras_orcamento_versoes, obras_orcamentos, obras_taxas_iva |
| `obras_orcamentos` | 13 | 3 | workspace_id, obra_id, titulo | 4 | auth.users, obras, obras_orcamento_versoes, obras_orcamento_versoes |
| `obras_perfis_profissionais` | 8 | 4 | workspace_id, obra_id, user_id, perfil | 3 | auth.users, obras, workspace_members |
| `obras_recepcoes` | 13 | 2 | workspace_id, obra_id | 3 | auth.users, obras, workspaces |
| `obras_relatorios_emitidos` | 11 | 6 | workspace_id, obra_id, visita_id, numero_versao, emitido_por, snapshot | 6 | auth.users, obras, obras_relatorios_emitidos, obras_relatorios_emitidos, obras_visitas, workspaces |
| `obras_taxas_iva` | 11 | 5 | pais, codigo, designacao, taxa, vigente_desde | 1 | auth.users |
| `obras_taxas_iva_audit` | 8 | 3 | taxa_id, actor_email, action | 2 | auth.users, obras_taxas_iva |
| `obras_visitas` | 20 | 2 | obra_id, workspace_id | 2 | obras, workspaces |

## Lex (19 tabelas)

| Tabela | Colunas | Obrigatórios sem default | Campos obrigatórios | FKs | Referências |
|---|---:|---:|---|---:|---|
| `juridico_actos_processuais` | 15 | 4 | processo_id, workspace_id, tipo, titulo | 5 | juridico_documentos, juridico_partes, juridico_prazos, juridico_processos, workspaces |
| `juridico_actos_processuais_eventos` | 9 | 4 | processo_id, workspace_id, operacao, dados_anteriores | 1 | juridico_processos |
| `juridico_aplicacoes` | 13 | 4 | processo_id, workspace_id, questao_id, raciocinio | 3 | auth.users, juridico_processos, juridico_questoes |
| `juridico_aplicacoes_factos` | 7 | 5 | workspace_id, processo_id, questao_id, aplicacao_id, facto_id | 3 | juridico_aplicacoes, juridico_factos, juridico_questoes_factos |
| `juridico_aplicacoes_fontes` | 8 | 5 | workspace_id, processo_id, questao_id, aplicacao_id, fonte_id | 3 | juridico_aplicacoes, juridico_fontes, juridico_questoes_fontes |
| `juridico_conclusoes` | 10 | 3 | processo_id, workspace_id, texto | 3 | juridico_aplicacoes, juridico_processos, juridico_questoes |
| `juridico_conclusoes_eventos` | 10 | 6 | conclusao_id, processo_id, workspace_id, evento, estado_novo, actor_id | 1 | juridico_conclusoes |
| `juridico_conclusoes_snapshots` | 13 | 3 | conclusao_id, processo_id, workspace_id | 5 | juridico_aplicacoes, juridico_conclusoes, juridico_conclusoes, juridico_processos, juridico_questoes |
| `juridico_documentos` | 11 | 3 | processo_id, workspace_id, nome | 2 | juridico_processos, workspaces |
| `juridico_factos` | 11 | 3 | processo_id, workspace_id, descricao | 2 | auth.users, juridico_processos |
| `juridico_factos_documentos` | 6 | 4 | workspace_id, processo_id, facto_id, documento_id | 2 | juridico_documentos, juridico_factos |
| `juridico_factos_partes` | 7 | 4 | workspace_id, processo_id, facto_id, parte_id | 2 | juridico_factos, juridico_partes |
| `juridico_fontes` | 16 | 4 | processo_id, workspace_id, tipo, titulo | 3 | auth.users, juridico_documentos, juridico_processos |
| `juridico_partes` | 11 | 3 | processo_id, workspace_id, nome | 2 | juridico_processos, workspaces |
| `juridico_prazos` | 20 | 4 | processo_id, workspace_id, descricao, data_limite | 4 | auth.users, auth.users, juridico_processos, workspaces |
| `juridico_processos` | 15 | 2 | workspace_id, titulo | 1 | workspaces |
| `juridico_questoes` | 11 | 4 | processo_id, workspace_id, titulo, pergunta | 2 | auth.users, juridico_processos |
| `juridico_questoes_factos` | 5 | 4 | workspace_id, processo_id, questao_id, facto_id | 2 | juridico_factos, juridico_questoes |
| `juridico_questoes_fontes` | 6 | 4 | workspace_id, processo_id, questao_id, fonte_id | 2 | juridico_fontes, juridico_questoes |

## Lex — modelo legado (13 tabelas)

| Tabela | Colunas | Obrigatórios sem default | Campos obrigatórios | FKs | Referências |
|---|---:|---:|---|---:|---|
| `actions` | 7 | 2 | dossier_id, titulo | 1 | dossiers |
| `application_factos` | 3 | 2 | application_id, facto_id | 2 | applications, factos |
| `applications` | 8 | 4 | dossier_id, issue_id, rule_id, argumento | 3 | dossiers, issues, rules |
| `clientes` | 8 | 2 | user_id, nome | 1 | auth.users |
| `conclusoes` | 7 | 2 | issue_id, resultado | 1 | issues |
| `disciplina_processos` | 3 | 2 | disciplina_id, dossier_id | 2 | disciplinas, dossiers |
| `disciplinas` | 12 | 2 | user_id, nome | 1 | auth.users |
| `documentos` | 11 | 2 | dossier_id, titulo | 1 | dossiers |
| `dossiers` | 10 | 2 | user_id, titulo | 2 | auth.users, clientes |
| `factos` | 9 | 2 | dossier_id, descricao | 1 | dossiers |
| `issues` | 7 | 2 | dossier_id, descricao | 1 | dossiers |
| `rules` | 9 | 3 | dossier_id, referencia, texto | 1 | dossiers |
| `topicos` | 7 | 2 | disciplina_id, nome | 1 | disciplinas |

## Vet (5 tabelas)

| Tabela | Colunas | Obrigatórios sem default | Campos obrigatórios | FKs | Referências |
|---|---:|---:|---|---:|---|
| `canil_animais` | 14 | 2 | workspace_id, nome | 0 | — |
| `canil_cachorros` | 12 | 2 | ninhada_id, workspace_id | 2 | canil_animais, canil_ninhadas |
| `canil_ninhadas` | 10 | 1 | workspace_id | 2 | canil_animais, canil_animais |
| `canil_registos_clinicos` | 11 | 4 | animal_id, workspace_id, tipo, data_registo | 1 | canil_animais |
| `canil_reservas` | 13 | 4 | workspace_id, animal_id, data_entrada, data_saida | 1 | canil_animais |

## Dev (3 tabelas)

| Tabela | Colunas | Obrigatórios sem default | Campos obrigatórios | FKs | Referências |
|---|---:|---:|---|---:|---|
| `dev_adrs` | 13 | 3 | projecto_id, workspace_id, titulo | 2 | dev_adrs, dev_projectos |
| `dev_issues` | 11 | 3 | projecto_id, workspace_id, titulo | 1 | dev_projectos |
| `dev_projectos` | 11 | 2 | workspace_id, nome | 0 | — |

## Inspect (39 tabelas)

| Tabela | Colunas | Obrigatórios sem default | Campos obrigatórios | FKs | Referências |
|---|---:|---:|---|---:|---|
| `inspect_areas` | 11 | 4 | inspect_organisation_id, establishment_id, code, name | 3 | auth.users, auth.users, inspect_establishments |
| `inspect_cleaning_assignments` | 9 | 4 | inspect_organisation_id, establishment_id, cleaning_plan_id, user_id | 3 | auth.users, auth.users, inspect_cleaning_plans |
| `inspect_cleaning_plans` | 20 | 10 | inspect_organisation_id, establishment_id, plan_id, plan_version_id, code, name, method, frequency_value, frequency_unit, first_due_at | 5 | auth.users, auth.users, inspect_areas, inspect_equipment, inspect_food_safety_plan_versions |
| `inspect_cleaning_record_events` | 11 | 6 | inspect_organisation_id, establishment_id, cleaning_record_id, event_type, reason, actor_id | 2 | auth.users, inspect_cleaning_records |
| `inspect_cleaning_records` | 16 | 8 | inspect_organisation_id, establishment_id, task_id, cleaning_plan_id, performed_at, performed_by, result_status, instruction_snapshot | 3 | auth.users, inspect_cleaning_plans, inspect_cleaning_tasks |
| `inspect_cleaning_schedule_cursors` | 5 | 4 | cleaning_plan_id, inspect_organisation_id, establishment_id, generated_through | 1 | inspect_cleaning_plans |
| `inspect_cleaning_tasks` | 11 | 5 | inspect_organisation_id, establishment_id, cleaning_plan_id, scheduled_for, instruction_snapshot | 1 | inspect_cleaning_plans |
| `inspect_client_establishments` | 10 | 3 | inspect_organisation_id, client_id, establishment_id | 4 | auth.users, auth.users, inspect_clients, inspect_establishments |
| `inspect_clients` | 11 | 2 | inspect_organisation_id, display_name | 4 | auth.users, auth.users, inspect_organisations, inspect_parties |
| `inspect_control_measures` | 15 | 7 | inspect_organisation_id, establishment_id, plan_id, plan_version_id, hazard_id, measure_type, description | 3 | auth.users, auth.users, inspect_hazards |
| `inspect_control_parameters` | 23 | 9 | inspect_organisation_id, establishment_id, plan_id, plan_version_id, control_measure_id, parameter_code, parameter_name, comparison_operator, limit_class | 3 | auth.users, auth.users, inspect_control_measures |
| `inspect_equipment` | 17 | 5 | inspect_organisation_id, establishment_id, equipment_type, code, name | 4 | auth.users, auth.users, inspect_areas, inspect_establishments |
| `inspect_establishment_memberships` | 12 | 4 | inspect_organisation_id, establishment_id, user_id, role | 5 | auth.users, auth.users, auth.users, auth.users, inspect_establishments |
| `inspect_establishments` | 18 | 2 | inspect_organisation_id, display_name | 5 | auth.users, auth.users, auth.users, inspect_organisations, inspect_parties |
| `inspect_food_products` | 14 | 3 | inspect_organisation_id, establishment_id, name | 3 | auth.users, auth.users, inspect_establishments |
| `inspect_food_safety_plan_versions` | 20 | 4 | inspect_organisation_id, establishment_id, plan_id, version_number | 5 | auth.users, auth.users, auth.users, auth.users, inspect_food_safety_plans |
| `inspect_food_safety_plans` | 11 | 4 | inspect_organisation_id, establishment_id, plan_code, title | 3 | auth.users, auth.users, inspect_establishments |
| `inspect_haccp_version_events` | 12 | 7 | inspect_organisation_id, establishment_id, plan_id, plan_version_id, event_type, to_status, actor_id | 2 | auth.users, inspect_food_safety_plan_versions |
| `inspect_hazards` | 18 | 7 | inspect_organisation_id, establishment_id, plan_id, plan_version_id, process_step_id, hazard_category, description | 3 | auth.users, auth.users, inspect_process_steps |
| `inspect_lot_events` | 8 | 5 | inspect_organisation_id, establishment_id, lot_id, event_type, actor_id | 2 | auth.users, inspect_lots |
| `inspect_lot_openings` | 13 | 9 | inspect_organisation_id, establishment_id, lot_id, opened_at, opened_quantity, unit_code, use_by_date, basis_type, basis_reference | 2 | auth.users, inspect_lots |
| `inspect_lot_receipt_items` | 9 | 4 | inspect_organisation_id, establishment_id, lot_id, receipt_item_id | 3 | auth.users, inspect_lots, inspect_receipt_items |
| `inspect_lot_transformation_inputs` | 9 | 4 | inspect_organisation_id, establishment_id, transformation_id, input_lot_id | 3 | auth.users, inspect_lot_transformations, inspect_lots |
| `inspect_lot_transformations` | 11 | 5 | inspect_organisation_id, establishment_id, output_lot_id, performed_at, description | 3 | auth.users, auth.users, inspect_lots |
| `inspect_lots` | 19 | 5 | inspect_organisation_id, establishment_id, food_product_id, internal_lot_code, origin_type | 5 | auth.users, auth.users, inspect_establishments, inspect_food_products, inspect_suppliers |
| `inspect_monitoring_assignments` | 9 | 4 | inspect_organisation_id, establishment_id, monitoring_control_id, user_id | 3 | auth.users, auth.users, inspect_monitoring_controls |
| `inspect_monitoring_controls` | 21 | 10 | inspect_organisation_id, establishment_id, plan_id, plan_version_id, control_measure_id, control_parameter_id, control_code, title, method, frequency_unit | 6 | auth.users, auth.users, inspect_areas, inspect_control_measures, inspect_control_parameters, inspect_equipment |
| `inspect_monitoring_record_events` | 11 | 6 | inspect_organisation_id, establishment_id, monitoring_record_id, event_type, reason, actor_id | 2 | auth.users, inspect_monitoring_records |
| `inspect_monitoring_records` | 21 | 12 | inspect_organisation_id, establishment_id, task_id, monitoring_control_id, plan_id, plan_version_id, control_measure_id, control_parameter_id, observed_at, recorded_by, result_status, parameter_snapshot | 4 | auth.users, inspect_control_parameters, inspect_monitoring_controls, inspect_monitoring_tasks |
| `inspect_monitoring_schedule_cursors` | 5 | 4 | monitoring_control_id, inspect_organisation_id, establishment_id, generated_through | 1 | inspect_monitoring_controls |
| `inspect_monitoring_tasks` | 11 | 5 | inspect_organisation_id, establishment_id, monitoring_control_id, scheduled_for, instruction_snapshot | 1 | inspect_monitoring_controls |
| `inspect_organisations` | 9 | 3 | workspace_id, organisation_type, display_name | 3 | auth.users, auth.users, workspaces |
| `inspect_parties` | 12 | 3 | inspect_organisation_id, party_type, display_name | 3 | auth.users, auth.users, inspect_organisations |
| `inspect_process_steps` | 14 | 7 | inspect_organisation_id, establishment_id, plan_id, plan_version_id, process_id, step_code, name | 3 | auth.users, auth.users, inspect_processes |
| `inspect_processes` | 14 | 6 | inspect_organisation_id, establishment_id, plan_id, plan_version_id, code, name | 3 | auth.users, auth.users, inspect_food_safety_plan_versions |
| `inspect_receipt_events` | 8 | 5 | inspect_organisation_id, establishment_id, receipt_id, event_type, actor_id | 2 | auth.users, inspect_receipts |
| `inspect_receipt_items` | 17 | 4 | inspect_organisation_id, establishment_id, receipt_id, food_product_id | 4 | auth.users, auth.users, inspect_food_products, inspect_receipts |
| `inspect_receipts` | 16 | 4 | inspect_organisation_id, establishment_id, supplier_id, received_at | 6 | auth.users, auth.users, auth.users, auth.users, inspect_establishments, inspect_suppliers |
| `inspect_suppliers` | 12 | 3 | inspect_organisation_id, establishment_id, display_name | 4 | auth.users, auth.users, inspect_establishments, inspect_parties |

## Plataforma (12 tabelas)

| Tabela | Colunas | Obrigatórios sem default | Campos obrigatórios | FKs | Referências |
|---|---:|---:|---|---:|---|
| `fkt_global_admin_audit` | 7 | 4 | actor_user_id, action, target_user_id, target_email | 1 | auth.users |
| `fkt_global_admins` | 4 | 1 | user_id | 2 | auth.users, auth.users |
| `fkt_support_attachments` | 8 | 5 | ticket_id, uploaded_by, file_name, storage_path, file_size | 2 | auth.users, fkt_support_tickets |
| `fkt_support_faq` | 12 | 4 | module, category, question, answer | 2 | auth.users, auth.users |
| `fkt_support_messages` | 5 | 3 | ticket_id, author_id, body | 2 | auth.users, fkt_support_tickets |
| `fkt_support_ticket_events` | 7 | 3 | ticket_id, event_type, new_status | 2 | auth.users, fkt_support_tickets |
| `fkt_support_tickets` | 10 | 5 | created_by, module, category, subject, description | 1 | auth.users |
| `oauth_state_nonces` | 8 | 3 | nonce, user_id, service | 0 | — |
| `oauth_tokens` | 9 | 3 | user_id, provider, access_token | 0 | — |
| `pilot_access_requests` | 9 | 3 | name, email, role_company | 0 | — |
| `user_oauth_credentials` | 7 | 4 | user_id, provider, client_id, client_secret | 0 | — |
| `user_services` | 8 | 2 | user_id, service | 0 | — |

## Regras de preparação dos dados

1. Criar primeiro o workspace Demo, os quatro utilizadores e as memberships; nunca criar registos fictícios em workspaces reais.
2. Gerar UUIDs determinísticos por `workspace_id + módulo + chave de cenário`, para que a repetição do seed não duplique registos.
3. Respeitar as FKs e ciclos indicados no catálogo; não ordenar tabelas apenas alfabeticamente.
4. Preencher todos os campos obrigatórios sem default e validar também CHECKs, constraints únicas, triggers e RLS.
5. Para anexos, fotografias e documentos, criar ficheiros fictícios próprios no bucket privado; não inventar `storage_path` sem objecto correspondente.
6. Não fabricar eventos de auditoria ou snapshots imutáveis directamente se o produto exigir que sejam gerados pelas RPCs/fluxos oficiais.
7. Não executar este inventário como seed. É apenas a base para construir e testar seeds por módulo.

## Limitações conhecidas

- A matriz não inclui views, materialized views, funções, enums, policies, triggers, storage objects ou tabelas de schemas diferentes de `public`.
- O número de FKs não revela sozinho a ordem de inserção; algumas relações são cíclicas ou opcionais.
- Os campos opcionais podem ter validações de negócio na aplicação.
- O estado de produção pode mudar depois da data da extracção.
