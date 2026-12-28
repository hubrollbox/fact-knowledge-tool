# FKT — reconciliação do histórico de migrações Supabase

**Data da auditoria:** 03-12-2026  
**Project ref:** `gllrqrqonwuacjxbtgnp`  
**Estado do projecto:** `ACTIVE_HEALTHY`  
**PostgreSQL:** `17.6.1.063`  
**Natureza:** auditoria de leitura; não foram executadas alterações à base de dados.

## Resultado

A auditoria comparou os ficheiros em `supabase/migrations/` na branch `main` com o histórico devolvido por Supabase para o projecto FKT.

| Indicador | Resultado |
|---|---:|
| Ficheiros de migração no GitHub | 231 |
| Registos no histórico Supabase | 227 |
| Ficheiros cujo prefixo de versão encontra correspondência exacta no histórico | 126 |
| Migrações com o mesmo nome lógico, mas versão temporal diferente | 94 |
| Ficheiros sem correspondência por versão ou nome no histórico remoto | 12 |
| Registos remotos sem ficheiro com o mesmo prefixo temporal | 101 |

Os grupos não são aditivos: os 94 nomes lógicos coincidentes estão dentro dos 101 registos remotos sem correspondência temporal exacta.

## Exemplos confirmados de divergência de versão

| Ficheiro no GitHub | Versão registada em Supabase | Nome lógico |
|---|---|---|
| `20261129020000_fkt_global_admin_console.sql` | `20261201092206` | `fkt_global_admin_console` |
| `20261129120000_fkt_inspect_daily_monitoring.sql` | `20261201092231` | `fkt_inspect_daily_monitoring` |
| `20261203000200_fkt_perito_foundation_phase1.sql` | `20261203121444` | `fkt_perito_foundation_phase1` |
| `20261203000900_fkt_perito_private_evidence_storage.sql` | `20261203121842` | `fkt_perito_private_evidence_storage` |
| `20261203171500_fkt_compliance_support_module.sql` | `20261203171518` | `fkt_compliance_support_module` |
| `20261203235958_fkt_perito_record_amendments.sql` | `20261203122146` | `fkt_perito_record_amendments` |

A existência de nomes lógicos iguais é um indício útil para reconciliação, mas não prova por si só que o conteúdo SQL dos ficheiros é idêntico ao que foi aplicado.

## Ficheiros sem correspondência por versão ou nome

A auditoria encontrou estes 12 ficheiros sem correspondência exacta por versão ou por nome lógico no histórico remoto:

- `20260222000000_restore_initial_core_schema.sql`
- `20261129225000_add_works_budget_create_rpc.sql`
- `20261130153000_add_works_budget_version_edit_rpc.sql`
- `20261130160000_add_works_budget_import_confirm_rpc.sql`
- `20261130171000_add_works_budget_approval_notifications.sql`
- `20261130172000_classify_works_budget_material_changes.sql`
- `20261202240000_allow_pdf_budget_import_confirmation.sql`
- `20261203002400_seed_works_measurement_faq_drafts.sql`
- `20261203150000_correct_core_module_activation_faq.sql`
- `20261203160000_correct_works_detail_faq_tabs.sql`
- `20261203170000_correct_perito_amendments_faq.sql`
- `20261203171000_fkt_inspect_immutable_audit_pdf_reports.sql`

Não se conclui que estes ficheiros estejam por aplicar: alguns podem estar representados por outras migrações ou por alterações feitas fora do fluxo versionado. É necessária comparação do SQL e dos objectos existentes.


## Migração de conteúdo público preparada após a auditoria

Foi acrescentado o ficheiro `20261204000400_align_public_faq_with_module_availability.sql` e o teste `supabase/tests/fkt_public_faq_availability.test.sql`. A migração é apenas uma proposta versionada para alinhar FAQ Core, Lex e Vet com o estado de acesso. **Não consta do histórico remoto e não foi aplicada.** Não executar `db push` nem assumir que o prefixo temporal permite aplicação segura: primeiro reconciliar o conteúdo SQL e os registos de versão já divergentes. A execução deve ocorrer apenas depois dessa reconciliação, seguida de consulta de verificação à Base de Conhecimento.

## Risco

Não é seguro criar e aplicar já novas migrações de F1 através de um fluxo normal de `db push` sem reconciliar primeiro o histórico.

O CLI pode considerar pendentes ficheiros cujo efeito já existe na base de dados, porque a versão do ficheiro não coincide com a versão registada. Isso pode provocar erros de objectos duplicados ou levar a tentativas de reaplicar alterações já existentes.

Também não é seguro corrigir automaticamente os prefixos apenas com base no nome lógico: há nomes repetidos, migrações que podem ter sido substituídas e ficheiros sem correspondência directa.

## Procedimento de reconciliação recomendado

1. Congelar temporariamente novas migrações de esquema no projecto de produção.
2. Obter uma cópia integral e segura do esquema remoto e dos ficheiros de migração versionados.
3. Construir uma matriz de correspondência por versão, nome lógico, conteúdo SQL e objectos resultantes.
4. Classificar cada caso como: aplicado e correspondente; aplicado com versão divergente; pendente; substituído/obsoleto; ou alteração remota sem ficheiro.
5. Rever cada correspondência divergente antes de qualquer operação de `migration repair` ou renomeação de ficheiros.
6. Registar a decisão e preservar o histórico original.
7. Só depois retomar a criação/aplicação de novas migrações.

A operação de reparação do histórico altera metadados de controlo do projecto, mesmo quando não altera tabelas. Deve ser feita separadamente, após revisão da matriz e autorização explícita. Não executar `apply_migration`, `migration repair`, `db push` ou qualquer alteração remota como parte desta auditoria.

## Decisão para FKT Compliance F1

A proposta do contrato comum de evidências e as migrações funcionais do Compliance ficam preparadas em documentação até a reconciliação estar concluída. A decisão evita introduzir mais uma versão de migração num histórico que já não está alinhado.

A fundação F1 continua a exigir:
- contrato Core de evidências reutilizável pelos módulos;
- catálogo normativo global versionado;
- dados operacionais isolados por workspace;
- RLS e privilégios mínimos;
- RPCs transaccionais e histórico append-only;
- testes pgTAP para isolamento, permissões, Storage e integridade referencial.

**Estado:** bloqueio de processo identificado; produção intacta. Esta auditoria não prova que todas as migrações remotas e locais são equivalentes. É necessária reconciliação baseada em conteúdo antes de retomar DDL.

## Matriz integral — nomes lógicos coincidentes com versão divergente

A tabela seguinte lista os pares obtidos por coincidência exacta do nome lógico do ficheiro com o campo `name` do histórico Supabase. É uma correspondência nominal para investigação, não prova de igualdade do SQL aplicado.

| Ficheiro no GitHub | Versão remota | Nome lógico |
|---|---|---|
| `20261128133000_fkt_lex_conclusion_lifecycle_faq.sql` | `20261201092446` | `fkt_lex_conclusion_lifecycle_faq` |
| `20261128192138_fkt_inspect_haccp_support_faq_refresh.sql` | `20261128192322` | `fkt_inspect_haccp_support_faq_refresh` |
| `20261129011103_countdown_events_workspace_scope.sql` | `20261130191017` | `countdown_events_workspace_scope` |
| `20261129020000_fkt_global_admin_console.sql` | `20261201092206` | `fkt_global_admin_console` |
| `20261129030000_fkt_global_admin_read_only_overview.sql` | `20261201092220` | `fkt_global_admin_read_only_overview` |
| `20261129120000_fkt_inspect_daily_monitoring.sql` | `20261201092231` | `fkt_inspect_daily_monitoring` |
| `20261129130000_fkt_inspect_cleaning_hygiene.sql` | `20261201092244` | `fkt_inspect_cleaning_hygiene` |
| `20261129135500_sync_workspace_owner_membership.sql` | `20261130191001` | `sync_workspace_owner_membership` |
| `20261129140000_create_works_budgeting_foundation.sql` | `20261130191036` | `create_works_budgeting_foundation` |
| `20261129182000_fkt_inspect_lifecycle_state_authorization.sql` | `20261201092250` | `fkt_inspect_lifecycle_state_authorization` |
| `20261129183000_fkt_inspect_monitoring_role_revocation.sql` | `20261201092255` | `fkt_inspect_monitoring_role_revocation` |
| `20261130020000_fkt_inspect_receiving_foundation.sql` | `20261201092313` | `fkt_inspect_receiving_foundation` |
| `20261130021000_fkt_inspect_receipt_finalization.sql` | `20261201092333` | `fkt_inspect_receipt_finalization` |
| `20261130022000_fkt_inspect_lot_traceability.sql` | `20261201092339` | `fkt_inspect_lot_traceability` |
| `20261130023000_fkt_inspect_lot_operations.sql` | `20261201092345` | `fkt_inspect_lot_operations` |
| `20261130024000_fkt_inspect_package_openings.sql` | `20261201092351` | `fkt_inspect_package_openings` |
| `20261130025000_fkt_inspect_historical_read_access.sql` | `20261201092356` | `fkt_inspect_historical_read_access` |
| `20261130026000_fkt_inspect_lot_transformation_concurrency.sql` | `20261201092402` | `fkt_inspect_lot_transformation_concurrency` |
| `20261130027000_fkt_inspect_lot_traceability_search.sql` | `20261201092408` | `fkt_inspect_lot_traceability_search` |
| `20261130031000_fix_application_type_enum_cast.sql` | `20261201092414` | `fix_application_type_enum_cast` |
| `20261130033000_fkt_inspect_lot_operation_events.sql` | `20261201092420` | `fkt_inspect_lot_operation_events` |
| `20261130130000_works_budget_approval_rpcs.sql` | `20261130191620` | `works_budget_approval_rpcs` |
| `20261130150000_works_budget_import_foundation.sql` | `20261130191153` | `works_budget_import_foundation` |
| `20261130170000_add_fkt_support_navigation_faq.sql` | `20261201092459` | `add_fkt_support_navigation_faq` |
| `20261130173000_works_measurements_execution_variations_foundation.sql` | `20261130191155` | `works_measurements_execution_variations_foundation` |
| `20261130180000_add_works_budget_faq.sql` | `20261201092505` | `add_works_budget_faq` |
| `20261130190000_add_vet_animal_record_faq.sql` | `20261201092510` | `add_vet_animal_record_faq` |
| `20261130191000_add_works_budget_version_pdf_faq_drafts.sql` | `20261201092516` | `add_works_budget_version_pdf_faq_drafts` |
| `20261130200000_add_lex_firac_workflow_faq.sql` | `20261201092522` | `add_lex_firac_workflow_faq` |
| `20261130203000_works_budget_internal_costs.sql` | `20261130191636` | `works_budget_internal_costs` |
| `20261130204000_refresh_works_internal_costs_faq.sql` | `20261201092528` | `refresh_works_internal_costs_faq` |
| `20261130210000_add_inspect_operational_faq.sql` | `20261201092534` | `add_inspect_operational_faq` |
| `20261130220000_add_core_account_workspace_faq.sql` | `20261201092539` | `add_core_account_workspace_faq` |
| `20261130230000_add_dev_project_adr_faq.sql` | `20261201092546` | `add_dev_project_adr_faq` |
| `20261130233000_add_works_visit_report_version_faq.sql` | `20261201092552` | `add_works_visit_report_version_faq` |
| `20261201000000_audit_works_vat_rate_changes.sql` | `20261201092434` | `audit_works_vat_rate_changes` |
| `20261201010000_works_measurement_execution_rpcs.sql` | `20261201092440` | `works_measurement_execution_rpcs` |
| `20261201020000_fkt_inspect_establishment_timezone_package_openings.sql` | `20261201092427` | `fkt_inspect_establishment_timezone_package_openings` |
| `20261201093000_split_works_vat_admin_write_policies.sql` | `20261201100311` | `split_works_vat_admin_write_policies` |
| `20261201103000_restrict_prepared_module_activation.sql` | `20261201140105` | `restrict_prepared_module_activation` |
| `20261201143000_inspect_organisation_respects_module_activation.sql` | `20261201151904` | `inspect_organisation_respects_module_activation` |
| `20261201170000_inspect_readonly_viewer_role.sql` | `20261201191344` | `inspect_readonly_viewer_role` |
| `20261201180000_fkt_inspect_assigned_task_alerts.sql` | `20261201172644` | `fkt_inspect_assigned_task_alerts` |
| `20261201190000_fkt_inspect_audit_template_schema.sql` | `20261202114912` | `fkt_inspect_audit_template_schema` |
| `20261201200000_inspect_evidence_upload_preflight.sql` | `20261201195025` | `inspect_evidence_upload_preflight` |
| `20261201203000_grant_works_demo_form_insert.sql` | `20261201202239` | `grant_works_demo_form_insert` |
| `20261201210000_inspect_task_generation_manager_only.sql` | `20261201200759` | `inspect_task_generation_manager_only` |
| `20261201213000_fkt_inspect_audit_template_owner_admin_lifecycle.sql` | `20261202114935` | `fkt_inspect_audit_template_owner_admin_lifecycle` |
| `20261201223000_fkt_inspect_audit_record_foundation.sql` | `20261202115104` | `fkt_inspect_audit_record_foundation` |
| `20261201230000_fkt_inspect_audit_assignment_foundation.sql` | `20261202115425` | `fkt_inspect_audit_assignment_foundation` |
| `20261201233000_fkt_inspect_audit_evidence_storage.sql` | `20261202115442` | `fkt_inspect_audit_evidence_storage` |
| `20261201235900_fkt_inspect_external_access_grants.sql` | `20261202115517` | `fkt_inspect_external_access_grants` |
| `20261202090000_fkt_inspect_audit_results.sql` | `20261202115559` | `fkt_inspect_audit_results` |
| `20261202100000_fkt_inspect_audit_measurements_internal_notes.sql` | `20261202115652` | `fkt_inspect_audit_measurements_internal_notes` |
| `20261202110000_fkt_inspect_audit_state_transitions.sql` | `20261202120653` | `fkt_inspect_audit_state_transitions` |
| `20261202120000_fkt_inspect_audit_submission_snapshots.sql` | `20261202120714` | `fkt_inspect_audit_submission_snapshots` |
| `20261202130000_harden_four_security_findings.sql` | `20261202114124` | `harden_four_security_findings` |
| `20261202131000_fkt_inspect_nonconformity_foundation.sql` | `20261202153552` | `fkt_inspect_nonconformity_foundation` |
| `20261202140000_fkt_inspect_nonconformity_typed_sources.sql` | `20261202153716` | `fkt_inspect_nonconformity_typed_sources` |
| `20261202150000_fkt_inspect_nonconformity_actions.sql` | `20261202153753` | `fkt_inspect_nonconformity_actions` |
| `20261202154400_fkt_perito_support_module.sql` | `20261203121438` | `fkt_perito_support_module` |
| `20261202160000_fkt_inspect_nonconformity_evidence_links.sql` | `20261202153824` | `fkt_inspect_nonconformity_evidence_links` |
| `20261202170000_fkt_inspect_nonconformity_verified_closure.sql` | `20261202154338` | `fkt_inspect_nonconformity_verified_closure` |
| `20261202180000_fkt_inspect_submission_metadata_minimum_privilege.sql` | `20261203101010` | `fkt_inspect_submission_metadata_minimum_privilege` |
| `20261203000100_fkt_perito_support_module.sql` | `20261203121438` | `fkt_perito_support_module` |
| `20261203000200_fkt_perito_foundation_phase1.sql` | `20261203121444` | `fkt_perito_foundation_phase1` |
| `20261203000300_fkt_perito_foundation_phase2.sql` | `20261203121459` | `fkt_perito_foundation_phase2` |
| `20261203000400_fkt_perito_report_immutability.sql` | `20261203121518` | `fkt_perito_report_immutability` |
| `20261203000500_fkt_perito_workspace_rls.sql` | `20261203121746` | `fkt_perito_workspace_rls` |
| `20261203000600_fkt_perito_creation_rpcs.sql` | `20261203121807` | `fkt_perito_creation_rpcs` |
| `20261203000700_fkt_perito_global_admin_activation.sql` | `20261203121819` | `fkt_perito_global_admin_activation` |
| `20261203000800_fkt_perito_inspection_workflow_rpcs.sql` | `20261203121831` | `fkt_perito_inspection_workflow_rpcs` |
| `20261203000900_fkt_perito_private_evidence_storage.sql` | `20261203121842` | `fkt_perito_private_evidence_storage` |
| `20261203001000_fkt_perito_measurements_analysis_rpcs.sql` | `20261203121859` | `fkt_perito_measurements_analysis_rpcs` |
| `20261203001100_fkt_perito_case_participants.sql` | `20261203121910` | `fkt_perito_case_participants` |
| `20261203001200_fkt_perito_create_case_property_rpc.sql` | `20261203121913` | `fkt_perito_create_case_property_rpc` |
| `20261203001300_fkt_perito_report_lifecycle_rpcs.sql` | `20261203122103` | `fkt_perito_report_lifecycle_rpcs` |
| `20261203001400_retire_dev_support_public_content.sql` | `20261203124237` | `retire_dev_support_public_content` |
| `20261203001600_fkt_perito_orphan_evidence_cleanup.sql` | `20261203122138` | `fkt_perito_orphan_evidence_cleanup` |
| `20261203001700_works_retry_rejected_measurement_execution_periods.sql` | `20261203122404` | `works_retry_rejected_measurement_execution_periods` |
| `20261203001800_works_budget_variation_registration_rpc.sql` | `20261203122919` | `works_budget_variation_registration_rpc` |
| `20261203001900_works_create_budget_variation_rpc.sql` | `20261203122948` | `works_create_budget_variation_rpc` |
| `20261203002000_works_edit_measurement_execution_drafts.sql` | `20261203123031` | `works_edit_measurement_execution_drafts` |
| `20261203002100_fkt_inspect_assignment_role_separation.sql` | `20261203123340` | `fkt_inspect_assignment_role_separation` |
| `20261203002200_fkt_inspect_immutable_audit_amendments.sql` | `20261203123619` | `fkt_inspect_immutable_audit_amendments` |
| `20261203002300_fkt_inspect_amendment_chain_metadata.sql` | `20261203124051` | `fkt_inspect_amendment_chain_metadata` |
| `20261203120000_harden_support_replies_and_attachments.sql` | `20261203124216` | `harden_support_replies_and_attachments` |
| `20261203130000_fkt_inspect_empty_search_path.sql` | `20261203113344` | `fkt_inspect_empty_search_path` |
| `20261203171500_fkt_compliance_support_module.sql` | `20261203171518` | `fkt_compliance_support_module` |
| `20261203235958_fkt_perito_record_amendments.sql` | `20261203122146` | `fkt_perito_record_amendments` |
| `20261203235959_seed_fkt_perito_faq_drafts.sql` | `20261203122226` | `seed_fkt_perito_faq_drafts` |
| `20261204000100_vet_clinical_followup_state.sql` | `20261203123259` | `vet_clinical_followup_state` |
| `20261204000200_seed_fkt_vet_clinical_faq_drafts.sql` | `20261203123302` | `seed_fkt_vet_clinical_faq_drafts` |
| `20261204000300_refresh_fkt_perito_faq_drafts.sql` | `20261203124148` | `refresh_fkt_perito_faq_drafts` |


## Revalidação de leitura — 03/12/2026

A consulta directa de leitura ao projecto `gllrqrqonwuacjxbtgnp` confirmou novamente o desfasamento relevante para Compliance: o ficheiro `20261203171500_fkt_compliance_support_module.sql` corresponde, por nome lógico, ao registo remoto `20261203171518`. A tabela de suporte aceita o módulo, mas isso não significa que exista domínio operacional: a consulta de catálogo confirmou zero tabelas `compliance_*` nos schemas `public` e `private`.

A mesma consulta confirmou que `workspace_modules.module_slug` ainda não aceita `compliance`. Não foi feita qualquer tentativa de alterar esta constraint ou as RPCs de selecção/activação.

O Core disponibiliza helpers de autorização por workspace. `core_tasks` tem RLS e privilégios de coluna para SELECT/INSERT/UPDATE e privilégio de tabela DELETE, mas as políticas verificadas não condicionam o acesso ao módulo Compliance activo. Assim, a tabela não pode ser considerada mecanismo de autorização suficiente para acções Compliance.

O bucket `fkt-perito-evidence` é privado e tem configuração específica para Perito; não existe bucket Compliance. Não se copiou a configuração nem se criou qualquer objecto Storage.

**Decisão operacional mantida:** congelar novas migrações de esquema até concluir a reconciliação conteúdo-a-conteúdo. Esta revalidação não altera a matriz anterior nem autoriza `migration repair`, `apply_migration`, `db push`, DDL remoto, deploy ou activação.


## Segunda passagem — verificação de objectos resultantes (03/12/2026)

Foi feita uma segunda passagem read-only sobre os ficheiros sem correspondência nominal/temporal e sobre os objectos que deveriam produzir. Esta passagem **não compara ainda integralmente o corpo de cada função SQL** e, por isso, não classifica uma migração como equivalente apenas porque encontrou objectos com o mesmo nome.

### Evidência observada no esquema remoto

- A migração legada `20260222000000_restore_initial_core_schema.sql` cria o modelo antigo com `public.processos`; no esquema actual, `public.processos` não existe e `public.dossiers` existe. É evidência de evolução/substituição do modelo, não fundamento para reaplicar o ficheiro.
- As migrações Works sem correspondência nominal incluem funções e estruturas cujo efeito está parcialmente presente: `obras_orcamentos`, `obras_orcamento_importacoes`, `obras_orcamento_notificacoes`, versões/linhas/eventos e as funções públicas/privadas de criação, edição de versões e confirmação de importações foram encontradas. Isto permite classificar esses objectos como existentes, mas **não prova equivalência integral do SQL** nem que cada ficheiro isolado foi aplicado.
- A migração `20261203171000_fkt_inspect_immutable_audit_pdf_reports.sql` não tem correspondência no ledger por versão ou nome. O seu objecto central, `public.inspect_reports`, não existe no esquema remoto; também não foi encontrado no inventário de tabelas um nome alternativo de relatório Inspect. Esta migração fica classificada como **não demonstrada como aplicada e provavelmente pendente**, exigindo revisão do bucket, tabela, funções, políticas e triggers antes de qualquer decisão.
- A tabela `public.fkt_support_faq` existe. A sua existência, por si só, não demonstra que as três migrações de correcção FAQ sem correspondência nominal tenham sido aplicadas; é necessário comparar os registos concretos e o conteúdo esperado.
- A migração `20261203002400_seed_works_measurement_faq_drafts.sql` tem como efeito esperado inserir rascunhos na FAQ. A existência da tabela não confirma a inserção nem a ausência de duplicados.

### Estado da reconciliação após esta passagem

| Grupo | Evidência actual | Classificação provisória |
|---|---|---|
| Modelo Core legado | `processos` ausente; `dossiers` presente | Substituído/evoluído; não reaplicar |
| Works — orçamento/importação/notificações | Tabelas e RPCs correspondentes encontradas | Efeito presente parcialmente; equivalência SQL por provar |
| Inspect — relatórios PDF imutáveis | `inspect_reports` ausente | Aplicação não demonstrada; provável pendente |
| FAQ | Tabela presente; conteúdo específico ainda não comparado | Indeterminado |

A matriz não está fechada. A próxima passagem deve comparar, função a função, o resultado de `pg_get_functiondef` com as definições versionadas e verificar constraints, índices, triggers, policies, grants e registos FAQ. Até essa comparação estar concluída, mantêm-se congeladas novas migrações e todas as operações de escrita remota.


### Divergência funcional confirmada — importação PDF no Works

A comparação directa da função remota `private.works_confirm_budget_import` com a versão em `20261202240000_allow_pdf_budget_import_confirmation.sql` revelou uma divergência material:

- O ficheiro versionado remove a restrição que impedia a confirmação de importações cujo formato de origem não fosse XLSX e acrescenta reconciliação do total global da importação.
- A função remota ainda contém a condição `IF v_import.formato_origem <> 'xlsx' THEN ...`, rejeitando formatos diferentes de XLSX, e não contém a reconciliação do total global acrescentada no ficheiro versionado.

**Classificação:** `20261202240000_allow_pdf_budget_import_confirmation.sql` não está reflectida na definição remota consultada. Não é uma migração a considerar aplicada só porque a RPC e as tabelas-base existem. O fluxo PDF não deve ser anunciado nem considerado operacional com base no código versionado enquanto a divergência não for resolvida e validada.

Esta constatação é baseada na definição SQL remota obtida por `pg_get_functiondef` e na função completa do ficheiro versionado. Não foi feita qualquer escrita na base de dados.

#### Revalidação read-only — 28/12/2026

A consulta foi repetida à Supabase oficial em 28/12/2026:

- O histórico remoto de migrações devolveu 300+ registos e não contém a versão `20261202240000` nem o nome lógico `allow_pdf_budget_import_confirmation`.
- A definição remota continua a rejeitar `formato_origem <> 'xlsx'`.
- A definição remota não contém as verificações adicionais da versão local para detectar linhas sem recálculo e reconciliar o total acumulado da importação.
- A versão local remove a restrição XLSX-only e acrescenta essas verificações, mas **não é equivalente à função remota**. Aplicá-la isoladamente substituiria a função completa e não constitui uma reconciliação segura.
- A interface `src/modules/obras/components/ImportarOrcamento.tsx` mantém um bloqueio explícito à confirmação PDF. A preparação PDF só permite corrigir a descrição; quantidade, unidade, preço unitário, subtotal e taxa de IVA de origem não são integralmente editáveis/preservados.

**Decisão mantida:** não executar a migração, não alterar a RPC remota e não anunciar confirmação PDF operacional. Próxima implementação segura: completar a revisão manual dos campos financeiros por linha e os respectivos testes; depois consolidar uma única definição SQL que preserve todas as verificações server-side e só então planear a reconciliação do ledger.


### Terceira passagem — FAQ e contrato de relatórios Inspect (03/12/2026)

#### FAQ: alterações versionadas não reflectidas

Consultas directas aos registos da FAQ remota revelaram:

- A FAQ Core `Como mudo o módulo activo do meu workspace?` continua com a resposta antiga, que encaminha para «Configuração inicial». O ficheiro versionado `20261203150000_correct_core_module_activation_faq.sql` altera essa resposta para a navegação actual por «Módulos» e detalhe do módulo. A alteração não está reflectida remotamente.
- A segunda FAQ Core (`Como escolho ou altero o módulo activo?`) também não corresponde integralmente à versão proposta no ficheiro; a resposta remota ainda descreve activação num botão do cartão, enquanto o texto versionado coloca a activação na página de detalhe.
- As cinco FAQ de medições/execução que `20261203002400_seed_works_measurement_faq_drafts.sql` deveria inserir não foram encontradas na tabela remota. Não há evidência de que este seed tenha sido aplicado.

**Classificação:** as duas alterações FAQ Core e o seed Works estão pendentes ou foram substituídos por outra alteração ainda não identificada. Não executar os ficheiros isoladamente antes de confirmar o ledger completo e as versões actuais dos registos.

#### Inspect: migração de relatórios PDF não está pronta para aplicação

A migração `20261203171000_fkt_inspect_immutable_audit_pdf_reports.sql` foi revista para além da tabela principal. A consulta remota confirmou que:

- O bucket `inspect-relatorios` não existe; apenas foi encontrado `fkt-perito-evidence`, privado e configurado para Perito.
- Não existem políticas de Storage para `inspect-relatorios`.
- A migração cria o bucket privado, mas não cria políticas de INSERT/SELECT no `storage.objects` que permitam ao utilizador autorizado carregar e consultar o PDF. A RPC de registo exige que o objecto já exista. Sem um fluxo de upload autorizado e testado, o percurso fica incompleto.
- A função de registo valida o formato do SHA-256, o tamanho declarado e a existência do objecto, mas a versão analisada não demonstra que o hash e o tamanho declarados correspondem aos bytes realmente armazenados. A integridade do artefacto exige validação efectiva do conteúdo no serviço que gera/carrega o PDF, e um contrato que impeça confiança cega em metadados fornecidos pelo cliente.
- O caminho Storage é validado estruturalmente, mas o modelo de autorização de upload/leitura e a ligação entre caminho, submissão e metadados têm de ser especificados em conjunto.

**Classificação:** migração não demonstrada como aplicada e, além disso, incompleta como contrato operacional de Storage. Não a aplicar tal como está. Antes de a considerar pronta, definir e testar upload, leitura, verificação do hash real, correspondência do tamanho/MIME, isolamento por auditoria/organização e impossibilidade de substituição ou remoção do PDF.

### Estado actualizado

| Área | Constatação | Consequência |
|---|---|---|
| FAQ Core | Duas respostas remotas continuam desactualizadas | Correcção não reflectida |
| FAQ Works | Cinco rascunhos esperados ausentes | Seed não demonstrado |
| Inspect Storage | Bucket e policies específicos ausentes | Fluxo PDF incompleto |
| Inspect integridade | Hash/tamanho recebidos como metadados não comprovam bytes | Exige contrato e validação adicional |

A reconciliação continua aberta. Mantêm-se congeladas todas as escritas remotas e a criação/aplicação de novas migrações até a matriz conteúdo-a-conteúdo estar fechada.


## Quarta passagem — comparação com o SQL guardado no ledger remoto (03/12/2026)

A tabela `supabase_migrations.schema_migrations` contém as colunas `version`, `statements`, `name`, `created_by`, `idempotency_key` e `rollback`. A coluna `statements` permite comparar o SQL registado como aplicado com os ficheiros versionados. Esta é uma evidência mais forte do que comparar apenas nomes ou objectos resultantes.

### Migrações Works confirmadas por comparação do SQL

Foram comparados os ficheiros completos com o único statement guardado no ledger. Depois de normalizar apenas BOM, finais de linha e espaços finais, o conteúdo coincide:

| Ficheiro local | Registo remoto | Resultado |
|---|---|---|
| `20261129225000_add_works_budget_create_rpc.sql` | `20261130191608 / works_budget_create_rpc` | Coincidente |
| `20261130153000_add_works_budget_version_edit_rpc.sql` | `20261130191625 / works_budget_version_edit_rpc` | Coincidente |
| `20261130160000_add_works_budget_import_confirm_rpc.sql` | `20261130191641 / works_budget_import_confirm_rpc` | Coincidente |
| `20261130171000_add_works_budget_approval_notifications.sql` | `20261130191646 / works_budget_approval_notifications` | Coincidente |
| `20261130172000_classify_works_budget_material_changes.sql` | `20261130191631 / works_budget_materiality_classification` | Coincidente |
| `20261203171500_fkt_compliance_support_module.sql` | `20261203171518 / fkt_compliance_support_module` | Coincidente |

Isto corrige a classificação provisória anterior: estas cinco migrações Works não estão apenas representadas por objectos com nomes coincidentes; o SQL integral guardado no ledger coincide com os respectivos ficheiros locais. A migração de confirmação de importação coincidente continua a ser a versão **XLSX-only**.

### Migrações repetidas no ledger

Foram encontrados dois nomes com duas entradas remotas cujo SQL coincide integralmente com o mesmo ficheiro local:

- `retire_dev_support_public_content`: versões `20261203102123` e `20261203124237`.
- `fkt_inspect_assignment_role_separation`: versões `20261203123122` e `20261203123340`.

As duas entradas de cada par contêm o mesmo SQL. Não foi feita reparação do ledger. É necessário perceber a origem das duplicações e avaliar a sua relação com o processo de migrações antes de qualquer operação de manutenção.

### Ficheiros sem correspondência SQL demonstrada

A comparação por conteúdo e as pesquisas no histórico confirmam que não foi encontrada entrada de migração que contenha o SQL das seguintes alterações locais:

- `20261202240000_allow_pdf_budget_import_confirmation.sql` — a entrada remota `works_budget_import_confirm_rpc` coincide com a versão XLSX-only anterior, não com esta alteração.
- `20261203002400_seed_works_measurement_faq_drafts.sql` — as perguntas previstas não aparecem nos registos FAQ remotos e não foi encontrada entrada de ledger com o respectivo SQL.
- `20261203150000_correct_core_module_activation_faq.sql` — a resposta Core remota permanece antiga; a entrada original `add_core_account_workspace_faq` não é esta correcção.
- `20261203160000_correct_works_detail_faq_tabs.sql`.
- `20261203170000_correct_perito_amendments_faq.sql`.
- `20261203171000_fkt_inspect_immutable_audit_pdf_reports.sql` — sem entrada com o SQL e sem tabela/bucket/policies esperados.
- `20261204000400_align_public_faq_with_module_availability.sql` — ficheiro preparado, posterior à data desta auditoria; não aplicado.

A ausência de correspondência no ledger não autoriza concluir que cada alteração é segura para aplicação isolada. Antes é necessário verificar se houve execução manual, alteração posterior dos mesmos registos ou substituição por outra migração.

### Contagem e interpretação

No branch auditado foram encontrados 232 ficheiros SQL locais e 227 entradas remotas. A comparação por nome lógico identificou 202 ficheiros com nome correspondente no ledger, embora várias versões locais tenham timestamps diferentes dos registos remotos. Existem ainda ficheiros locais antigos com nomes UUID sem correspondência nominal directa, migrações históricas substituídas e os ficheiros recentes listados acima sem correspondência.

**A contagem não é uma prova de sincronização.** A reconciliação exige comparação de SQL para cada migração relevante, análise das duplicações e validação dos efeitos/estado actual. Não executar `migration repair`, `db push`, DDL, grants, policies ou qualquer escrita remota nesta fase.


### Quinta passagem — bloco Perito e migrações Inspect próximas (03/12/2026)

A comparação do SQL local com `schema_migrations.statements` foi alargada ao bloco Perito e às migrações Inspect próximas.

**Coincidência integral confirmada** para as migrações locais Perito:
- `fkt_perito_support_module`
- `fkt_perito_foundation_phase1`
- `fkt_perito_foundation_phase2`
- `fkt_perito_report_immutability`
- `fkt_perito_workspace_rls`
- `fkt_perito_creation_rpcs`
- `fkt_perito_global_admin_activation`
- `fkt_perito_inspection_workflow_rpcs`
- `fkt_perito_private_evidence_storage`
- `fkt_perito_measurements_analysis_rpcs`
- `fkt_perito_case_participants`
- `fkt_perito_create_case_property_rpc`
- `fkt_perito_report_lifecycle_rpcs`
- `fkt_perito_orphan_evidence_cleanup`
- `fkt_perito_record_amendments`
- `seed_fkt_perito_faq_drafts`

As migrações Works de variações e edição de medições também coincidem integralmente:
- `works_retry_rejected_measurement_execution_periods`
- `works_budget_variation_registration_rpc`
- `works_create_budget_variation_rpc`
- `works_edit_measurement_execution_drafts`

A migração `harden_support_replies_and_attachments` e a migração `fkt_compliance_support_module` coincidem integralmente com o SQL guardado no ledger.

**Diferenças apenas em comentários SQL**, sem diferença no SQL executável depois de remover comentários de linha e normalizar espaços:
- `fkt_inspect_empty_search_path`
- `fkt_inspect_record_evidence`
- `fkt_inspect_assigned_task_alerts`

Nestes três casos, a diferença entre ficheiro e ledger é documental/comentários, não uma divergência executável identificada. A comparação foi feita sobre o texto completo, não apenas sobre o nome.

### Duplicação adicional confirmada

O ficheiro `fkt_perito_report_lifecycle_rpcs` coincide com duas entradas remotas: `20261203122028` e `20261203122103`. Ambas contêm o mesmo SQL. Assim, há agora três nomes lógicos com entradas duplicadas de SQL idêntico no ledger:
- `retire_dev_support_public_content`
- `fkt_inspect_assignment_role_separation`
- `fkt_perito_report_lifecycle_rpcs`

Não foi feita reparação. A duplicação deve ser investigada como questão de histórico/execução, sem remover registos por tentativa.

### Conclusão desta passagem

O bloco recente Perito e várias migrações Works/Inspect têm correspondência SQL comprovada no ledger. As divergências materiais que continuam abertas concentram-se nas alterações PDF do Works, nas correcções/seeds FAQ, no relatório PDF Inspect e na reconciliação de migrações históricas sem correspondência nominal directa. A reconciliação global continua incompleta; não executar operações de escrita remota.


## Sexta passagem — migrações históricas UUID e baseline Core (03/12/2026)

Foi feita comparação do conteúdo integral dos ficheiros históricos com prefixo temporal UUID (e um ficheiro OAuth com nome explícito) contra a coluna `statements` de `supabase_migrations.schema_migrations`. A comparação normalizou apenas BOM, finais de linha e espaços finais.

### Correspondência integral confirmada

| Ficheiro local | Versão remota | Resultado |
|---|---|---|
| `20260223104557_b02b5848-da23-4c5d-909f-466f9ebe45ea.sql` | `20260223104557` | Coincidente |
| `20260224004438_c7bb96f9-8b0a-4bab-a22c-558283a3a50b.sql` | `20260224004438` | Coincidente |
| `20260301165039_aa3ebb30-f871-4010-a0ce-c0646d155a69.sql` | `20260301165039` | Coincidente |
| `20260301165200_09ca1fc1-bd45-44aa-847a-dc64e8a5ded3.sql` | `20260301165200` | Coincidente |
| `20260301170107_f919465a-15ae-4b50-b0ec-760a799440ac.sql` | `20260301170107` | Coincidente |
| `20260304182938_user_oauth_credentials.sql` | `20260304182938` | Coincidente |
| `20260403061609_ba10a4e5-4003-49bc-bd9e-50dd78ed5c86.sql` | `20260403061609` | Coincidente |
| `20260404074820_a0edbf25-9ce8-4133-b570-21ff60532d6e.sql` | `20260404074820` | Coincidente |
| `20260405005736_4a95c829-8b01-439d-a8ed-9a93697fde6b.sql` | `20260405005736` | Coincidente |
| `20260405115122_16953e7b-0c2c-4a94-8fbc-26a8ee7493ab.sql` | `20260405115122` | Coincidente |
| `20260406063141_c8aa3359-1b8e-4364-bdfc-399a1d87efb4.sql` | `20260406063141` | Coincidente |
| `20260406063904_86d2d9ce-4fb5-468d-8570-8126afda39b2.sql` | `20260406063904` | Coincidente |
| `20260505200158_14298897-dc64-471a-8873-d0a3cffaf307.sql` | `20260505200158` | Coincidente |
| `20260506211233_5fd64c28-8498-46f8-a56b-e90876c0f6e4.sql` | `20260506211233` | Coincidente |
| `20260508063133_d1d1b8b8-d97c-4684-b12a-2d5347b4dc77.sql` | `20260508063133` | Coincidente |
| `20260508080201_31f3c96b-d585-42d0-be78-4cdbf824f9e8.sql` | `20260508080201` | **Divergente — ver abaixo** |
| `20260508080237_50a0ca40-9a1d-450e-b205-c3036bbc6d1f.sql` | `20260508080237` | Coincidente |

Resultado: 16 dos 17 ficheiros coincidem integralmente com o SQL guardado no ledger, após a normalização indicada. Os nomes UUID não são, por si, sinal de migração ausente; todos estes 17 prefixos têm entrada remota correspondente.

### Divergência material — `20260508080201`

O ficheiro local contém o comentário de que `public.rls_auto_enable()` não é criado por migração versionada e omite a revogação de EXECUTE sobre essa função. O SQL guardado no ledger remoto contém, em vez disso:

```sql
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM anon, authenticated, public;
```

A diferença não é apenas comentário: existe uma instrução SQL executável no ledger que falta no ficheiro local. A migração local não reproduz exactamente o estado histórico aplicado. Não alterar automaticamente o ficheiro nem o ledger; primeiro verificar a existência e definição actual da função, a origem da alteração e o impacto de segurança.

### Migração inicial Core — `20260222000000_restore_initial_core_schema.sql`

Não existe entrada com a versão `20260222000000` no ledger remoto. O ficheiro cria o modelo inicial baseado em `public.processos`; no esquema actual, `public.processos` não existe e `public.dossiers` existe. A evidência é compatível com um baseline inicial aplicado fora do histórico actual ou com uma sequência histórica posteriormente substituída, mas não permite escolher entre essas hipóteses.

**Classificação:** baseline histórico sem registo remoto demonstrado; não reaplicar e não marcar como pendente sem reconstruir a origem do esquema inicial. A sua ausência deve permanecer explícita na matriz.

### Consequência para a reconciliação

- 16 migrações históricas com prefixo UUID/nome antigo ficam confirmadas por conteúdo.
- Uma migração histórica apresenta divergência SQL executável e requer investigação específica.
- A migração inicial Core permanece sem prova de registo/aplicação no ledger.
- Não foi executada qualquer escrita na Supabase. Mantêm-se bloqueados `migration repair`, `apply_migration`, `db push`, DDL, grants, policies e alterações Storage.


### Seguimento da divergência `rls_auto_enable()` — estado remoto (03/12/2026)

Consulta read-only confirmou que `public.rls_auto_enable()` existe actualmente e é uma função `SECURITY DEFINER`, propriedade de `postgres`, com `search_path = pg_catalog`. O ACL actual contém apenas `postgres=X/postgres` e `service_role=X/postgres`; não concede EXECUTE a `anon`, `authenticated` ou `PUBLIC`.

Assim, a restrição de execução está efectiva no estado actual da produção. A divergência permanece no plano de reconstrução: o SQL remoto registado na versão `20260508080201` contém a revogação que o ficheiro local omite. Não foi feita qualquer alteração. Antes de corrigir o histórico versionado, verificar no repositório se a criação do event trigger e da função está representada noutro ficheiro e definir um ficheiro/migração de baseline fiel sem duplicar nem reexecutar a revogação de forma cega.


### Reavaliação das três duplicações do ledger — metadados (03/12/2026)

Consulta read-only aos campos `created_by`, `idempotency_key`, `rollback` e ao conteúdo de `statements` apurou:

| Nome lógico | Versões | Comparação do SQL | Metadados observados |
|---|---|---|---|
| `fkt_inspect_assignment_role_separation` | `20261203123122`, `20261203123340` | MD5 igual; 1665 caracteres | Mesmo `created_by`; idempotency_key e rollback nulos |
| `fkt_perito_report_lifecycle_rpcs` | `20261203122028`, `20261203122103` | MD5 igual; 9781 caracteres | Mesmo `created_by`; idempotency_key e rollback nulos |
| `retire_dev_support_public_content` | `20261203102123`, `20261203124237` | Diferença apenas de newline final; 269/270 caracteres | Mesmo `created_by`; idempotency_key e rollback nulos |

As três entradas foram criadas por `brandadministration@gmail.com`. A comparação confirma que o SQL das duas primeiras é byte-a-byte igual na representação concatenada; a terceira difere apenas por newline final. Isto não revela se houve repetição manual, retry ou execução duplicada por outro mecanismo. Não permite concluir que a duplicação seja inofensiva em todos os casos nem justifica remover registos.

**Decisão:** manter as seis entradas intactas. A investigação da origem exige cruzar os horários com logs/auditoria do serviço e histórico de execução disponível; sem essa evidência, a causa fica indeterminada.



## Sétima passagem — aplicação isolada da migração de privilégios (03/12/2026)

Após autorização explícita, foi aplicada isoladamente à produção a migração de segurança que remove privilégios directos excessivos de `anon` e privilégios estruturais de `authenticated`.

- Nome lógico remoto: `restrict_public_client_role_privileges`.
- Versão efectivamente registada no ledger: `20261203234842`.
- Ficheiro local alinhado: `supabase/migrations/20261203234842_restrict_public_client_role_privileges.sql`.
- O SQL guardado em `supabase_migrations.schema_migrations.statements` foi consultado e corresponde ao SQL enviado para aplicação (um statement; 1594 caracteres).
- O registo remoto foi confirmado por `list_migrations`.

### Verificações pós-aplicação

| Verificação | Resultado |
|---|---|
| `anon` SELECT/INSERT em `public.obras_acoes` | Revogado |
| `anon` SELECT em `public.fkt_support_faq` | Mantido |
| `anon` INSERT em `public.pilot_access_requests` | Mantido |
| `authenticated` TRUNCATE em `public.obras_acoes` e `public.workspace_members` | Revogado |
| `authenticated` REFERENCES e TRIGGER em `public.obras_acoes` | Revogado |

A consulta de verificação devolveu os valores esperados em todos os oito testes de privilégios. A aplicação não alterou políticas RLS nem dados de negócio.

### Reconciliação do ficheiro

O nome original `20261203200000_restrict_public_client_role_privileges.sql` não coincidia com a versão que o serviço registou ao aplicar a migração. O ficheiro foi renomeado no branch de correcção para o prefixo remoto exacto `20261203234842`, sem alterar o SQL. A comparação do statement remoto confirma a correspondência do conteúdo enviado.

Esta correcção é pontual e **não resolve a reconciliação global do histórico**. Não foi executado `db push`, `migration repair` nem qualquer aplicação em lote. As divergências históricas e os defaults de `supabase_admin` permanecem fora do âmbito desta operação.

Os alertas independentes do Security Advisor — incluindo funções `SECURITY DEFINER` executáveis por utilizadores autenticados — continuam a exigir análise individual; não foram alterados nesta passagem.



## Revalidação dirigida para o finding Lex — 08/12/2026

Foi feita uma nova leitura directa do ledger de produção e uma comparação por conteúdo das migrações que criaram e endureceram a RPC de conclusões.

### Estado actual do ledger

- O ledger remoto contém **269 entradas**.
- A versão mais recente antes desta correcção é `20261208124244 / align_fkt_terms_acceptance_v2`.
- Não foram alteradas nem removidas entradas históricas.
- A comparação normalizada do SQL confirma correspondência integral para:
  - `20261120145055 / harden_juridico_conclusao_creation`;
  - `20261127232040 / harden_public_rpc_search_paths`;
  - `20261208124244 / align_fkt_terms_acceptance_v2` (diferença apenas de whitespace final, removida na comparação).

### Reconstrução da RPC Lex

A definição efectiva em produção confirma que `public.create_juridico_conclusao_version` é `SECURITY DEFINER`, usa `search_path = ''`, exige autenticação, valida `public.workspace_can_write`, cria sempre uma versão em rascunho e serializa a numeração com advisory lock.

A migração `harden_public_rpc_search_paths` explica a alteração posterior do `search_path`; não se trata de uma divergência sem origem. O defeito funcional permanece: a RPC não consulta `private.workspace_module_is_active(_workspace_id, 'juridico')`.

O helper remoto verifica a existência de uma linha activa em `public.workspace_modules` para o workspace e slug `juridico`. A correcção preparada limita-se a acrescentar essa condição à RPC, preservando a restante lógica e os privilégios.

### Correcção e validação preparadas

- Migração nova: `supabase/migrations/20261208150000_gate_lex_conclusions_by_module_activation.sql`.
- Teste actualizado: `supabase/tests/fkt_public_rpc_authorization.test.sql`.
- O teste cobre owner e editor com Lex activo, rejeição de ambos quando inactivo (`42501`), manutenção da rejeição do viewer e continuidade do fluxo activo.
- CI: sucesso no commit `238cd6c`.
- Reconstrução local da base de dados a partir das migrações: sucesso.
- pgTAP: **138 ficheiros / 1 980 testes, todos passaram**.

A migração Lex está versionada e validada em CI, mas **ainda não foi aplicada à produção**. A aplicação requer autorização específica. A reconciliação global do histórico permanece aberta para as restantes migrações sem correspondência e duplicações já identificadas; esta passagem não autoriza `migration repair`, `db push` nem alterações às entradas históricas.


## Correcção de estado — RPC Lex e provisionamento Demo (08/12/2026)

Esta secção corrige o estado operacional descrito na passagem anterior, que ficou desactualizado após a integração e aplicação das alterações.

### RPC de conclusões Lex

- A função efectiva em produção foi consultada directamente e contém a verificação `private.workspace_module_is_active(_workspace_id, 'juridico')`, com rejeição `42501` quando o módulo não está activo.
- A suite `supabase/tests/fkt_public_rpc_authorization.test.sql` cobre criação autorizada com o módulo activo, rejeição do Owner e Editor quando inactivo, rejeição do Viewer e criação pelo Editor quando activo.
- O ficheiro actualmente versionado em `main` é `20261208150000_gate_lex_conclusions_by_module_activation.sql`. O ledger consultado anteriormente identificou em produção a versão `20261208131122` com o mesmo propósito lógico. **Não foi ainda documentada uma comparação integral entre o SQL dessa entrada remota e o ficheiro local**; a divergência de versão permanece por reconciliar e não deve ser resolvida com `migration repair` ou reaplicação.
- Assim, o bloqueio funcional da RPC está confirmado como corrigido em produção; a reconciliação do histórico de migrações continua aberta.

### Provisionamento de contas Demo

- PR #604 foi integrada em `main` (merge commit `877c765e56ecb423d8228aa5d7eb5b3e24592ded`).
- A migração `20261208143020_fkt_demo_provision_audit_append_only` consta do histórico aplicado e a tabela `fkt_demo_provision_audit` tem RLS activa, leitura restrita ao Administrador Global e escrita de serviço.
- A Edge Function `provision-fkt-demo-users` foi publicada depois do merge; a versão activa observada é **34**, com JWT obrigatório. O código publicado exige acção explícita, não altera palavras-passe de contas existentes, não substitui memberships/preferências existentes e regista eventos persistentes de sucesso/falha.
- A validação funcional autenticada contra a função publicada continua necessária. O deploy técnico, por si só, não prova os cenários reais de sucesso, conflito, falha parcial e repetição.


### Revisão dos caminhos OAuth indirectos — 08/12/2026

Foram inspeccionados os ficheiros `oauth-init`, `oauth-callback`, `save-oauth-credentials`, `oauth-disconnect` e `service-proxy`, bem como a migração e os testes de credenciais server-only.

- `oauth_tokens`: a consulta de privilégios não encontrou grants de tabela para `authenticated`; a migração revoga os privilégios de `PUBLIC`, `anon` e `authenticated` e mantém acesso de serviço. Os caminhos Edge consultados filtram por `user.id` obtido de sessão validada ou por utilizador associado ao nonce consumido.
- `user_oauth_credentials`: `authenticated` só tem SELECT nas colunas não secretas; não tem SELECT em `client_secret` nem privilégios de escrita. A vista `user_oauth_credentials_safe` usa `security_invoker=true`, filtra por `auth.uid()` e devolve uma máscara fixa em vez do segredo.
- `oauth-init` valida a sessão, limita serviço/provider, guarda nonce aleatório e origem de retorno validada. `oauth-callback` consome o nonce atomicamente, valida identidade OIDC quando aplicável e guarda tokens apenas no servidor.
- `save-oauth-credentials`, `oauth-disconnect` e `service-proxy` validam a identidade do utilizador antes de usar service role e restringem as operações ao seu próprio `user.id`.
- A suite `fkt_oauth_server_only.test.sql` cobre privilégios, políticas, RLS e a vista segura.

**Resultado desta revisão de código e catálogo:** não foi identificado um caminho de leitura directa dos tokens ou do `client_secret` pelo papel `authenticated`. Isto não equivale a um teste dinâmico de todas as chamadas Edge publicadas; a validação funcional e de logs permanece distinta da revisão estática.

Não foram alteradas policies, grants, tokens, credenciais ou funções remotas nesta passagem.


## Lacuna da autorização operacional do Administrador Global — fotografia histórica de 08/12/2026 (superada)

> **Nota de supersessão:** esta secção regista o estado observado em 08/12/2026, antes da integração da PR #606. A conclusão de que a equivalência operacional ainda não estava reflectida nos helpers centrais deixou de ser válida após a PR #606, integrada em `main` pelo commit `4499c950cad0cc61e84f817e6d42396225a3e7a2`.
>
> A migration `20261208161000_global_admin_owner_equivalent_workspace_access.sql` introduziu `private.workspace_has_owner_access(uuid)`, que devolve verdadeiro para o Owner real ou para o Administrador Global, sem criar membership nem alterar `workspaces.user_id`. Os helpers centrais de leitura/escrita e gestão de membros, bem como o helper dedicado `private.inspect_can_manage_audit_templates(uuid)`, usam esta equivalência. A PR acrescentou também auditoria privada para operações globais abrangidas. A aplicação remota das migrations foi posteriormente confirmada por consulta read-only em 10/12/2026.
>
> Mantêm-se válidas apenas as limitações específicas documentadas abaixo que não tenham sido cobertas pela PR #606. A equivalência central não prova, por si só, a cobertura ponta a ponta de todas as operações, RPCs, Edge Functions, Storage ou papéis funcionais dos módulos.

### Evidência directa

- `private.workspace_role_for_current_user(uuid)` devolve explicitamente `NULL` quando `auth.uid()` é o Administrador Global.
- `private.workspace_can_read(uuid)` e `private.workspace_can_write(uuid)` dependem desse resolvedor; não concedem, portanto, leitura/escrita ao Administrador Global.
- Os wrappers públicos `workspace_can_read(uuid,uuid)` e `workspace_can_write(uuid,uuid)` delegam nos mesmos helpers.
- As policies RLS de Works, Inspect, Lex, Perito, Vet, Dev, Core e Workspaces que usam estes helpers não concedem acesso operacional global por esta via.
- **Achado histórico, corrigido pela PR #606:** `public.works_remove_photo(uuid,text)` era executável por `authenticated`, mas a função privada exigia papel `owner` e não verificava a identidade Global Admin. A migration `20261208161000_global_admin_owner_equivalent_workspace_access.sql` passou a usar `private.workspace_has_owner_access(v_workspace_id)` na função privada, cobrindo Owner real e Administrador Global sem alterar titularidade.
- Inspect contém operações adicionais que exigem papéis funcionais de estabelecimento (manager/HACCP/auditor/staff); não se deve equiparar automaticamente a Administração Global a todos estes papéis sem mapear quais representam poderes do Owner.

### Classificação e decisão de execução

Esta é uma lacuna de autorização face à regra de produto aprovada, não uma elevação de privilégios de utilizadores comuns. A correcção não deve criar memberships, alterar `workspaces.user_id`, nem devolver o papel `owner` ao Administrador Global. Também não deve alargar em bloco os papéis funcionais Inspect.

A implementação exige uma via explícita de autorização global separada do papel Core, revisão dos helpers centrais e tratamento individual das operações específicas por módulo. Os testes devem cobrir Administrador Global, Owner, Editor, Viewer e outro Owner em workspace distinto, incluindo auditoria das operações sensíveis.

A verificação foi read-only. Não foram alteradas funções, policies, grants, memberships ou dados na BD oficial.


## Estado posterior — autorização operacional equivalente ao Owner (PR #606)

A PR #606 integrou a migration `20261208161000_global_admin_owner_equivalent_workspace_access.sql` e os testes associados. O helper `private.workspace_has_owner_access(uuid)` valida a existência do workspace e aceita o titular real (`private.workspace_is_owner`) ou a identidade Global Admin (`private.is_fkt_global_admin`). Os helpers centrais de leitura, escrita e gestão de membros delegam nesta decisão; o helper dedicado de gestão de templates Inspect também a utiliza, cumulativamente com o estado activo da organização e a activação do módulo.

A evidência read-only posterior registada nesta issue confirma que as migrations relevantes estão aplicadas na Supabase oficial. Esta confirmação não substitui testes autenticados de browser, isolamento entre dois workspaces, validação de cada operação de domínio nem revisão dos caminhos alternativos de Storage/Edge Functions. A conclusão correcta é: **equivalência operacional central implementada e aplicada; cobertura ponta a ponta e runtime continuam pendentes**, conforme os critérios abertos da issue #576.
