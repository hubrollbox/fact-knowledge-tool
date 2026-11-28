# FKT Inspect — desenho de permissões da carteira (Fase 3)

**Estado:** primeira implementação SQL e teste pgTAP criados na branch `feat/inspect-phase3-rls-implementation`; aguardam CI, revisão e merge. Não aplicados remotamente.
**Projecto:** `gllrqrqonwuacjxbtgnp`.
**Dependência:** Fases 1 e 2 aplicadas e sincronizadas em 28/11/2026.

## 1. Factos confirmados no Supabase remoto

- As cinco tabelas Inspect existem e têm RLS activa.
- Não existem policies Inspect.
- `anon` e `authenticated` não têm privilégios de tabela nas cinco tabelas.
- `btree_gist` está instalada no schema `extensions`.
- `workspaces.modulo` aceita `inspect`.
- Os helpers Core são:
  - `private.workspace_can_read(_ws uuid)`: qualquer membro do workspace.
  - `private.workspace_can_write(_ws uuid)`: `owner`, `admin`, `editor`.
  - `private.workspace_is_owner(_ws uuid)`: apenas `workspaces.user_id`.
  - `private.workspace_role_for_current_user(_ws uuid)`: owner ou papel da membership para aquele workspace.
  - `private.workspace_can_manage_members(_ws uuid)`: apenas owner.
- `workspace_members` permite memberships em vários workspaces por utilizador; a chave única é `(workspace_id,user_id)`. A autorização tem de ser resolvida por workspace da própria organização, nunca por uma consulta global `.maybeSingle()`.

## 2. Matriz de autorização da primeira entrega

| Tabela | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `inspect_organisations` | membro do workspace | owner do workspace Inspect | owner/admin: `display_name` | negado |
| `inspect_parties` | membro do workspace | reservado | reservado | negado |
| `inspect_clients` | membro do workspace | owner/admin/editor: `display_name, external_reference` | owner/admin/editor: `display_name` | negado |
| `inspect_establishments` | membro do workspace | owner/admin/editor: campos usados pela interface actual | owner/admin/editor: `display_name` | negado |
| `inspect_client_establishments` | membro do workspace | owner/admin/editor: FKs da relação | owner/admin/editor: `valid_until` | negado |

A primeira implementação é deliberadamente mais restrita do que a matriz conceptual original:
- Não permite escrita em `inspect_parties`, pois a interface actual não tem fluxo de gestão de entidades fiscais.
- Não permite edição de notas, referências, estado, dados fiscais, dados do operador ou verificação ainda sem fluxo de produto.
- Não permite alterar organização, tenant, autoria, timestamps ou início da relação.
- Não concede DELETE.
- Admin não recebe gestão de `workspace_members`; essa capacidade continua exclusiva do owner Core.
- Os papéis operacionais HACCP não são definidos nesta fase.

## 3. Desenho das policies

### Organização

- SELECT: `private.workspace_can_read(workspace_id)`.
- INSERT: `private.workspace_is_owner(workspace_id)` e confirmação de que o workspace existe com `modulo = 'inspect'`.
- UPDATE: `private.workspace_role_for_current_user(workspace_id) IN ('owner','admin')`, em `USING` e `WITH CHECK`.
- O trigger da Fase 1 continua a impedir alteração de `workspace_id`.

### Restantes entidades

Cada policy resolve o workspace através da linha de `inspect_organisations` cujo id corresponde ao `inspect_organisation_id` da linha. A policy não aceita `workspace_id` fornecido pelo cliente e usa os helpers Core com esse workspace.

- SELECT: `workspace_can_read`.
- INSERT: `workspace_can_write` em `WITH CHECK`.
- UPDATE: `workspace_can_write` em `USING` e `WITH CHECK`.
- Sem policy DELETE.

A leitura da organização na subquery fica sujeita à policy própria da organização; não deve existir policy recursiva. Os testes devem confirmar esta composição com roles reais.

## 4. GRANT mínimos

Primeiro revogar privilégios existentes de `PUBLIC`, `anon` e `authenticated`. Depois:

- SELECT nas cinco tabelas para `authenticated`.
- Sem privilégios de escrita em colunas de identidade, workspace, autoria ou timestamps gerados pelo servidor.
- `inspect_organisations`: INSERT em `workspace_id, organisation_type, display_name, status`; UPDATE apenas `display_name, status`. A alteração de `organisation_type` fica reservada a uma operação de administração futura, não a um UPDATE de linha.
- `inspect_parties`: INSERT/UPDATE em `inspect_organisation_id, party_type, display_name, legal_name, tax_country_code, tax_identifier, status`.
- `inspect_clients`: INSERT/UPDATE em `inspect_organisation_id, display_name, external_reference, notes, status, party_id`.
- `inspect_establishments`: INSERT/UPDATE em `inspect_organisation_id, display_name, activity_description, address_line, postal_code, locality, country_code, status, operator_party_id, operator_identification_status`. Não conceder edição directa de `operator_verified_at` e `operator_verified_by`; não existe ainda fluxo de verificação.
- `inspect_client_establishments`: INSERT em `inspect_organisation_id, client_id, establishment_id`; UPDATE apenas de `valid_until`. O trigger define `valid_from`, instante de terminação e autoria.
- Em todas as tabelas, nunca conceder INSERT/UPDATE de `id, created_at, created_by, updated_at, updated_by`; nem UPDATE de `workspace_id`.
- Sem DELETE, TRUNCATE, REFERENCES ou TRIGGER para o cliente.
- Sem GRANT para `anon` ou `PUBLIC`.
 
As listas acima foram confrontadas com as colunas existentes no schema remoto em 28/11/2026. A implementação ainda deve confirmar defaults e triggers após reconstrução local.

## 5. Testes pgTAP obrigatórios

O teste `supabase/tests/fkt_inspect_portfolio_permissions.test.sql` cria fixtures para dois tenants e utilizadores owner, admin, editor, viewer e utilizador com memberships em dois workspaces. Testa:

1. Owner cria organização apenas no seu workspace com módulo Inspect.
2. Admin/editor criam e actualizam clientes e estabelecimentos; parties mantêm-se read-only.
3. Viewer lê mas não cria nem actualiza.
4. Admin não consegue gerir `workspace_members`.
5. Utilizador de workspace B não lê nem altera dados de A.
6. Utilizador com memberships em A e B acede apenas às linhas de cada workspace em que é membro; a resolução não depende de `.maybeSingle()`.
7. Payload com `inspect_organisation_id` de outro tenant é rejeitado.
8. UPDATE exige SELECT policy e `WITH CHECK`.
9. Não é possível alterar `workspace_id`, identidade ou autoria.
10. A relação temporal só pode ser terminada, não reaberta nem reescrita.
11. `anon` não tem privilégios nem acesso.
12. Nenhuma das cinco tabelas tem policy ou privilégio DELETE.
13. Regressão dos módulos Works, Lex, Vet e Dev.

## 6. Limites e estado

- As Fases 1 e 2 foram aplicadas no Supabase remoto através de migrações registadas com versões `20261128182654`, `20261128182700` e `20261128182705`.
- Os ficheiros em `supabase/migrations` foram alinhados com essas versões no repositório.
- A primeira implementação da Fase 3 existe na branch `feat/inspect-phase3-rls-implementation`; ainda não foi validada em CI nem aplicada remotamente.
- Não aplicar esta Fase 3 até a migração ser reconstruída localmente, os testes pgTAP passarem e a PR ser revista/mergeada.
- A migração foi versionada na branch com timestamp UTC obtido nesta sessão. O pipeline Supabase Database Tests deve confirmar a reconstrução local e os testes.
- Não aplicar GRANT ou policies remotamente antes de CI verde, revisão e autorização explícita.


## 7. FAQ pública e sincronização

A resposta pública à pergunta "O FKT Inspect já está disponível?" foi corrigida no Supabase remoto por migração versionada `20261128183315_fkt_inspect_faq_database_sync`.

A resposta agora distingue:
- fundação de dados e relações de carteira aplicadas e verificadas;
- módulo ainda não disponível aos utilizadores;
- GRANT/RLS da carteira, fluxos operacionais HACCP e activação ainda por concluir.

O ficheiro correspondente está em `supabase/migrations/20261128183315_fkt_inspect_faq_database_sync.sql`. A alteração foi verificada por consulta após aplicação.

## 8. Advisors Supabase

O advisor de segurança identifica cinco ocorrências `rls_enabled_no_policy` nas tabelas Inspect. É o estado deny-by-default esperado enquanto não existirem GRANT nem policies, mas deixa a carteira indisponível. Deve desaparecer quando a Fase 3 for aplicada.

Foram também reportados avisos preexistentes sobre funções SECURITY DEFINER públicas de outros módulos (Lex/Works) e proteção de palavras-passe comprometidas desactivada. Não foram alterados: estão fora do âmbito Inspect e exigem revisão própria.
