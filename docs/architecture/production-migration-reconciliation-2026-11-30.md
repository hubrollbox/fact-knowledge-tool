# Reconciliação de migrações — produção — 30-11-2026

## Método e resultado

Comparação feita entre:
- os ficheiros `supabase/migrations/*.sql` na branch desta PR;
- o histórico remoto `supabase_migrations.schema_migrations` do projecto de produção `gllrqrqonwuacjxbtgnp`.

Resultado actual: **164 ficheiros SQL; 124 versões no histórico remoto; 124 correspondências exactas; 40 ficheiros sem versão correspondente**. Não existem versões remotas sem ficheiro de origem no repositório.

Importante: «sem correspondência no histórico» não significa automaticamente «aplicar». A classificação abaixo combina o histórico com a inspecção read-only dos objectos reais.

## Classificação dos 39 ficheiros sem correspondência

| Versão | Ficheiro | Estado verificado / decisão |
|---|---|---|
| 20260222000000 | restore_initial_core_schema | **Legacy — não aplicar.** É uma migração de reconstrução inicial; o esquema Core actual já existe e evoluiu muito para além deste baseline. |
| 20261128133000 | fkt_lex_conclusion_lifecycle_faq | **Conteúdo em falta.** A FAQ de versionamento não existe; a migração também actualiza a FAQ existente sobre factos/questões. Aplicar após revisão do texto. |
| 20261129011103 | countdown_events_workspace_scope | **Pendente.** A tabela ainda tem `user_id` e apenas a política antiga `own`; a migração de âmbito workspace não está reflectida. |
| 20261129020000 | fkt_global_admin_console | **Pendente.** A tabela de auditoria e as funções da consola não existem; a tabela de administradores globais já existe. |
| 20261129030000 | fkt_global_admin_read_only_overview | **Pendente, dependente de 29020000.** A função de overview não existe. |
| 20261129120000 | fkt_inspect_daily_monitoring | **Pendente.** Tabelas de controlos, tarefas e registos de monitorização não existem. |
| 20261129130000 | fkt_inspect_cleaning_hygiene | **Pendente.** Tabelas de planos, tarefas e registos de higienização não existem. |
| 20261129135500 | sync_workspace_owner_membership | **Pendente.** O único workspace não tem membership correspondente ao seu owner nem o trigger de sincronização. Esta PR antecipa a migração para antes da fundação de orçamentos. |
| 20261129140000 | create_works_budgeting_foundation | **Pendente.** Nenhuma das nove tabelas-base de orçamentos existe. |
| 20261129182000 | fkt_inspect_lifecycle_state_authorization | **Parcialmente reflectida, mas incompleta.** Os helpers existem, mas a versão actual não verifica o estado activo da organização/estabelecimento e as políticas consultadas ainda usam a lógica antiga. Aplicar depois das fundações de monitorização e higienização. |
| 20261129183000 | fkt_inspect_monitoring_role_revocation | **Pendente, dependente de 29182000.** Reaplica as políticas específicas de atribuição de tarefas depois da migração de ciclo de vida. |
| 20261129225000 | add_works_budget_create_rpc | **Pendente, dependente de 29140000.** A RPC de criação não existe. |
| 20261130020000 | fkt_inspect_receiving_foundation | **Pendente.** Fornecedores, produtos alimentares e recepções não existem. |
| 20261130021000 | fkt_inspect_receipt_finalization | **Pendente, dependente de 30020000.** A tabela de eventos e a RPC de finalização não existem. |
| 20261130022000 | fkt_inspect_lot_traceability | **Pendente, dependente de 30020000/30021000.** As tabelas de lotes e transformações não existem. |
| 20261130023000 | fkt_inspect_lot_operations | **Pendente, dependente de 30022000.** As RPCs de registo de lote e transformação não existem. |
| 20261130024000 | fkt_inspect_package_openings | **Pendente, dependente de 30022000.** A tabela de aberturas de embalagem e a RPC não existem. |
| 20261130025000 | fkt_inspect_historical_read_access | **Pendente, dependente das fundações Inspect anteriores.** As políticas de leitura histórica não estão instaladas nas novas tabelas. |
| 20261130026000 | fkt_inspect_lot_transformation_concurrency | **Pendente, dependente de 30023000.** A versão concorrente da RPC de transformação não existe. |
| 20261130027000 | fkt_inspect_lot_traceability_search | **Pendente, dependente de 30022000/30023000.** A RPC de consulta de rastreabilidade não existe. |\n| 20261130031000 | fix_application_type_enum_cast | **Pendente e necessária.** O tipo da coluna `applications.tipo` diverge: `text` na produção e `public.application_tipo` no esquema reconstruído. A migração foi reintroduzida nesta PR com cast dinâmico para o tipo real da coluna, mantendo a RPC compatível com ambos os esquemas. |
| 20261130033000 | fkt_inspect_lot_operation_events | **Pendente, dependente de 30022000/30023000.** A RPC de registo de eventos operacionais não existe. |
| 20261130130000 | works_budget_approval_rpcs | **Pendente, dependente da fundação e criação de orçamentos.** As RPCs de submissão e decisão não existem. |
| 20261130150000 | works_budget_import_foundation | **Pendente, dependente de 29140000.** A tabela de importações não existe. |
| 20261130153000 | add_works_budget_version_edit_rpc | **Pendente, dependente da fundação de orçamentos.** A RPC de edição/versionamento não existe. |
| 20261130160000 | add_works_budget_import_confirm_rpc | **Pendente, dependente de 30150000 e da criação de orçamentos.** A RPC de confirmação não existe. |
| 20261130170000 | add_fkt_support_navigation_faq | **Conteúdo em falta.** As três perguntas de navegação da Base de Conhecimento não existem. |
| 20261130171000 | add_works_budget_approval_notifications | **Pendente, dependente de 30130000.** Tabela, trigger e RPC de notificações não existem. |
| 20261130172000 | classify_works_budget_material_changes | **Pendente, dependente de 29140000/30153000.** A função de classificação de alterações materiais não existe. |
| 20261130173000 | works_measurements_execution_variations_foundation | **Pendente, dependente da fundação de orçamentos.** Tabelas de medições, execuções e variações não existem. |
| 20261130180000 | add_works_budget_faq | **Conteúdo em falta.** As cinco FAQs de orçamento não existem. Esta PR altera a inserção para não publicar enquanto DB e interface não estiverem disponíveis e validadas. |
| 20261130190000 | add_vet_animal_record_faq | **Conteúdo em falta.** As cinco perguntas operacionais listadas não existem; rever texto e aplicar após validação do módulo. |
| 20261130191000 | add_works_budget_version_pdf_faq_drafts | **Rascunhos em falta.** As FAQs de edição, versões, PDF e custos internos não existem; devem continuar não publicadas até validação. |
| 20261130200000 | add_lex_firac_workflow_faq | **Conteúdo parcialmente existente.** A FAQ «Como crio um processo no FKT Lex?» existe mas está não publicada; esta PR acrescenta um UPDATE explícito para a actualizar/publicar. As restantes perguntas não existem. |
| 20261130203000 | works_budget_internal_costs | **Pendente, dependente de 29140000 e das migrações de versionamento.** As funções de custos internos e as RPCs correspondentes não existem. |
| 20261130204000 | refresh_works_internal_costs_faq | **Pendente, dependente de 30203000 e da validação da interface.** Actualiza a FAQ de custos internos, mantendo-a não publicada. |
| 20261130210000 | add_inspect_operational_faq | **Conteúdo em falta.** As cinco FAQs operacionais não existem. Esta PR mantém-nas não publicadas até as respectivas tabelas/RPCs e fluxos serem disponibilizados. |
| 20261130220000 | add_core_account_workspace_faq | **Conteúdo em falta.** As cinco FAQs específicas de conta/workspace não existem; rever e aplicar após validação dos textos contra o onboarding actual. |
| 20261130230000 | add_dev_project_adr_faq | **Conteúdo parcialmente existente.** A FAQ de ADR já existe como não publicada. Esta PR corrige a chave exacta (`arquitetura`) e actualiza/publica a entrada existente em vez de a duplicar ou ignorar. |
| 20261130233000 | add_works_visit_report_version_faq | **Conteúdo parcialmente existente.** Actualiza a FAQ existente de ocorrência e acrescenta duas FAQs de snapshots. A migração de snapshots de relatório já consta do histórico remoto e a interface de consulta existe; validar o fluxo antes de publicar o novo conteúdo. |

## Migrações removidas ou reposicionadas nesta PR

- `20261120141500_revoke_anon_juridico_conclusao_version.sql`: redundante face a `20261120141458_enforce_anon_revoke_conclusion_rpc.sql`, já registada.
- `20261129231500_fkt_lex_deadline_alert_dedup.sql`: versão ultrapassada; a produção já tem o índice com hash criado pela migração registada `20261129190323`.
- `20261130031000_fix_application_type_enum_cast.sql`: reintroduzida com cast dinâmico a partir do tipo real da coluna. A produção usa `text`, enquanto a reconstrução local usa `public.application_tipo`; a divergência é real e deve ser tratada sem assumir um único tipo.
- A migração de sincronização owner, antes datada `20261130240000`, foi reposicionada como `20261129135500`, antes da fundação de orçamentos que depende de memberships.
- A política de revogação de leitura Inspect, antes datada `20261129174000`, foi reposicionada como `20261129183000`, depois da migração de ciclo de vida `20261129182000`.

## Sequência de execução — ainda não autorizada nem executada em produção

1. Countdown e consola de administrador: `29011103`, `29020000`, `29030000`.
2. Inspect base: `29120000`, `29130000`, depois `29182000` e `29183000`.
3. Works owner e orçamento: `29135500`, `29140000`, `29225000`, `30130000`, `30150000`, `30153000`, `30160000`, `30171000`, `30172000`, `30173000`, `30203000`.
4. Inspect recepção/lotes: `30020000`, `30021000`, `30022000`, `30023000`, `30024000`, `30025000`, `30026000`, `30027000`, `30033000`.
5. FAQs: executar individualmente, confirmando duplicados, estado de publicação e dependências da funcionalidade antes de publicar.

A sequência acima é uma proposta de dependências, não uma autorização de execução. Antes da produção, a cadeia deve passar pelos testes de base de dados e ser revista como conjunto. Não aplicar o baseline de 20260222000000.
