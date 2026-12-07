# FKT Inspect — desenho de permissões da carteira (Fase 3, histórico)

**Estado:** documento histórico de desenho preliminar. Foi superado pela matriz activa `fkt-inspect-rls-policy-matrix.md`, pela reconciliação `fkt-inspect-implementation-reconciliation.md` e pelas regras Core da #576. Não usar as referências antigas a Core `admin` como modelo actual.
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
  - Core actual: Owner, Editor e Viewer; membership `admin` é legado e não confere autorização.
  - `private.workspace_is_owner(_ws uuid)`: apenas `workspaces.user_id`.
  - `private.workspace_role_for_current_user(_ws uuid)`: owner ou papel da membership para aquele workspace.
  - `private.workspace_can_manage_members(_ws uuid)`: apenas owner.
- `workspace_members` permite memberships em vários workspaces por utilizador; a chave única é `(workspace_id,user_id)`. A autorização tem de ser resolvida por workspace da própria organização, nunca por uma consulta global `.maybeSingle()`.

## 2. Matriz de autorização da primeira entrega

| Tabela | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `inspect_organisations` | membro do workspace | owner do workspace Inspect | owner: `display_name` | negado |
| `inspect_parties` | membro do workspace | reservado | reservado | negado |
| `inspect_clients` | membro do workspace | owner/editor: `display_name, external_reference` | owner/editor: `display_name` | negado |
| `inspect_establishments` | membro do workspace | owner/editor: campos usados pela interface actual | owner/editor: `display_name` | negado |
| `inspect_client_establishments` | membro do workspace | owner/editor: FKs da relação | owner/editor: `valid_until` | negado |

A primeira implementação é deliberadamente mais restrita do que a matriz conceptual original:
- Não permite escrita em `inspect_parties`, pois a interface actual não tem fluxo de gestão de entidades fiscais.
- Não permite edição de notas, referências, estado, dados fiscais, dados do operador ou verificação ainda sem fluxo de produto.
- Não permite alterar organização, tenant, autoria, timestamps ou início da relação.
- Não concede DELETE.
- O Administrador Global não recebe gestão de `workspace_members`; essa capacidade continua exclusiva do Owner Core.
- Os papéis operacionais HACCP não são definidos nesta fase.

## 3. Desenho das policies

### Organização

- SELECT: `private.workspace_can_read(workspace_id)`.
- INSERT: `private.workspace_is_owner(workspace_id)` e confirmação de que o workspace existe com `modulo = 'inspect'`.
- UPDATE: apenas Owner Core; a referência antiga a `admin` foi retirada pela #576.
- O trigger da Fase 1 continua a impedir alteração de `workspace_id`.

### Restantes entidades

Cada policy resolve o workspace através da linha de `inspect_organisations` cujo id corresponde ao `inspect_organisation_id` da linha. A policy não aceita `workspace_id` fornecido pelo cliente e usa os helpers Core com esse workspace.

- SELECT: `workspace_can_read`.
- INSERT: `workspace_can_write` em `WITH CHECK`.
- UPDATE: `workspace_can_write` em `USING` e `WITH CHECK`.
- Sem policy DELETE.

A leitura da organização na subquery fica sujeita à policy própria da organização; não deve existir policy recursiva. Os testes devem confirmar esta composição com roles reais.

## 4. GRANT mínimos efectivamente implementados

A migração `20261128193443_fkt_inspect_portfolio_permissions.sql` revoga primeiro todos os privilégios de `PUBLIC`, `anon` e `authenticated` nas cinco tabelas. Depois concede:

- SELECT nas cinco tabelas a `authenticated`, sempre sujeito a RLS.
- `inspect_organisations`: INSERT em `workspace_id, organisation_type, display_name`; UPDATE apenas `display_name`.
- `inspect_parties`: sem INSERT ou UPDATE.
- `inspect_clients`: INSERT em `inspect_organisation_id, display_name, external_reference`; UPDATE apenas `display_name`.
- `inspect_establishments`: INSERT em `inspect_organisation_id, display_name, activity_description, address_line, locality`; UPDATE apenas `display_name`.
- `inspect_client_establishments`: INSERT em `inspect_organisation_id, client_id, establishment_id`; UPDATE apenas `valid_until`.
- Sem DELETE, TRUNCATE, REFERENCES ou TRIGGER para `authenticated`.
- Sem privilégios para `anon` ou `PUBLIC`.

Os IDs e os restantes campos não incluídos nestes GRANTs não podem ser escritos directamente pela API. A política RLS e os privilégios de coluna são controlos complementares: ambos têm de permitir a operação.

Esta matriz é intencionalmente mais restrita do que a proposta conceptual anterior. Não anunciar escrita em parties, notas, estado, dados fiscais, dados completos do operador ou verificação: não está concedida nesta fase.

## 5. Testes pgTAP obrigatórios

O teste `supabase/tests/fkt_inspect_portfolio_permissions.test.sql` cria fixtures para dois tenants e utilizadores Owner, Editor, Viewer, membership `admin` legada e utilizador com memberships em dois workspaces. A cobertura actual inclui:

1. RLS activa nas cinco tabelas e ausência de policy DELETE.
2. Ausência de privilégios de tabela para `anon`.
3. Ausência de DELETE para `authenticated`.
4. Protecção de colunas de tenant, verificação e início temporal.
5. Criação da organização pelo owner e isolamento de duas organizações.
6. Rejeição de membership `admin` legada e criação de cliente por utilizador autorizado.
7. Actualização pelo editor e negação de escrita pelo viewer.
8. Isolamento de leitura/escrita entre tenants.
9. Utilizador com memberships múltiplas, com papéis distintos em cada workspace.
10. Negação de gestão de `workspace_members` por Editor/Viewer e membership `admin` legada.
11. Criação de estabelecimento e relação cliente-estabelecimento.

A cobertura de edição de todas as colunas, alteração de `valid_until`, negação explícita de escrita em parties, tentativa de alterar todas as colunas protegidas e regressão funcional completa dos restantes módulos ainda não está demonstrada por este teste. Não confundir o desenho pretendido com cobertura executada.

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


## 5. Reconciliação do histórico — 29/11/2026

O histórico remoto de `supabase_migrations.schema_migrations` conserva o SQL completo da versão `20261128193443`. A comparação do statement remoto com o ficheiro versionado foi feita após normalização de comentários e espaços; o conteúdo SQL é integralmente equivalente. O ficheiro canónico no repositório é `20261128193443_fkt_inspect_portfolio_permissions.sql`, com o timestamp do histórico remoto. Não foi executada qualquer operação de repair nem alterada a BD remota.
