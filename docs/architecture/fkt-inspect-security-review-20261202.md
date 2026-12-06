**Nota de supersessão (06-12-2026):** Este documento preserva a revisão e as decisões registadas em 02-12-2026. As referências a `owner/admin` como papéis Core ficam substituídas pela issue #576: existe um único Administrador Global, separado do workspace; no workspace existem Owner, Editor e Viewer. Os papéis funcionais Inspect mantêm-se independentes.

---

# FKT Inspect — revisão read-only de segurança (02/12/2026)

**Estado: revisão estática do catálogo remoto e do código; não é certificação de segurança.**  
Projecto Supabase consultado: `gllrqrqonwuacjxbtgnp` (PostgreSQL 17.6.1). Todas as consultas desta revisão foram SELECT/read-only. Não foram alterados GRANTs, policies, funções, dados, Auth ou Storage.

## 1. Catálogo de funções privilegiadas

Consulta ao catálogo `pg_proc`/`pg_namespace` da instância remota:

| Verificação | Resultado |
|---|---:|
| Funções `private.inspect%` SECURITY DEFINER | 56 |
| Com `search_path = ''` | 53 |
| Com search_path não vazio | 3 |
| Sem configuração de search_path | 0 |
| Com EXECUTE para `authenticated` | 37 |
| Com EXECUTE para `anon` | 0 |

As 56 funções pertencem ao schema `private` e têm owner `postgres`. O schema `private` tem USAGE para `authenticated`, não tem USAGE para `anon`, e não concede CREATE a nenhum destes papéis.

**Limite de exposição API:** a documentação Supabase indica que `private` não é acessível pela Data API por defeito e que schemas customizados só ficam acessíveis quando explicitamente adicionados a Exposed schemas. A consulta SQL não revelou o valor efectivo da configuração da Data API no Dashboard. A inclusão/exclusão de `private` na lista real de Exposed schemas continua por confirmar no painel/API settings. Não assumir que o nome do schema, por si só, prova não exposição.

## 2. Três funções com search_path não vazio

Foram identificadas:

- `private.inspect_can_manage_establishment_membership(uuid,uuid,uuid,text,text)`: `pg_catalog, public, auth, private`.
- `private.inspect_can_read_establishment_history(uuid,uuid)`: `pg_catalog, public, auth`.
- `private.inspect_has_active_establishment_role(uuid,uuid,text[])`: `pg_catalog, public, auth`.

A leitura das definições mostra referências qualificadas a tabelas (`public.*`), helpers (`private.*`) e identidade (`auth.uid()`). Não foi identificada nesta revisão uma chamada a relação/tabela de aplicação não qualificada que demonstre, por si só, uma exploração por object shadowing. Ainda assim, a configuração difere do padrão `search_path = ''` usado nas restantes 53 funções. Recomenda-se normalizar para caminho vazio e qualificar explicitamente todas as referências, após confirmar que não existem dependências implícitas. Isto é hardening consistente, não uma vulnerabilidade explorável demonstrada.

## 3. EXECUTE e schema privado

- Nenhuma das 56 funções `private.inspect%` concede EXECUTE a `anon`.
- 37 concedem EXECUTE a `authenticated`; isto inclui helpers usados por policies e operações privadas invocadas por wrappers públicos `SECURITY INVOKER`.
- O facto de existir EXECUTE para `authenticated` não prova, isoladamente, exposição via REST: a disponibilidade por PostgREST depende de o schema estar na configuração Exposed schemas.
- Deve ser produzido um mapa função → dependências (policy, trigger, wrapper público, chamada interna) antes de revogar grants em lote. Revogação indiscriminada pode quebrar RLS e wrappers legítimos.
- Confirmar no Dashboard/API settings que `private` não está exposto. Se estiver exposto, removê-lo da lista; não basta confiar em RLS para funções, pois RLS não se aplica a EXECUTE.

## 4. Policies RLS remotas

A reconciliação anterior registou 59 tabelas-base `public.inspect_*` e 120 policies RLS associadas. A consulta actual a `pg_policies` confirma políticas separadas por comando e tabela em vários domínios: auditorias, resultados, medições, notas internas, evidências, convites/grants, carteira, HACCP, NC/acções e registos operacionais.

Esta contagem não demonstra que os predicados estejam semanticamente correctos. A revisão integral exige comparar, tabela a tabela:

1. GRANT de tabela/coluna;
2. RLS activa e policies por operação;
3. expressão `USING` e `WITH CHECK`;
4. helper chamado e papel/atribuição exigidos;
5. constraints/FKs compostas que preservam o mesmo tenant/auditoria/estabelecimento;
6. política Storage para o mesmo objecto e metadado.

A matriz `fkt-inspect-rls-policy-matrix.md` permanece documento conceptual; não substitui inventário de políticas reais e predicados do catálogo.

## 5. Testes existentes versus testes ainda necessários

A suite pgTAP `supabase/tests/fkt_inspect_audit_record_foundation.test.sql` já usa `SET LOCAL ROLE authenticated` e `set_config('request.jwt.claim.sub', ...)` para testar cenários positivos e negativos de convites, atribuições, resultados, medições, notas internas, transições e submissão. Também confirma:

- submissão única;
- hash SHA-256 correspondente ao snapshot;
- snapshot com resultados aprovados;
- exclusão de notas internas e paths privados;
- recusa de nova submissão;
- recusa de aprovação pelo próprio auditor e aprovação por reviewer distinto.

Estes são testes de autorização PostgreSQL com role e claims simulados dentro da suite de CI. **Não são testes com JWTs reais emitidos por Supabase Auth nem pedidos reais à Data API/Storage.** Por isso, não satisfazem o critério de validação ponta a ponta com sessões reais.

Continuam necessários:

- sessões JWT reais para owner, admin, editor/auditor, reviewer, observer, utilizador externo com grant e utilizador sem grant;
- duas organizações e clientes distintos, com tentativas cruzadas de leitura/escrita;
- revogação/expiração de atribuições e grants entre pedidos;
- upload, listagem e download Storage com sessão real, incluindo acesso após revogação;
- verificação da configuração efectiva de schemas expostos;
- testes de RPCs públicas e confirmação de que as funções internas não são alcançáveis directamente pela Data API.

Não criar utilizadores, memberships ou dados reais na produção para executar estes testes. Preparar ambiente local/CI com Auth fixtures e JWTs de teste; testes remotos de sessão exigem contas de teste autorizadas e planeamento separado.

## 6. Resultado e próximos passos

**Não foi demonstrada uma vulnerabilidade de execução anónima nas funções privadas Inspect:** o catálogo confirma zero EXECUTE para `anon`. Também não está demonstrado que a segurança esteja fechada.

Sequência recomendada:

1. Confirmar no Dashboard/API settings que `private` não está exposto.
2. Rever os 56 corpos por grupos funcionais e mapear os 37 grants de EXECUTE aos wrappers/policies que os necessitam.
3. Normalizar os três `search_path` não vazios depois de validar dependências.
4. Converter a matriz RLS conceptual num inventário real de policies, grants e helpers, por tabela e operação.
5. Completar testes locais/CI por actor e isolamento multi-tenant.
6. Executar testes com JWTs reais no ambiente de teste e Storage ponta a ponta.
7. Actualizar a reconciliação e só então pedir aprovação final de #158.

**Sem alterações à Supabase remota.** Não foram executados testes com JWTs reais nesta sessão, nem foi verificada a lista de Exposed schemas no Dashboard.


## 7. Decisão de privilégio — snapshots por owner/admin (02/12/2026)

**Decisão do produto:** owner/admin sem atribuição activa à auditoria podem consultar apenas metadados e estado. Não podem ler o snapshot integral, mesmo depois da submissão. A gestão da organização não equivale a acesso operacional.

Implementação preparada na migração `20261202180000_fkt_inspect_submission_metadata_minimum_privilege.sql`:
- a policy SELECT directa de `inspect_audit_submissions` exige atribuição activa `auditor/reviewer/observer`;
- owner/admin sem atribuição consultam uma RPC de projecção `inspect_get_audit_submission_metadata(uuid)`, que devolve apenas identificador, número/versão da submissão, datas, actor emissor e estado actual;
- a projecção não devolve `snapshot`, `snapshot_hash`, resultados, medições ou metadados de evidência;
- a RPC valida `auth.uid()` e `private.inspect_is_audit_workspace_manager(audit_id)` no servidor;
- os testes pgTAP cobrem owner e admin sem atribuição: leitura integral negada e consulta de metadados permitida.

A alteração foi integrada pela PR #421 em `main` (commit `15cbcac91c87db3d5321b7564c721a0adb95636f`). CI e Supabase Database Tests locais passaram, incluindo os nove novos testes pgTAP. **A migração continua por aplicar à Supabase remota**; o catálogo remoto ainda mostra os três helpers sem `search_path = ''`. Não houve escrita remota.


## 8. Actualização de segurança — 03/12/2026

### Hardening e regressão

- PR #421 integrada: normaliza para `search_path = ''` os três helpers privados identificados na secção 2. A migração está no repositório, mas não foi aplicada remotamente.
- PR #422 integrada no commit `9d6644b26b15ccbd74e9777c8402dfb1365abec1`: acrescenta dez verificações pgTAP transversais para RLS, grants, policies, EXECUTE anon, search_path dos `SECURITY DEFINER`, schema privado e Storage.
- CI e Supabase Database Tests da PR #422 passaram, incluindo reconstrução integral das migrações e pgTAP.

### Catálogo remoto e Security Advisor

- Foram contadas 73 funções `public/private.inspect_*` SECURITY DEFINER: 70 com `search_path = ''` e três sem essa configuração. As três são exactamente os helpers tratados pela PR #421, ainda não aplicada remotamente.
- Nenhuma função Inspect consultada concede EXECUTE a `anon`.
- O Security Advisor reporta 22 funções SECURITY DEFINER executáveis por `authenticated` em todo o projecto; 16 pertencem ao Inspect. A revisão dos 16 corpos confirmou verificações de identidade e autorização, directamente ou por delegação em helpers privados. Não se revogou EXECUTE em lote: são RPCs legítimas da aplicação e as revogações indiscriminadas quebrariam fluxos.
- O Advisor assinala também a protecção contra passwords comprometidas desactivada em Auth. É uma configuração global do projecto, fora do âmbito específico desta revisão RLS.

### Evidências de auditoria

- A policy da tabela `inspect_audit_evidence` permite a owner/admin da organização consultar metadados, ou a utilizadores com atribuição activa consultar metadados.
- A policy Storage `inspect_evidencias_read_linked` exige atribuição activa auditor/reviewer/observer para ler os bytes. Owner/admin sem atribuição não obtêm acesso aos ficheiros.
- Não existe policy de escrita directa autenticada no bucket; o upload é encaminhado pela Edge Function com preflight e registo autenticado.

### Pendências

1. Confirmar no Dashboard/API settings que o schema `private` não consta de Exposed schemas; esta configuração não é visível através do catálogo SQL nem da informação de projecto disponibilizada.
2. Aplicar a migração #421 à Supabase remota apenas após autorização explícita e janela de publicação.
3. Completar testes com JWTs reais para auditor, reviewer, observer, utilizador sem atribuição e utilizador externo, incluindo upload/download e revogação.
4. Continuar a revisão semântica integral das policies RLS por tabela/operação e isolamento entre organizações/estabelecimentos.
5. Decidir separadamente se activar a protecção Auth contra passwords comprometidas.

**Estado:** hardening e testes de regressão integrados no repositório; três funções remotas ainda aguardam a migração #421. Não foi feita qualquer escrita na Supabase remota.


## 9. Reconciliação do estado remoto — 05/12/2026

Esta secção prevalece sobre as referências históricas das secções 1, 2, 6, 7 e 8 que indicavam três helpers ainda sem hardening.

Consulta read-only ao catálogo da instância Supabase `gllrqrqonwuacjxbtgnp`:

| Verificação | Estado confirmado em 05/12/2026 |
|---|---:|
| Funções `private.inspect%` SECURITY DEFINER | 59 |
| Com `search_path = ''` | 59 |
| Com `search_path` não vazio ou ausente | 0 |

Os três helpers anteriormente assinalados — `inspect_can_manage_establishment_membership`, `inspect_can_read_establishment_history` e `inspect_has_active_establishment_role` — apresentam agora `search_path = ''` no catálogo remoto.

O histórico remoto contém a migração `20261203113344`, nome lógico `fkt_inspect_empty_search_path`. O ficheiro correspondente no repositório é `supabase/migrations/20261203130000_fkt_inspect_empty_search_path.sql`. Assim, a afirmação anterior de que o hardening ainda aguardava aplicação remota está desactualizada. Não reaplicar esta migração.

Consulta actual ao Security Advisor:
- 23 funções `SECURITY DEFINER` executáveis por `authenticated` em todo o projecto; 17 das entradas reportadas pertencem ao Inspect.
- Zero funções Inspect consultadas com `EXECUTE` para `anon`.
- Duas tabelas de cursores Inspect continuam com RLS activa e sem policies: `inspect_cleaning_schedule_cursors` e `inspect_monitoring_schedule_cursors`. A consulta de privilégios confirmou que `anon` e `authenticated` não têm SELECT/INSERT/UPDATE/DELETE directos nestas tabelas; o acesso é mediado por RPCs que validam papel e estabelecimento. Não criar policies directas apenas para eliminar o aviso.
- A protecção Auth contra palavras-passe comprometidas continua desactivada; é uma decisão global separada.

Foi revista adicionalmente uma amostra de RPCs públicas de rastreabilidade, lotes, abertura de embalagens, recepção, correcção de registos e evidências. As funções observadas usam `SECURITY DEFINER` com `search_path = ''`, derivam a identidade de `auth.uid()` e verificam papel activo no estabelecimento antes de escrever. As FKs compostas e triggers consultados preservam o âmbito organização/estabelecimento e validam as relações temporais da abertura e a origem dos lotes. Esta amostra não substitui revisão integral nem testes com JWTs reais.

### Pendências que se mantêm

1. Confirmar no Dashboard/API settings a lista efectiva de Exposed schemas e que `private` não está exposto. O catálogo SQL e `supabase/config.toml` do repositório não provam a configuração efectiva do projecto.
2. Rever semanticamente as 23 funções sinalizadas pelo Advisor e mapear os grants de `EXECUTE` às policies, triggers, wrappers e chamadas internas antes de qualquer revogação.
3. Executar ensaios com JWTs reais para atribuições, revogação, isolamento multi-workspace e Storage após revogação.
4. Concluir o inventário semântico de RLS por tabela/operação e validar os percursos mobile/desktop.

**Estado:** hardening dos 59 helpers privados Inspect confirmado no remoto; nenhuma alteração foi executada nesta ronda. A issue #158 permanece aberta pelas pendências acima.