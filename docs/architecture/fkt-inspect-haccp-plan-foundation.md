# FKT Inspect — fundação do plano HACCP versionado

**Estado da entrega original (29/11/2026):** a fundação física foi integrada em `main` e aplicada à Supabase de produção. Naquele momento, a interface HACCP e a publicação transaccional ainda não estavam implementadas. **Estado actualizado (02/12/2026):** a interface e o ciclo de revisão/publicação foram integrados pela PR #206 e estão cobertos pela reconciliação de implementação em [`fkt-inspect-implementation-reconciliation.md`](fkt-inspect-implementation-reconciliation.md), secção 11. Para o estado actual, prevalece essa reconciliação; as descrições seguintes sobre trabalho pendente são históricas.
**PR:** #199 — merge `68878d6e779332b74f97907a1b03a8a907a0ed99`.  
**Migração:** `20261129010000_fkt_inspect_haccp_plan_foundation.sql`  
**Teste:** `fkt_inspect_haccp_plan_foundation.test.sql`

## Âmbito desta entrega

A primeira fatia técnica cria a estrutura normalizada para:

1. Planos HACCP por estabelecimento.
2. Versões numeradas de cada plano.
3. Processos e etapas por versão.
4. Perigos associados às etapas.
5. Medidas de controlo associadas aos perigos.
6. Parâmetros associados às medidas de controlo.

Todas as relações operacionais incluem organização e estabelecimento e usam FKs compostas para impedir cruzamento de âmbito. Os conteúdos ficam associados a uma versão concreta.

## Regras de autorização

- Leitura: gerente, responsável HACCP e colaborador com atribuição activa ao estabelecimento.
- Escrita: gerente e responsável HACCP.
- Utilizadores sem atribuição activa não lêem nem alteram o plano.
- Não há acesso `anon`, nem permissões DELETE para o cliente.
- O Core owner/admin apenas gere a atribuição do gerente; a pertença ao workspace, isoladamente, não concede acesso operacional.

## Ciclo de vida e limites

- Planos e versões começam em rascunho.
- O cliente não pode alterar directamente o estado da versão nem preencher campos de aprovação.
- A publicação ainda não está implementada: exige uma RPC transaccional, validação do conteúdo, registo de aprovação, hash reproduzível e substituição atómica da versão publicada.
- O conteúdo de versões não rascunho é protegido por trigger contra alteração/remoção.
- A migração não define perigos, limites, frequências, temperaturas ou prazos universais.
- Os parâmetros guardam unidade, operador, classe do limite e referência/fonte. Os valores concretos dependem do plano do estabelecimento e de validação competente.

## O que não estava na entrega original

**Nota histórica:** a lista seguinte descreve apenas o âmbito da fundação inicial de 29/11/2026. Não representa o estado actual do módulo; consultar a reconciliação de implementação, secção 11.

- Interface para criar/editar planos e versões.
- Publicação e aprovação formal.
- Tarefas de monitorização e registos diários.
- Higienização.
- Recepção, lotes, rastreabilidade e validades.
- Não conformidades e acções correctivas.
- Relatórios e evidências.

## Validação e estado após aplicação

- A migração foi integrada na `main` pela PR #199 e aplicada na Supabase de produção `gllrqrqonwuacjxbtgnp`, depois de autorização explícita.
- A migração prerequisite de estrutura de estabelecimentos foi aplicada primeiro; a fundação HACCP foi aplicada e confirmada em seguida.
- A suite local Supabase Database Tests executada antes da integração passou: 25 ficheiros e 214 asserções.
- A verificação remota confirmou as 10 tabelas desta fundação/estrutura com RLS activa, sem SELECT para `anon` e sem DELETE para `authenticated`.
- Foram confirmadas 34 FKs validadas, 10 PK e 13 restrições UNIQUE nas tabelas verificadas.
- Os advisors continuam a apresentar avisos preexistentes noutras áreas; a sua existência não prova uma falha desta migração.

Na data desta entrega inicial, a aplicação remota da estrutura de dados ainda não disponibilizava o fluxo HACCP na interface. Esta nota é histórica: a interface e o ciclo de revisão/publicação foram integrados posteriormente, e os fluxos operacionais evoluíram nas fases seguintes. Consultar `fkt-inspect-implementation-reconciliation.md` para o inventário actualizado. A validação por profissional HACCP e restaurante piloto continua obrigatória antes de apresentar parâmetros concretos como adequados ao estabelecimento.
