# FKT Inspect — plano de migrações físicas por fases

**Estado histórico das fases:** este documento foi actualizado fase a fase e contém notas que ficaram ultrapassadas por integrações posteriores. **Estado actualizado (02/12/2026):** prevalece o inventário [`fkt-inspect-implementation-reconciliation.md`](fkt-inspect-implementation-reconciliation.md), em especial a secção 11. A monitorização, higienização, recepção, lotes, rastreabilidade e a fundação de auditorias/resultados/evidências têm implementação confirmada; a reconciliação distingue o que está integrado no repositório, o que foi aplicado na Supabase remota e as lacunas funcionais ainda existentes. Não usar os estados antigos das secções seguintes como estado actual.
**Data:** 28/11/2026  
**Projecto Supabase:** `gllrqrqonwuacjxbtgnp` (único projecto FKT).

## 1. Estado real confirmado

A consulta ao projecto remoto confirmou:

- O Core já tem `public.workspaces` e `public.workspace_members`.
- `workspaces.modulo` aceita `juridico`, `canil`, `dev`, `obras` e `inspect`.
- `workspace_members` tem `UNIQUE(workspace_id,user_id)`, não unicidade global de `user_id`.
- As funções `private.workspace_can_read(uuid)`, `private.workspace_can_write(uuid)`, `private.workspace_is_owner(uuid)` e `private.workspace_role_for_current_user(uuid)` existem e são executáveis por `authenticated`.
- `workspace_can_write` aceita os papéis Core `owner`, `admin` e `editor`; `workspace_can_read` aceita qualquer membro autorizado.
- Existem cinco tabelas da carteira Inspect, todas com RLS activa. A Fase 3 concede SELECT/INSERT/UPDATE mínimos a `authenticated`, sujeitos a RLS; `anon` e `PUBLIC` não têm acesso.
- `btree_gist` está instalada no schema `extensions`.
- As três migrações Inspect constam do histórico remoto nas versões `20261128182654`, `20261128182700` e `20261128182705`.

A verificação inicial foi read-only; posteriormente, as três migrações das Fases 1 e 2 foram aplicadas e verificadas no projecto remoto.

## 2. Sequência de migrações

### Fase 1 — entidades-base e isolamento por defeito

Objectivo: criar organização Inspect, clientes e estabelecimentos, sem permitir acesso durante a fase intermédia.

Inclui:
1. Criar/assegurar o schema `private` e revogar acesso público.
2. Alterar `workspaces_modulo_check` para acrescentar `inspect`, preservando os quatro valores existentes.
3. Criar `inspect_organisations` com relação 1:1 ao workspace.
4. Criar `inspect_parties`, com identidade legal/comercial limitada à organização Inspect.
5. Criar `inspect_clients` e `inspect_establishments`, ambos scoped pela organização.
6. Ligar opcionalmente clientes a parties e identificar separadamente o operador de cada estabelecimento, sempre com FK composta à mesma organização.
7. Adicionar constraints, índices, autoria e timestamps.
8. Criar trigger de autoria server-side nas quatro entidades.
9. Aplicar imediatamente `REVOKE` de `PUBLIC`, `anon` e `authenticated` nas novas tabelas e activar RLS sem policies. Assim, nenhuma janela entre migrações expõe dados.

Critérios:
- Uma organização por workspace.
- Organização com `organisation_type IN ('consultant','operator','hybrid')`.
- Parties classificadas como pessoa, entidade legal, entidade pública ou outra; identificador fiscal único por organização quando preenchido.
- Cliente pode ligar-se a uma party da mesma organização; estabelecimento pode identificar um operador da mesma organização.
- Estado `identified` exige `operator_party_id`.
- Nomes não vazios e estados validados por CHECK.
- FKs com `ON DELETE RESTRICT` para preservar histórico.
- Não permitir alterar `workspace_id` de uma organização após criação.
- Nenhum acesso `anon` ou `authenticated` até à fase de permissões.

### Fase 2 — relações temporais cliente/estabelecimento

Objectivo: registar a carteira sem misturar tenants nem reescrever histórico.

Inclui:
1. Criar `inspect_client_establishments`.
2. FKs compostas para garantir que cliente e estabelecimento pertencem à mesma organização.
3. CHECK de período `valid_until IS NULL OR valid_until > valid_from`.
4. Índices para pesquisa por cliente e estabelecimento/período.
5. Instalar `btree_gist` no schema `extensions` e criar exclusion constraint GiST para impedir sobreposição de intervalos na mesma organização/cliente/estabelecimento, usando intervalos `tstzrange(valid_from, valid_until, '[)')`. A constraint deve garantir a exclusão também sob concorrência. Confirmar no PostgreSQL local a resolução dos operator classes UUID instalados em `extensions`.
6. Impedir reescrita dos campos históricos; terminar relação apenas preenchendo `valid_until`.
7. RLS activa e privilégios revogados até à fase 3.

Critérios:
- Nenhuma relação cruza organizações.
- Intervalos são semiabertos `[valid_from, valid_until)`.
- Não há sobreposição, incluindo em inserções concorrentes, garantido pela exclusion constraint GiST.
- Uma relação terminada não pode ser reaberta nem alterada.

### Fase 3 — permissões, RLS e GRANT explícitos

Objectivo: abrir apenas o acesso necessário ao fluxo de carteira.

Helpers Core confirmados no remoto:
- `private.workspace_can_read(workspace_id)`
- `private.workspace_can_write(workspace_id)`
- `private.workspace_is_owner(workspace_id)`

Políticas previstas:
- `inspect_organisations SELECT`: `workspace_can_read`.
- `inspect_organisations INSERT`: `workspace_is_owner` e workspace com `modulo='inspect'`.
- `inspect_organisations UPDATE`: owner do workspace, sem permitir alterar `workspace_id`.
- `inspect_clients`, `inspect_establishments` e relações: leitura com `workspace_can_read`; criação/actualização com `workspace_can_write`.
- Sem política DELETE e sem GRANT DELETE.
- `REVOKE ALL` de `PUBLIC` e `anon`; GRANT apenas SELECT/INSERT/UPDATE a `authenticated`.
- RLS activada em todas as tabelas.

Nota de autorização: nesta fase de carteira, o Core owner/admin/editor é a fronteira de gestão do workspace. Os papéis operacionais Inspect do restaurante (gerente, responsável HACCP, colaborador) pertencem a uma fase posterior e não são substituídos por `workspace_members`.

## 3. Estado da implementação por fases

A migração `20261128182654_fkt_inspect_foundation.sql` implementa a Fase 1. A migração `20261128182705_fkt_inspect_client_establishments.sql` implementa a Fase 2. Ambas foram integradas em `main` pela PR #185.

A Fase 2 acrescenta `inspect_client_establishments`, FKs compostas, exclusão GiST de sobreposições, imutabilidade do histórico, autoria server-side e RLS deny-by-default. Os 18 testes pgTAP da Fase 2, o teste de integração com duas sessões PostgreSQL concorrentes, a suite completa de testes de base de dados e o CI da aplicação passaram. A PR #185 foi integrada. As três migrações foram aplicadas ao Supabase remoto e verificadas; a carteira permanece inacessível a clientes até à Fase 3.

A Fase 3 — GRANT explícitos e policies RLS — foi integrada pela PR #189 (merge `b8b04294f437fe9d9f48d81eb5be5975ee02ff1c`) e a issue #182 foi fechada. A migração remota `20261128193443_fkt_inspect_portfolio_permissions` foi aplicada ao projecto `gllrqrqonwuacjxbtgnp`. CI da aplicação e Supabase Database Tests passaram no commit `05ff3de75ed652d5a455f793279ce1f6e84134cb`. Verificação remota confirmou RLS nas cinco tabelas, anon sem privilégios, zero DELETE directo e 13 policies. A escrita fica limitada aos campos actualmente usados pela carteira; `inspect_parties` permanece read-only.

## 4. Testes obrigatórios por fase

### Fase 1
- Quatro tabelas e constraints criadas: organização, parties, clientes e estabelecimentos.
- Workspace aceita `inspect` e mantém os módulos anteriores.
- Organização 1:1.
- FKs compostas impedem associar cliente ou operador a party de outra organização.
- Estado `identified` exige operador.
- Triggers derivam autoria do actor autenticado e impedem mudar a organização/workspace de um registo.
- `anon` e `authenticated` sem privilégios; RLS activa e sem policies permissivas.
- pgTAP confirma as 42 asserções da fundação e a suite RLS separada.

### Fase 2
- Reutilizar `private.inspect_set_actor_fields()` para autoria server-side na tabela de relações.
- Trigger de imutabilidade: identidade da relação e `valid_from` não mudam; uma relação activa só transita uma vez para terminada; uma relação terminada é imutável.
- O instante de terminação é gerado pelo servidor com `clock_timestamp()`, nunca pelo browser.
- A query da interface deve distinguir erro de carregamento de lista vazia; tipos devem ser gerados/alinhados com `updated_at` e `updated_by`.
- FKs compostas rejeitam mistura de tenants.
- Períodos inválidos rejeitados.
- Sobreposição rejeitada.
- Vigência adjacente aceite.
- Reescrita de histórico rejeitada.
- Teste de exclusão com intervalos adjacentes e sobrepostos; incluir teste com duas transacções concorrentes para confirmar o comportamento da constraint.

### Fase 3 — resultados executados
- Owner cria organização apenas em workspace Inspect próprio; admin/editor/viewer testados segundo a matriz implementada.
- Viewer lê mas não escreve; controlos de escrita também ocultos na UI.
- Utilizador de outro workspace não lê nem escreve; memberships múltiplas testadas por workspace.
- `anon` sem SELECT/INSERT/UPDATE/DELETE.
- Nenhuma tabela concede DELETE directo nem tem policy DELETE.
- pgTAP e CI da aplicação aprovados; ver `supabase/tests/fkt_inspect_portfolio_permissions.test.sql`.
- Advisors revistos; os avisos existentes referem funções SECURITY DEFINER de outros módulos/Core e protecção de palavras-passe, não novas policies Inspect.

## 5. Dependências e bloqueios

- A implementação deve ser criada com Supabase CLI através de `supabase migration new <nome>`, na cópia local do repositório, e depois commitada. O ambiente desta sessão não tem Supabase CLI nem checkout local do repositório; por isso não foram inventados ficheiros de migração nem timestamps.
- Antes de executar, validar a sequência local com `supabase db reset` e `supabase test db`.
- Executar `supabase db advisors` / advisors de segurança depois das alterações.
- Não aplicar ao projecto remoto sem autorização explícita.
- A migração de FAQ Inspect é independente da fundação de dados e não deve ser confundida com a disponibilidade do módulo.

## 6. Próximo passo

A prioridade após a Fase 4 é implementar e testar a interface HACCP sobre o modelo já aplicado: criação de plano e rascunho de versão, edição de processos/etapas/perigos/medidas/parâmetros, histórico de versões e validações por papel/estabelecimento. A publicação deve permanecer bloqueada até existir uma RPC transaccional com validação completa, aprovação rastreável e publicação atómica. Depois, avançar para os registos operacionais (monitorização, higienização, recepção, lotes, desvios e acções correctivas), sem introduzir limites ou frequências universais.


## 7. Actualização de estado — Fase 3 concluída (28/11/2026)

- Migração remota: `20261128193443_fkt_inspect_portfolio_permissions`.
- PR: #189, integrada em `main`.
- Issue de execução: #182, fechada.
- `inspect_organisations`: SELECT para membros; INSERT apenas owner; UPDATE owner/admin apenas `display_name`.
- `inspect_clients`, `inspect_establishments` e `inspect_client_establishments`: SELECT para membros; INSERT/UPDATE conforme `workspace_can_write`, limitado por GRANT de coluna.
- `inspect_parties`: SELECT apenas nesta primeira entrega.
- Sem DELETE, sem acesso `anon`/`PUBLIC`.
- A UI da carteira oculta operações de escrita para viewers; owner é o único que pode criar a organização.
- Esta fase não concede acesso a planos, controlos, medições, higienização, recepções, lotes, NC, auditorias ou Storage operacional.


## 8. Fase 4 — fundação do plano HACCP versionado (29/11/2026)

A migração `20261129010000_fkt_inspect_haccp_plan_foundation.sql`, acompanhada de `supabase/tests/fkt_inspect_haccp_plan_foundation.test.sql` e da especificação `fkt-inspect-haccp-plan-foundation.md`, foi integrada na `main` pela PR #199 (merge `68878d6e779332b74f97907a1b03a8a907a0ed99`).

A migração cria planos, versões, processos, etapas, perigos, medidas de controlo e parâmetros. Aplica RLS e GRANT mínimos, leitura para gerente/responsável HACCP/colaborador, escrita para gerente/responsável, sem DELETE, e protege a edição do conteúdo fora de rascunhos. O cliente não pode aprovar/publicar directamente: esse fluxo exige RPC transaccional posterior.

**Estado confirmado em 29/11/2026:** aplicada à Supabase de produção `gllrqrqonwuacjxbtgnp`, depois da migração prerequisite `20261128220000_fkt_inspect_establishment_structure.sql`. O histórico remoto regista as duas migrações. As verificações remotas confirmaram RLS nas 10 tabelas verificadas, sem SELECT para `anon`, sem DELETE para `authenticated` e 34 FKs validadas. A suite local anterior à integração passou com 25 ficheiros e 214 asserções. A Fase 4 não inclui interface HACCP, publicação/aprovação, monitorização diária, higienização, recepção, lotes, rastreabilidade ou não conformidades. Não define limites/frequências universais. A validação profissional/piloto continua obrigatória para parâmetros concretos.

### Nota sobre instruções históricas
As instruções das secções 5 e 6 foram escritas antes da existência de ferramentas de execução remota/local no fluxo de desenvolvimento. A regra permanente é: usar migrações versionadas e testar reconstrução local/CI; nunca aplicar ao Supabase remoto sem revisão e autorização explícita. A Fase 3 foi entretanto reconciliada e a issue #192 fechada.


## 9. Fase 5 — interface e ciclo de revisão/publicação HACCP (29/11/2026)

A interface do plano HACCP foi integrada na `main` pela PR #206. A correcção do teste pgTAP foi integrada pela PR #207. O fluxo técnico inclui:
- criação atómica de plano e primeira versão em rascunho;
- edição do plano e do conteúdo enquanto rascunho;
- processos, etapas, perigos, avaliação, medidas e parâmetros com unidades/fontes;
- consulta do histórico de versões e eventos;
- submissão para revisão com validação no servidor;
- aprovação/publicação transaccional por actor diferente do preparador e do submitter;
- snapshot e hash SHA-256 gerados no servidor;
- substituição da versão anterior na mesma transacção;
- criação de nova versão a partir da versão publicada, copiando o conteúdo para rascunho.

A migração `20261129113609_fkt_inspect_haccp_review_publication.sql` foi aplicada à única BD de produção `gllrqrqonwuacjxbtgnp`. A verificação remota confirmou a tabela de eventos, RPCs, RLS e privilégios mínimos. Os tipos TypeScript foram regenerados a partir da BD e sincronizados no repositório.

Os testes do PR #207 passaram. Após a sincronização final do nome da migração, CI e Database Tests da `main` foram novamente iniciados; consultar o estado dos workflows antes de considerar a reconstrução integral concluída.

**Limite:** esta fase não implementa monitorização diária, higienização, recepção/lotes/rastreabilidade, desvios/NC ou relatórios operacionais. A validação profissional dos parâmetros e o piloto continuam obrigatórios. O Inspect não deve ser apresentado como disponível comercialmente.


## 10. Fase 6 — primeira fatia de monitorização diária (PR #208)

A PR #208 acrescenta a primeira fatia operacional de controlos recorrentes por estabelecimento. O código e a migração estão em revisão; **não aplicar à BD remota antes da integração e autorização explícita**.

### Incluído
- Controlos ligados a uma medida e a um parâmetro da mesma versão HACCP publicada, com FKs compostas para organização, estabelecimento, plano, versão e medida.
- Um alvo por controlo: área ou equipamento. A frequência é configurada pelo estabelecimento; a primeira versão suporta minutos, horas, dias e semanas.
- Atribuições temporais a membros activos do estabelecimento.
- Geração idempotente por janela limitada, com cursor por controlo, unicidade de tarefa e snapshot da instrução/regra apresentada.
- Submissão por RPC, com validação e avaliação do parâmetro no servidor.
- Registos submetidos imutáveis; correcções por evento append-only com motivo, sem reescrever o original.
- RLS e GRANT mínimos; sem escrita directa de tarefas, registos ou eventos.
- Interface para configurar controlos, atribuir execução, registar leituras e consultar correcções.

### Limites desta fatia
- Apenas controlos recorrentes; controlos por evento ficam para fase posterior.
- Não inclui higienização, alertas/notificações, desvios/NC ou relatórios.
- Não define temperaturas, limites ou frequências universais. Os parâmetros provêm da versão publicada do estabelecimento.
- A PR deve passar CI da aplicação e Database Tests. A migração remota exige revisão SQL/RLS e autorização separada.
