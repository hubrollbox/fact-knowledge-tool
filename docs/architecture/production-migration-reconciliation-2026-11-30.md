# Reconciliação de migrações — Supabase FKT

**Data da verificação:** 01-12-2026  
**Repositório:** `hubrollbox/fact-knowledge-tool`  
**Branch/commit:** `main` — `3052c943eea15d3674763378d0b49cffcd0629df`  
**Projecto Supabase:** `gllrqrqonwuacjxbtgnp` (única instância FKT)

Este documento substitui a análise datada de 30-11-2026. A classificação baseia-se na árvore Git, em `supabase_migrations.schema_migrations`, em comparação SQL e em consultas read-only ao catálogo. Não é autorização para executar migrações em produção.

## 1. Resultado do confronto Git ↔ histórico remoto

| Elemento | Resultado |
|---|---:|
| Ficheiros locais `supabase/migrations/*.sql` | 169 |
| Entradas no histórico remoto | 168 |
| Pares com timestamp coincidente | 124 |
| Entradas remotas sem timestamp local exacto | 44 |
| Ficheiros locais distintos cobertos por essas 44 entradas | 43 |
| Ficheiro local sem versão remota nem alias correspondente | 1 |
| Baseline legado local-only, excluído da aplicação | 1 |

A duplicação que explica a diferença 44/43 é `fkt_lex_conclusion_lifecycle_faq`, registada duas vezes no histórico remoto. Os 43 ficheiros locais têm correspondência remota por nome lógico ou alias; os 44 conteúdos SQL remotos coincidem com os ficheiros locais correspondentes após normalização de CRLF/LF e espaços finais.

Os cinco aliases Works identificados são:
- `works_budget_create_rpc` ↔ `add_works_budget_create_rpc`;
- `works_budget_version_edit_rpc` ↔ `add_works_budget_version_edit_rpc`;
- `works_budget_materiality_classification` ↔ `classify_works_budget_material_changes`;
- `works_budget_import_confirm_rpc` ↔ `add_works_budget_import_confirm_rpc`;
- `works_budget_approval_notifications` ↔ `add_works_budget_approval_notifications`.

As migrações Inspect de recepção, lotes, abertura, timezone e eventos também têm aliases remotos. Exemplos confirmados:
- `20261130024000_fkt_inspect_package_openings.sql` → `20261201092351 / fkt_inspect_package_openings`;
- `20261130027000_fkt_inspect_lot_traceability_search.sql` → `20261201092408 / fkt_inspect_lot_traceability_search`;
- `20261130033000_fkt_inspect_lot_operation_events.sql` → `20261201092420 / fkt_inspect_lot_operation_events`;
- `20261201020000_fkt_inspect_establishment_timezone_package_openings.sql` → `20261201092427 / fkt_inspect_establishment_timezone_package_openings`.

## 2. Registos remotos sem nome

Existem 17 entradas remotas com `name = ''`. A comparação SQL com o ficheiro local do mesmo timestamp confirmou:
- 16/17 conteúdos coincidentes;
- uma diferença em `20260508080201`: o SQL remoto contém `REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM anon, authenticated, public`, ausente do ficheiro local.

O catálogo de produção confirma que `public.rls_auto_enable()` existe e que `anon`, `authenticated` e `PUBLIC` não têm EXECUTE; apenas `postgres` e `service_role` o têm. A divergência histórica fica documentada. Não acrescentar cegamente o REVOKE ao ficheiro local: numa reconstrução limpa a função pode não existir.

## 3. Comparação dos 124 pares por timestamp

A comparação foi feita por texto normalizado e sequência de tokens SQL, preservando literais:
- 93/124 são textualmente iguais após normalização;
- 17/124 têm a mesma sequência de tokens, apesar de diferenças de formatação/comentários;
- 14/124 têm diferenças de tokens e foram analisados individualmente.

### Classificação das 14 diferenças

| Versão | Classificação |
|---|---|
| `20260508080201` | Diferença do REVOKE descrita na secção 2; o efeito de permissões está presente em produção. |
| `20261119105529` | O remoto é bootstrap one-off de uma conta Auth específica; o ficheiro local é documentação para não semear uma conta pessoal em ambientes limpos. Não reaplicar. |
| `20261119105547` | O remoto altera uma constraint transitória de roles; o ficheiro local documenta que a constraint canónica é reconstruída numa migração posterior. Não aplicar isoladamente. |
| `20261119221530` | Migração intermédia de autorização de workspace, posteriormente substituída por `20261119222331`, `20261120124849` e `20261130174953`. Helpers, policies e ACL finais foram confirmados em produção. |
| `20261119225427` | Diferença transitória na policy de auto-leitura e no teste fail-fast do bootstrap. `20261119225727` substitui a policy; produção tem a policy final e a conta Global Admin configurada. |
| `20261119225608` | Diferenças de idempotência (`DROP POLICY IF EXISTS`) e comentários SQL. A migração posterior `20261119225727` endurece as policies com helper privado; tabelas, índices, triggers, RLS e policies finais foram confirmados. Eventos/anexos pertencem à migração seguinte `20261119225817`. |
| `20261119225727` | O remoto remove o wrapper público; o ficheiro local volta a criá-lo. A migração seguinte `20261119225732` cria o wrapper para a aplicação. O helper privado e as policies finais estão presentes. |
| `20261119225732` | O SQL remoto concede EXECUTE a `authenticated`; o ficheiro local inclui também `service_role`. A diferença é explicada pelos privilégios predefinidos de funções criadas por `postgres` no schema `public`, que incluem `service_role`. A ACL de produção corresponde a esse default; o helper privado não concede EXECUTE a `service_role`. |
| `20261120111103` | O ficheiro local acrescenta verificação do estado antes de reabrir ocorrências; a migração seguinte reconstrói a função com a restrição de estado resolvido. A definição actual de produção confirma a restrição. |
| `20261120111912` | O registo remoto não contém a reconstrução integral da função; o ficheiro local foi reconstruído a partir da definição e ACL observadas em produção. A ACL adicional para `service_role` é explicada pelos privilégios predefinidos do owner `postgres` no schema `public`. |
| `20261120210558` | Diferença entre `p.estado` e `p.estado::text`; a coluna real é `text`, pelo que o cast explícito não altera o comportamento. |
| `20261128183315` | O remoto executa UPDATE directo; o local envolve a operação num DO block e exige que a linha exista. A alteração de dados pretendida é a mesma quando a linha existe; o local acrescenta falha explícita. |
| `20261128192322` | O ficheiro local acrescenta despublicação de uma FAQ Inspect legada que não consta do SQL remoto. A FAQ está presente em produção com `is_published = false`; efeito satisfeito, origem exacta da despublicação não determinada. Não reaplicar. |
| `20261129185413` | Diferença na forma de expressar a transição do trigger Lex; a lógica é equivalente no ramo de confirmação. A definição actual de produção foi comparada. |

Estas classificações distinguem igualdade SQL de equivalência funcional/estado final. Não se alteraram ficheiros históricos para ocultar diferenças.

## 4. Migração local realmente pendente

A única migração local sem timestamp remoto ou alias lógico correspondente é:

`20261201103000_restrict_prepared_module_activation.sql`

Verificação read-only em produção:
- `private.can_manage_workspace_module(uuid,text)` não existe;
- as policies INSERT/UPDATE/DELETE de `workspace_modules` ainda não chamam esse helper;
- a migração não consta do histórico remoto.

A migração está, portanto, **pendente em produção**. Em `main`, contém testes pgTAP dedicados (13 asserções) para permitir Works e restringir módulos preparados ao workspace Demo autorizado. A reconstrução local e os testes passaram em CI.

**Não aplicar sem revisão e autorização específica.** Não usar `migration repair`, baseline artificial, renomeação ou DDL manual para disfarçar a divergência.

## 5. Estado físico de produção — pontos relevantes confirmados

Consultas read-only à única Supabase FKT confirmaram:
- 146 tabelas-base no schema `public`; 39 tabelas-base `inspect_*`;
- RLS activa nas 39 tabelas Inspect;
- estruturas Inspect de plano HACCP, monitorização, higienização, recepção, lotes, transformações, abertura, timezone e eventos presentes;
- RPCs de rastreabilidade, abertura e operações de lote presentes; eventos de lote continuam sem INSERT/UPDATE/DELETE directo para `authenticated`;
- `inspect_lot_openings` valida a data civil usando o fuso IANA do estabelecimento; a antiga constraint dependente de `timestamptz::date` foi removida;
- consola Global Admin, tabelas de suporte e objectos de orçamento/IVA Works observados em consultas anteriores estão presentes;
- a função de activação restrita de módulos preparados continua ausente.

A existência de tabelas/funções não equivale a validação funcional em browser/mobile nem a validação profissional HACCP.

## 6. Reconstrução e testes locais/CI

No commit `3052c943eea15d3674763378d0b49cffcd0629df`, em 01-12-2026:
- workflow **CI**: `success`;
- workflow **Supabase Database Tests**: `success`;
- o workflow de base de dados reconstrói a BD local com `supabase db reset --local` e executa `supabase test db --local`;
- execução CI: [46642284322](https://github.com/hubrollbox/fact-knowledge-tool/actions/runs/46642284322);
- execução Supabase Database Tests: [46642284263](https://github.com/hubrollbox/fact-knowledge-tool/actions/runs/46642284263);
- todos os passos, incluindo rebuild, verificação de migrações repetíveis, teste de concorrência Inspect e pgTAP, terminaram com `success`.

Estes resultados validam a cadeia versionada em `main` no ambiente local/CI. Não provam que a produção tenha exactamente o mesmo esquema: essa diferença está documentada acima.

## 7. Decisão operacional

1. Manter a migração `20261201103000` pendente até revisão final e autorização explícita para aplicação em produção.
2. Não reaplicar migrações cobertas por aliases remotos.
3. Não publicar FAQ em rascunho sem validação funcional do fluxo correspondente.
4. Preservar as diferenças históricas documentadas; não reescrever versões antigas para forçar igualdade.
5. Manter as issues #292 (Demo), #158 (modelo/RLS/Storage) e #176 (validação HACCP) abertas para os respectivos critérios funcionais e profissionais.

**Estado:** confronto de histórico e classificação das divergências concluídos nesta ronda. A reconstrução limpa em CI foi repetida com sucesso no commit `3052c943eea15d3674763378d0b49cffcd0629df`. A única migração local pendente continua deliberadamente por aplicar em produção, sujeita a revisão e autorização explícita. Nenhuma escrita foi feita na Supabase.
