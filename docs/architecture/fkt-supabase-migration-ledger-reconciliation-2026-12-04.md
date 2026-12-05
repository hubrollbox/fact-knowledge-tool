# FKT — reconciliação do ledger Supabase (auditoria de 04-12-2026)

**Project ref:** `gllrqrqonwuacjxbtgnp`  
**Fontes:** `supabase/migrations/` em `main`; histórico devolvido por `supabase_migrations.list_migrations`; consultas SQL exclusivamente de leitura ao catálogo e a objectos funcionais.  
**Estado:** reconciliação parcial; sem alterações remotas.

## 1. Contagem actual

| Indicador | Resultado |
|---|---:|
| Ficheiros locais em `main` | 241 |
| Registos no histórico remoto | 235 |
| Prefixos de versão com correspondência exacta | 132 |
| Nomes lógicos coincidentes com versão diferente | 95 |
| Ficheiros locais sem correspondência por versão ou nome | 14 |
| Nomes remotos sem ficheiro com o mesmo prefixo ou nome | 5 |
| Nomes lógicos com mais de uma versão remota | 5 |

Os grupos sobrepõem-se e não devem ser somados. Os números anteriores da auditoria de 03-12-2026 (231/227) ficaram desactualizados com a evolução de `main` e do histórico remoto.

## 2. Correspondências prováveis — Works

Os cinco ficheiros locais sem correspondência directa de nome têm nomes semelhantes a cinco registos remotos:

| Ficheiro local | Registo remoto | Evidência funcional lida |
|---|---|---|
| `20261129225000_add_works_budget_create_rpc.sql` | `20261130191608 works_budget_create_rpc` | Funções `private/public.works_create_budget` e `private.works_calculate_budget_line` existem |
| `20261130153000_add_works_budget_version_edit_rpc.sql` | `20261130191625 works_budget_version_edit_rpc` | Funções `private/public.works_save_budget_version` existem |
| `20261130160000_add_works_budget_import_confirm_rpc.sql` | `20261130191641 works_budget_import_confirm_rpc` | Funções `private/public.works_confirm_budget_import` existem |
| `20261130171000_add_works_budget_approval_notifications.sql` | `20261130191646 works_budget_approval_notifications` | Tabela `public.obras_orcamento_notificacoes` e funções de notificação existem |
| `20261130172000_classify_works_budget_material_changes.sql` | `20261130191631 works_budget_materiality_classification` | Função `private.works_budget_change_is_material` existe |

**Classificação:** correspondência funcional provável, não equivalência de conteúdo provada. A presença de funções/tabelas não demonstra que o SQL remoto seja byte-a-byte ou semanticamente igual ao ficheiro local. É necessário comparar `pg_get_functiondef`, definições de tabela, constraints, triggers, policies e grants antes de marcar como reconciliado.

## 3. Ficheiros sem correspondência directa — verificação por objecto

| Ficheiro local | Resultado da leitura remota | Classificação actual |
|---|---|---|
| `20260222000000_restore_initial_core_schema.sql` | Parte das tabelas legadas ainda existe, mas várias entidades centrais do ficheiro (`processos`, entre outras) não aparecem no esquema actual | Legado/supersessão provável; não aplicar. Requer decisão documental sobre obsolescência |
| `20261202240000_allow_pdf_budget_import_confirmation.sql` | `private.works_confirm_budget_import` existe, mas a definição remota ainda rejeita `formato_origem <> 'xlsx'` e declara que PDF permanece arquivado para análise manual | **Pendente**; efeito PDF não está aplicado |
| `20261203002400_seed_works_measurement_faq_drafts.sql` | As cinco perguntas desta migração não existem em `public.fkt_support_faq` | **Pendente** |
| `20261203150000_correct_core_module_activation_faq.sql` | As respostas remotas para as duas perguntas de activação continuam diferentes do texto desta migração | **Pendente** |
| `20261203160000_correct_works_detail_faq_tabs.sql` | A resposta remota sobre o detalhe de obra ainda não inclui os separadores Orçamentos e Medições e execução | **Pendente** |
| `20261203170000_correct_perito_amendments_faq.sql` | A resposta remota sobre rectificações/adendas continua com texto anterior; registo continua em rascunho | **Pendente** |
| `20261203171000_fkt_inspect_immutable_audit_pdf_reports.sql` | `public.inspect_reports` e as RPCs de relatório não existem | **Pendente** |
| `20261204100000_fkt_inspect_atomic_nonconformity_source_creation.sql` | `public.inspect_create_nonconformity_from_source` não existe | **Pendente** |
| `20261204100100_fkt_core_user_display_profiles.sql` | `public.user_profiles` não existe | **Pendente** |

Os outros cinco ficheiros da lista de 14 são os cinco casos Works da secção 2 e têm correspondência funcional provável.

## 4. Nomes lógicos repetidos no histórico remoto

Cinco nomes lógicos surgem em mais de uma versão remota:

- `fkt_inspect_haccp_support_faq_refresh` — existem dois ficheiros locais, com versões correspondentes às duas entradas remotas. Os conteúdos não são idênticos: a segunda versão acrescenta a despublicação de uma FAQ antiga. É uma sequência de alterações, não deve ser tratada como duplicado idêntico.
- `fkt_lex_conclusion_lifecycle_faq` — duas versões remotas, mas apenas um ficheiro local.
- `fkt_perito_report_lifecycle_rpcs` — duas versões remotas, mas apenas um ficheiro local.
- `fkt_inspect_assignment_role_separation` — duas versões remotas, mas apenas um ficheiro local.
- `retire_dev_support_public_content` — duas versões remotas, mas apenas um ficheiro local.

Nos quatro últimos casos, a origem SQL da versão adicional não está representada por um segundo ficheiro actual em `main`. Recuperar a origem no histórico Git/CI e comparar o estado final dos objectos antes de classificar a segunda entrada como correcção, reaplicação ou versão substituída. Não apagar nem reparar entradas nesta fase.

## 5. Estado das FAQs observado

A tabela `public.fkt_support_faq` existe. A consulta de contagem devolveu:

| Módulo | Total | Publicadas | Rascunhos |
|---|---:|---:|---:|
| Compliance | 5 | 5 | 0 |
| Core | 35 | 33 | 2 |
| Works | 55 | 43 | 12 |
| Inspect | 19 | 8 | 11 |
| Perito | 8 | 1 | 7 |
| Vet | 18 | 3 | 15 |
| Lex | 16 | 4 | 12 |
| Dev | 12 | 0 | 12 |

Esta contagem confirma que existem cinco FAQs Compliance publicadas na base remota. Não valida a exactidão jurídica ou funcional do seu conteúdo.

## 6. Próximas verificações necessárias

1. Comparar as definições remotas das cinco famílias Works com os ficheiros candidatos, incluindo grants, triggers, policies e constraints.
2. Tratar os nove casos da secção 3: oito efeitos funcionais por aplicar e uma migração legada por classificar. Não executar os três DDLs ausentes até revisão, testes e autorização própria.
3. Recuperar e comparar as quatro versões adicionais sem ficheiro local, sem `migration repair` automático.
4. Identificar migrações remotas sem ficheiro local e recuperar a origem SQL a partir de histórico Git/artefactos de CI ou backups autorizados.
5. Obter dump integral e seguro do esquema remoto e construir a matriz final por SQL, objectos, permissões e estado.
6. Só depois de aprovação explícita decidir se é necessária reparação do ledger. `migration repair`, `db push` e `apply_migration` permanecem proibidos nesta auditoria.

## 7. Decisão

**O ledger ainda não está reconciliado.** A auditoria já distingue correspondências funcionais prováveis de migrações comprovadamente pendentes. Não aplicar migrações em produção, não alterar o histórico remoto e não avançar para DDL do Compliance F1 até concluir a matriz e obter autorização separada.

## 8. Verificação read-only adicional — 05-12-2026

Após a integração do commit `221556ce3171a76c4362a19a9b6464935183bd42`, foi repetida a leitura do histórico e do catálogo remoto do projecto `gllrqrqonwuacjxbtgnp`. Não foram executados DDL, `migration repair`, `db push` ou alterações de dados.

### Estado confirmado

- O histórico remoto continua com **235 migrações**. A última versão devolvida é `20261204152816 publish_fkt_user_manual_faq`; as migrações locais `20261204213000`, `20261204214000` e `20261204215000` não constam do histórico remoto.
- `workspace_modules_slug_check` remoto aceita `perito`, mas `workspaces_modulo_check` **não aceita `perito` nem `core`**. A constraint remota actual é `CHECK (modulo IN ('juridico','canil','dev','obras','inspect'))`.
- As tabelas `fkt_global_admin_module_audit` e `workspace_module_onboarding` existem.
- As tabelas `fkt_module_subscriptions` e `fkt_stripe_webhook_events` não foram encontradas na consulta ao catálogo.
- A função remota `private.works_confirm_budget_import` continua a rejeitar formatos diferentes de XLSX, com a mensagem de que PDF permanece arquivado para análise manual.
- A função `public.inspect_get_audit_submission_chain_metadata(uuid)` existe.
- Não foram encontradas na consulta as funções `public.inspect_create_nonconformity_from_source` e `public.fkt_global_admin_activate_module`.

### Consequências operacionais

1. O merge da PR #534 actualizou o repositório, **não a base de dados de produção**. A aceitação de `perito` na constraint `workspaces_modulo_check` ainda não está aplicada remotamente.
2. A migração `20261204213000_fkt_core_free_workspace.sql` não é apenas uma alteração de constraint: também altera políticas, a função `private.can_manage_workspace_module` e cria `public.create_workspace_with_module`. Não a aplicar isoladamente como se fosse uma simples correcção de constraint.
3. A activação administrativa genérica e a facturação Stripe também não estão implantadas remotamente. Não activar a UI nem abrir subscrições com base apenas nas migrações locais.
4. A migração PDF de Works tem efeito funcional pendente; a definição remota foi confirmada como XLSX-only. Antes de a aplicar, validar a migração integral contra o esquema remoto e os testes de importação.
5. O ledger permanece **não reconciliado**. O passo seguinte é comparar os objectos e privilégios reais das migrações candidatas, preparar migrações correctivas estreitas e testadas e só depois executar uma sequência controlada de deployment e verificação.

**Limite desta verificação:** as consultas confirmam a presença/ausência dos objectos e a definição da função indicada. Não demonstram equivalência integral de todas as migrações, políticas, triggers, grants ou dados de produção.


## 9. Aplicação confirmada — Core/Perito — 05-12-2026

A migração de alinhamento das constraints Core/Perito foi aplicada à produção após integração da PR #537. A ferramenta de aplicação atribuiu a versão remota **20261205083152**, com o nome lógico `fkt_core_perito_workspace_slugs`; esta versão remota não coincide com o prefixo do ficheiro local `20261205090000_fkt_core_perito_workspace_slugs.sql`.

Verificação posterior, directamente no catálogo remoto:

- `public.workspaces_modulo_check` aceita `core`, `juridico`, `canil`, `dev`, `obras`, `inspect` e `perito`.
- `public.workspace_modules_slug_check` aceita os mesmos slugs.
- Os registos existentes foram preservados: `workspaces.modulo` manteve 2 registos `obras`; `workspace_modules.module_slug` manteve 2 `obras`, 2 `perito` e 1 `inspect`.
- A migração não activou Compliance nem alterou RLS ou regras de activação.

A integração no repositório foi feita pela PR #537 (commit de merge `12cfe0efaa8dc6ff4ddeda4281598439142a8967`); CI e testes Supabase da `main` passaram. A aplicação remota foi confirmada separadamente, pelo histórico e pela leitura das constraints.

### Nova verificação da importação PDF Works

A migração local `20261202240000_allow_pdf_budget_import_confirmation.sql` não deve ser aplicada directamente sobre a função remota actual. A definição remota de `private.works_confirm_budget_import` contém uma rejeição explícita de formatos diferentes de XLSX, mas também diverge do ficheiro local noutros pontos: a versão local acrescenta validação de totais acumulados e detecção de linha não recalculada, enquanto a versão remota não contém essas verificações. A versão local, por sua vez, não conserva a rejeição XLSX-only da versão remota.

**Estado:** pendente de reconciliação funcional e de testes. Não aplicada. Antes de qualquer alteração, comparar o fluxo de ingestão PDF, os estados da importação, a estrutura de linhas e os testes de confirmação; preparar uma função final que preserve as protecções financeiras e transaccionais já existentes. Nenhuma alteração foi feita à produção nesta verificação.


## 10. Aplicação confirmada — FAQs de medições Works — 05-12-2026

A migração local `20261203002400_seed_works_measurement_faq_drafts.sql` foi aplicada à produção após confirmação read-only de que as cinco perguntas previstas não existiam em `public.fkt_support_faq` para o módulo `works`. A ferramenta atribuiu a versão remota **20261205083721**, nome lógico `seed_works_measurement_faq_drafts`.

Verificação posterior confirmou as cinco entradas:

- diferença entre medição física e execução reportada;
- quem pode criar medições/registar execução;
- regras de edição após guardar;
- obtenção do relatório PDF;
- conteúdo do controlo de desvios.

**As cinco entradas permanecem em rascunho** (`is_published = false`, `reviewed_at = NULL`). Não foram publicadas nem alterada qualquer outra FAQ. A publicação fica dependente da validação funcional autenticada dos fluxos descritos; a presença destas entradas não prova, por si só, que todos os fluxos estejam operacionais em produção.


## 11. Aplicação confirmada — FAQs de activação Core — 05-12-2026

A migração local `20261205100000_correct_core_activation_faq_availability.sql`, integrada pela PR #540 (commit `b836f2db1ffd55b249ebd94e6b3e8a99bdda2d83`), foi aplicada à Supabase de produção depois de CI, compilação, TypeScript, testes da aplicação e testes Supabase da `main` terem terminado com sucesso.

O histórico remoto registou a migração como versão **20261205084958**, nome lógico `correct_core_activation_faq_availability`. A versão remota difere do prefixo local do ficheiro.

A verificação posterior confirmou a actualização das cinco respostas do Core:
- configuração do primeiro workspace;
- escolha ou alteração do módulo activo;
- mudança do módulo activo no workspace;
- motivo para não conseguir activar outro módulo;
- abertura/activação de um módulo.

As respostas passaram a indicar que **FKT Works é o único módulo aberto à activação normal**. Esta informação foi alinhada com a função `public.select_workspace_module` observada em produção e com o catálogo de módulos do repositório.

A migração alterou apenas o texto das respostas e `updated_at`. **Não alterou** `is_published`, `reviewed_at`, permissões, activações, checkout ou Stripe. As cinco FAQs continuam com `is_published = true`; os valores de `reviewed_at` foram preservados tal como estavam (três com data e duas sem data). Esta operação não constitui uma nova revisão editorial ou validação funcional dos restantes módulos.

**Limite:** esta correcção informativa não torna os outros módulos activáveis, não implementa subscrições Stripe e não resolve a divergência global do ledger. O ledger permanece **não reconciliado**.


## 12. Revalidação read-only do histórico remoto — 05-12-2026

A listagem directa do histórico de migrations da única Supabase FKT (`gllrqrqonwuacjxbtgnp`) voltou a devolver **235 registos**. A versão mais recente é **20261205084958**, com o nome lógico `correct_core_activation_faq_availability`.

Esta leitura confirma que:
- as aplicações descritas nas secções 9, 10 e 11 estão registadas no histórico remoto;
- as migrações locais posteriores, incluindo `20261205170000_exclude_removed_photos_from_visit_report_snapshots` e `20261205190000_save_works_activity_with_dependencies_atomically`, **não constam** do histórico remoto;
- não foi executado DDL, `migration repair`, `db push` ou `apply_migration` nesta verificação.

**Errata à secção 8:** o seu retrato das constraints Core/Perito e da última versão remota antecede as aplicações documentadas nas secções 9–11. Para o estado actual, prevalecem as verificações posteriores: as constraints `workspaces_modulo_check` e `workspace_modules_slug_check` já aceitam `core` e `perito`; a última versão remota é `20261205084958`. As restantes conclusões da secção 8 sobre ausência de objectos e diferenças funcionais só devem ser consideradas actuais quando não contraditas pelas secções posteriores e por nova consulta ao catálogo.

**Decisão mantém-se:** o ledger global não está reconciliado. A presença das três migrações aplicadas com versões remotas diferentes dos prefixos locais não autoriza inferir equivalência para outras migrações. Não aplicar as migrações #543/#546 nem executar reparações do histórico por aproximação de nomes.


## 13. Recontagem independente do inventário — 05-12-2026

Foi repetida a comparação entre a listagem integral de `supabase/migrations` na `main` e a listagem directa do histórico remoto da única Supabase. Esta verificação é read-only.

| Inventário | Resultado |
|---|---:|
| Ficheiros locais `.sql` | 263 |
| Registos devolvidos pelo histórico remoto | 238 |
| Nomes lógicos remotos não vazios e distintos | 216 |
| Nomes lógicos locais distintos | 261 |
| Nomes lógicos locais sem correspondência exacta remota | 50 |
| Nomes lógicos remotos sem ficheiro local com o mesmo nome | 5 |
| Registos remotos sem nome lógico | 17 |
| Última versão remota | `20261205084958` — `correct_core_activation_faq_availability` |

A contagem remota de **238** corrige a contagem de **235** registada na secção 12. A versão mais recente permanece `20261205084958`; a diferença de contagem não corresponde a três migrações posteriores à última versão. Para efeitos desta reconciliação, prevalece a listagem integral actual de 238 registos.

### Cinco nomes lógicos remotos com alias local conhecido

Os cinco nomes remotos sem correspondência literal de nome têm aliases locais identificados na reconciliação histórica de 01-12-2026:

| Nome lógico remoto | Ficheiro local correspondente |
|---|---|
| `works_budget_create_rpc` | `20261129225000_add_works_budget_create_rpc.sql` |
| `works_budget_version_edit_rpc` | `20261130153000_add_works_budget_version_edit_rpc.sql` |
| `works_budget_materiality_classification` | `20261130172000_classify_works_budget_material_changes.sql` |
| `works_budget_import_confirm_rpc` | `20261130160000_add_works_budget_import_confirm_rpc.sql` |
| `works_budget_approval_notifications` | `20261130171000_add_works_budget_approval_notifications.sql` |

A comparação histórica registou igualdade do conteúdo SQL após normalização de linhas/espaços para estes cinco aliases. A confirmação foi documentada em `docs/architecture/production-migration-reconciliation-2026-11-30.md`. Assim, estes cinco casos **não devem ser classificados como migrações pendentes nem reaplicados** apenas por divergência de nome.

### Dezassete entradas remotas sem nome lógico

A reconciliação histórica de 01-12-2026 registou comparação por timestamp dos 17 registos remotos sem nome: 16/17 conteúdos coincidentes com ficheiros locais; uma diferença em `20260508080201`, em que o SQL remoto contém um REVOKE adicional para `public.rls_auto_enable()`. O catálogo de produção confirmou o efeito desse REVOKE. Esta diferença deve continuar documentada, sem alterar cegamente o ficheiro local.

A listagem actual contém 21 ficheiros locais cujo nome lógico é um UUID. A diferença entre 21 ficheiros e 17 entradas sem nome exige correlação individual por versão/conteúdo; não se presume correspondência apenas por quantidade.

### Interpretação dos 50 nomes locais sem correspondência literal

Os 50 nomes locais sem correspondência exacta incluem aliases já identificados, nomes UUID e migrações locais posteriores ao último registo remoto, bem como casos históricos ainda por correlacionar. **Não são 50 migrações automaticamente aprovadas para aplicação.** A lista deve ser classificada por versão, SQL e estado dos objectos; o nome lógico isolado não prova ausência de aplicação nem equivalência funcional.

### Decisão

O ledger permanece **não reconciliado**. Esta recontagem corrige os números e recupera as correspondências históricas conhecidas, mas não prova equivalência integral do estado remoto com a cadeia local actual. Próximo trabalho seguro: correlacionar os 17 registos sem nome e classificar os ficheiros locais posteriores/sem correspondência literal, verificando objectos, permissões e efeitos. Não executar `migration repair`, `db push`, `apply_migration` ou DDL remoto sem revisão e autorização específica.


## 14. Migrações FAQ posteriores ao último registo remoto — 05-12-2026

A leitura do histórico remoto termina em `20261205084958`. As oito migrações FAQ seguintes existem em `main`, mas não constam do histórico remoto. Foi feita uma consulta read-only a `public.fkt_support_faq`, comparando as chaves estáveis (módulo/pergunta), respostas e estados de publicação.

| Migração local | Alteração prevista | Estado observado em produção |
|---|---|---|
| `20261205110000_correct_core_knowledge_base_faq.sql` | Corrigir duas respostas Core sobre pesquisa e filtro da Base de Conhecimento, sem alterar revisão/publicação | Ambas publicadas; ambas ainda descrevem cartões de módulo, em desacordo com a interface observada |
| `20261205120000_consolidate_works_action_faq.sql` | Actualizar a FAQ de criação de acção e despublicar a variante ortográfica duplicada | As duas variantes existem e estão publicadas; a resposta principal ainda descreve o formulário antigo |
| `20261205130000_correct_works_jpeg_attachment_faq.sql` | Acrescentar JPEG à lista de formatos aceites na FAQ de anexos | FAQ publicada; a resposta enumera JPG mas omite JPEG |
| `20261205140000_consolidate_core_faq.sql` | Despublicar quatro FAQs Core sobre conta/pesquisa/módulo e corrigir a resposta sobre escolha do módulo | As quatro FAQs antigas continuam publicadas; a resposta sobre escolha do módulo ainda não corresponde ao texto consolidado |
| `20261205150000_consolidate_module_availability_faq.sql` | Despublicar FAQs de disponibilidade Inspect/Lex/Vet e corrigir a resposta sobre aconselhamento jurídico Lex | As três FAQs de disponibilidade continuam publicadas; a resposta Lex contém a grafia antiga «fatual» |
| `20261205160000_correct_works_measurement_edit_faq.sql` | Corrigir duas respostas sobre distinção entre execução/medição/pagamento e edição de rascunhos | Ambas publicadas; a resposta de edição ainda inclui uma ressalva de disponibilidade que a migração pretende remover |
| `20261205180000_clarify_works_occurrence_read_edit_faq.sql` | Distinguir campos editáveis de documentos/histórico apenas consultáveis no dossier da ocorrência | FAQ publicada; resposta actual ainda afirma genericamente que os documentos associados podem ser editados conforme permissões |
| `20261205200000_clarify_works_action_queue_analysis_gaps_faq.sql` | Explicitar os indicadores de lacunas de análise na fila de acções | FAQ publicada; resposta actual não discrimina a conclusão e a recomendação como lacunas separadas |

A consulta confirmou as linhas-alvo e as diferenças de conteúdo/publicação descritas. Não foram alterados dados nem aplicadas estas migrações. As alterações são DML editorial, mas continuam a exigir validação da exactidão funcional das respostas e execução controlada; a sua ausência do histórico remoto não autoriza aplicá-las em bloco.

As migrações `20261205170000_exclude_removed_photos_from_visit_report_snapshots.sql` (#543) e `20261205190000_save_works_activity_with_dependencies_atomically.sql` (#546) também não constam do histórico remoto, mas são alterações funcionais/DDL e mantêm-se sujeitas às revisões técnicas já registadas. Não as agrupar com as correcções FAQ.

**Decisão:** ficam identificadas oito correcções FAQ pendentes de validação editorial/funcional e aplicação controlada. Não preencher `reviewed_at` artificialmente, não alterar estados de publicação fora das instruções explícitas das migrações e não executar DML remoto nesta ronda.
