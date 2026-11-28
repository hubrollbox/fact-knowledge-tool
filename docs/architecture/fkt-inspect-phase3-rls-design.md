# FKT Inspect — desenho de permissões da carteira (Fase 3)

**Estado:** desenho revisto contra o Core remoto; migração SQL e testes pgTAP ainda não criados.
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

## 2. Matriz de autorização

| Tabela | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `inspect_organisations` | qualquer membro do workspace | owner do workspace Inspect | owner/admin, campos não estruturais | negado |
| `inspect_parties` | qualquer membro | owner/admin/editor | owner/admin/editor, campos de negócio | negado |
| `inspect_clients` | qualquer membro | owner/admin/editor | owner/admin/editor, campos de negócio | negado |
| `inspect_establishments` | qualquer membro | owner/admin/editor | owner/admin/editor, campos de negócio não verificados | negado |
| `inspect_client_establishments` | qualquer membro | owner/admin/editor | owner/admin/editor, apenas `valid_until` | negado |

O papel admin não passa a gerir `workspace_members`: a regra Core mantém-se exclusiva do owner. Viewer só consulta. Os papéis operacionais HACCP (gerente, responsável HACCP, colaborador) não são definidos nesta fase.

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
- INSERT apenas nas colunas de negócio e chaves de relação necessárias.
- UPDATE apenas nas colunas de negócio permitidas.
- Em `inspect_client_establishments`, UPDATE apenas de `valid_until`; o trigger define o instante e autoria.
- Em `inspect_organisations`, nunca conceder UPDATE de `id`, `workspace_id`, `created_at` ou campos de autoria.
- Em `inspect_establishments`, não conceder edição directa de `operator_verified_at` e `operator_verified_by`; não existe ainda fluxo de verificação.
- Sem DELETE, TRUNCATE, REFERENCES ou TRIGGER para o cliente.
- Sem GRANT para `anon` ou `PUBLIC`.

## 5. Testes pgTAP obrigatórios

Criar fixtures para duas organizações e utilizadores owner, admin, editor, viewer e utilizador sem membership. Testar:

1. Owner cria organização apenas no seu workspace com módulo Inspect.
2. Admin/editor criam e actualizam parties, clientes e estabelecimentos.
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
- Não aplicar esta Fase 3 até a migração ser criada pela Supabase CLI, validada em reset local e coberta pelos testes pgTAP.
- Nesta sessão não existe checkout local nem Supabase CLI disponível; não se deve inventar um timestamp nem simular a geração oficial da migração.
- Não aplicar GRANT ou policies remotamente antes de CI verde e revisão.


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
