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
