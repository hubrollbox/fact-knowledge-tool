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


## 5.1. Ambiguidade de privilégio — leitura de snapshots por owner/admin

A policy remota `inspect_audit_submissions_select_internal` permite SELECT quando:
- `private.inspect_is_audit_workspace_manager(audit_id)` é verdadeiro; ou
- existe atribuição activa `auditor/reviewer/observer`.

O helper de gestão considera owner/admin do workspace. O snapshot contém resultados, medições e metadados de evidência (embora exclua notas internas e paths privados). Assim, owner/admin sem atribuição pode ler o conteúdo integral do snapshot.

Há duas formulações documentais que precisam de decisão explícita:
- §24 do modelo relacional: owner/admin não têm acesso automático a conteúdo operacional privado sem atribuição;
- §25.1: owner/admin mantêm consulta histórica e podem revogar/offboard.

A leitura do snapshot submetido pode ser considerada consulta histórica autorizada ou acesso a conteúdo operacional reservado. A documentação actual não resolve essa fronteira. **Não alterei a policy nem a tratei como vulnerabilidade confirmada.**

Acção necessária:
1. decidir se owner/admin sem atribuição pode ler o snapshot integral após submissão;
2. se sim, documentar essa excepção como acesso histórico explícito e testar auditoria de acesso;
3. se não, limitar SELECT do snapshot a atribuições activas e fornecer a owner/admin apenas metadados/estado através de projecção própria;
4. acrescentar teste pgTAP negativo/positivo específico para owner/admin sem atribuição, sem depender de interpretação implícita.
