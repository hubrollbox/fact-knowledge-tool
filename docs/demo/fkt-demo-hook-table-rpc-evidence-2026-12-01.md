# FKT Demo — evidência de dependências Hook → tabela/RPC

**Data:** 01-12-2026  
**Base:** ficheiros de `main` lidos directamente no GitHub.  
**Âmbito:** referências explícitas `.from(...)` e `.rpc(...)` encontradas nos hooks/páginas indicados. Não equivale a uma auditoria integral de todas as queries indirectas nem das políticas RLS.

## Works

| Ficheiro | Tabelas observadas | RPCs observadas |
|---|---|---|
| `hooks/useObras.ts` | `obras`, `obras_visitas`, `obras_ocorrencias`, `obras_acoes` | — |
| `hooks/useFilaAcoes.ts` | `obras_acoes`, `obras_ocorrencia_analises`, `workspace_members`, `workspaces`, `obras_ocorrencias` | `sincronizar_alertas_obras_acoes` |
| `hooks/useFotosObra.ts` | `obras_fotos` | — |
| `hooks/useAnaliseOcorrencia.ts` | `obras_ocorrencia_analises`, `obras_ocorrencia_factos`, `obras_ocorrencia_referencias`, `obras_documento_versoes`, `obras_documentos` | — |
| `hooks/useRelatoriosEmitidos.ts` | `obras_relatorios_emitidos` | `emitir_relatorio_visita` |
| `hooks/useFormTemplates.ts` | `obras_formularios`, `obras_formularios_versoes` | `publicar_obras_formulario` |
| `hooks/useObrasWorkspace.ts` | `workspaces`, `workspace_members` | — |

**Limite Works:** componentes filhos e queries directas nas páginas de relatório podem acrescentar tabelas; a lista acima não deve ser interpretada como cobertura integral das 46 tabelas Works.

## Lex

| Ficheiro | Tabelas observadas | RPCs observadas |
|---|---|---|
| `hooks/useProcessos.ts` | `juridico_processos` | — |
| `hooks/usePrazos.ts` | `juridico_prazos` | — |
| `hooks/useFIRAC.ts` | `juridico_partes`, `juridico_factos`, `juridico_factos_partes`, `juridico_factos_documentos`, `juridico_questoes`, `juridico_questoes_factos`, `juridico_fontes`, `juridico_questoes_fontes`, `juridico_aplicacoes`, `juridico_aplicacoes_factos`, `juridico_aplicacoes_fontes`, `juridico_conclusoes`, `juridico_conclusoes_snapshots`, `juridico_conclusoes_eventos` | `transition_juridico_conclusao`, `create_juridico_conclusao_version` |
| `hooks/useDocumentos.ts` | `juridico_documentos`, `documentos` | — |
| `hooks/useActosProcessuais.ts` | `juridico_actos_processuais`, `juridico_actos_processuais_eventos` | — |

## Vet

| Ficheiro | Tabelas observadas | RPCs observadas |
|---|---|---|
| `hooks/useAnimais.ts` | `canil_animais` | — |
| `hooks/useClinico.ts` | `canil_registos_clinicos` | — |
| `hooks/useNinhadas.ts` | `canil_ninhadas` | — |
| `hooks/useReservas.ts` | `canil_reservas` | — |
| `hooks/useReservaCreate.ts` | `canil_reservas` | — |

## Dev

| Ficheiro | Tabelas observadas | RPCs observadas |
|---|---|---|
| `hooks/useProjectos.ts` | `dev_projectos` | — |
| `hooks/useIssues.ts` | `dev_issues` | — |
| `hooks/useAdrs.ts` | `dev_adrs` | — |

## Inspect

As páginas Inspect fazem queries directas via `inspectDb`/React Query. Foram encontradas as seguintes referências explícitas:

| Página | Tabelas observadas | RPCs observadas |
|---|---|---|
| `InspectDashboard` | `inspect_organisations`, `inspect_clients`, `inspect_establishments`, `inspect_client_establishments` | — |
| `InspectEstablishmentSetup` | `inspect_establishments`, `inspect_establishment_memberships`, `inspect_areas`, `inspect_equipment`, `workspace_members`, `workspaces` | — |
| `InspectHaccpPlanEditor` | `inspect_establishments`, `inspect_establishment_memberships`, `inspect_food_safety_plans`, `inspect_food_safety_plan_versions`, `inspect_haccp_version_events`, `inspect_processes`, `inspect_process_steps`, `inspect_hazards`, `inspect_control_measures`, `inspect_control_parameters` | `inspect_submit_haccp_version`, `inspect_approve_publish_haccp_version`, `inspect_create_haccp_plan`, `inspect_create_haccp_version` |
| `InspectMonitoring` | `inspect_establishments`, `inspect_establishment_memberships`, `inspect_food_safety_plan_versions`, `inspect_food_safety_plans`, `inspect_control_measures`, `inspect_control_parameters`, `inspect_areas`, `inspect_equipment`, `inspect_monitoring_controls`, `inspect_monitoring_tasks`, `inspect_monitoring_records`, `inspect_monitoring_record_events`, `inspect_monitoring_assignments` | `inspect_generate_monitoring_tasks`, `inspect_submit_monitoring_record`, `inspect_correct_monitoring_record` |
| `InspectCleaning` | `inspect_establishments`, `inspect_establishment_memberships`, `inspect_food_safety_plan_versions`, `inspect_cleaning_plans`, `inspect_areas`, `inspect_equipment`, `inspect_cleaning_assignments`, `inspect_cleaning_tasks`, `inspect_cleaning_records`, `inspect_cleaning_record_events` | `inspect_generate_cleaning_tasks`, `inspect_submit_cleaning_record`, `inspect_correct_cleaning_record` |
| `InspectReceiving` | `inspect_organisations`, `inspect_establishments`, `inspect_establishment_memberships`, `inspect_suppliers`, `inspect_food_products`, `inspect_receipts`, `inspect_receipt_items`, `inspect_lot_receipt_items` | `inspect_register_supplier_lot`, `inspect_finalize_receipt` |
| `InspectLotTransformation` | `inspect_organisations`, `inspect_establishments`, `inspect_establishment_memberships`, `inspect_lots`, `inspect_food_products` | `inspect_record_lot_transformation` |
| `InspectTraceability` | `inspect_organisations`, `inspect_establishments`, `inspect_lots` | `inspect_get_lot_traceability`, `inspect_record_lot_operation` |

## Conclusões operacionais

1. Lex tem eventos/versionamento de conclusões via RPC; o seed não deve inserir snapshots/eventos como se fossem registos correntes.
2. Works tem publicação de templates e emissão de relatórios via RPC; testar os contratos antes de gerar estes dados no seed.
3. Inspect tem escritas operacionais relevantes mediadas por RPC; não inserir directamente registos/eventos append-only para contornar os fluxos.
4. A leitura estática identifica dependências explícitas, mas não prova permissões por papel, validações de runtime, Storage, nem efeitos de triggers.
5. A lista não é um inventário completo de constraints, RLS ou FKs. Esses dados têm de ser cruzados com as migrações e catálogo antes de implementar o seed.

**Estado:** evidência de dependências directas recolhida para hooks principais de Works/Lex/Vet/Dev e para as oito páginas Inspect. Inventário funcional total continua aberto.
