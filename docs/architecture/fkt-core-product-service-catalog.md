# FKT Core — Catálogo de produtos e serviços

**Estado:** implementação parcial em `main`; esquema aplicado na Supabase oficial; validação CI/pgTAP e integração Works pendentes; issue #1119.  
**Âmbito:** FKT Core, transversal ao workspace.  
**Fora do âmbito:** stock, armazéns, compras, encomendas a fornecedores, fabrico e faturação certificada.

## 1. Contexto confirmado

O repositório e a Supabase oficial já têm:

- `core_entities`, `core_projects` e restantes registos Core, com propriedade por workspace.
- Helpers de autorização `private.workspace_can_read(uuid)` e `private.workspace_can_write(uuid)`.
- Tesouraria Core em `finance_items` e `finance_transactions`. `finance_items.description` é texto livre e não é um catálogo.
- `finance_assets`, com códigos de moeda/activo, incluindo EUR.
- `obras_taxas_iva`, um registo fiscal específico do FKT Obras, administrado globalmente. Não é uma configuração fiscal universal do Core.
- Nas linhas de orçamento Works, a unidade é actualmente texto livre; não foi encontrado catálogo transversal de unidades.

As migrações do catálogo foram aplicadas na Supabase oficial em 28-12-2026 e versionadas em `supabase/migrations`: `20261228004609_create_core_product_service_catalog.sql`, `20261228004637_secure_core_product_service_catalog_gates.sql`, `20261228005215_fix_core_catalog_category_scope_to_both.sql` e `20261228005500_fix_core_catalog_relation_trigger_columns.sql`. A existência das quatro tabelas, RLS, gates, FKs, ausência de DELETE e triggers foi confirmada por consultas SQL directas. Os testes pgTAP ainda não foram executados.

## 2. Modelo relacional implementado

As quatro tabelas abaixo pertencem a `public`, incluem `workspace_id` e têm RLS activa. O isolamento usa políticas de workspace e gates restritivos de aprovação da conta + elegibilidade Core. As relações do artigo a categoria, unidade e perfil fiscal usam FKs compostas para impedir relações entre workspaces.

### 2.1 `core_catalog_categories`

- `id`, `workspace_id`
- `name` (obrigatório)
- `applies_to`: `product`, `service` ou `both`
- `is_active`, `created_by`, `created_at`, `updated_at`
- Unicidade do nome normalizado por workspace e âmbito.
- Categoria pode ser desactivada; não pode ser eliminada se tiver itens associados.

### 2.2 `core_units`

- `id`, `workspace_id`
- `code` (obrigatório, código curto definido pelo workspace)
- `name` (obrigatório)
- `dimension` opcional e descritiva, sem conversões automáticas na V1
- `is_active`, campos de auditoria
- Unicidade de código por workspace.
- Sem lista fiscal/legal universal pré-carregada. A organização cria e reutiliza unidades como unidade, hora, intervenção, avença, kg, m ou litro.
- Unidade usada por um item não pode ser eliminada; pode ser desactivada.

### 2.3 `core_tax_profiles`

- `id`, `workspace_id`
- `code`, `name`
- `country_code` (ISO 3166-1 alpha-2), `region` opcional
- `treatment`: `standard`, `reduced`, `zero`, `exempt`, `out_of_scope`, `reverse_charge` ou `custom`
- `rate` opcional (numeric 7,4; entre 0 e 100)
- `valid_from`, `valid_until`, `is_active`, campos de auditoria
- Unicidade de código por workspace e período de vigência.
- Não são inseridas taxas oficiais por defeito. O workspace configura os seus perfis e é responsável por os validar.
- O perfil no catálogo é apenas uma predefinição; não decide a taxa legal de uma operação nem substitui validação fiscal contextual.
- Não reutilizar `obras_taxas_iva` como se fosse uma tabela Core. A integração com Works exige adaptação explícita posterior.

### 2.4 `core_catalog_items`

- `id`, `workspace_id`
- `item_type`: `product` ou `service`
- `reference` opcional, única por workspace quando preenchida
- `name` obrigatório; `description` opcional
- `category_id` opcional, FK composta para a categoria do mesmo workspace e compatível com o tipo
- `unit_id` obrigatório, FK composta para unidade activa do mesmo workspace
- `barcode` opcional, único por workspace quando preenchido
- `base_price` opcional; se preenchido, maior ou igual a zero
- `currency_code` obrigatório quando `base_price` existe e FK para `finance_assets(code)`; nulo quando não existe preço
- `default_tax_profile_id` opcional, FK composta para perfil fiscal do mesmo workspace
- `is_active`, `created_by`, `created_at`, `updated_at`
- A alteração de preço, unidade, nome ou perfil não altera operações/documentos já registados.

## 3. Autorização e integridade

- SELECT: `private.workspace_can_read(workspace_id)`.
- INSERT/UPDATE: `private.workspace_can_write(workspace_id)`, com validação também em `WITH CHECK`.
- Não conceder DELETE directo nas tabelas do catálogo.
- O utilizador sem papel válido é recusado; Viewer consulta, Owner/Editor gerem, segundo os helpers Core existentes.
- FKs compostas em categorias, unidades e perfis fiscais garantem que um item não referencia dados de outro workspace.
- Constraints e índices parciais asseguram referências e códigos de barras únicos por workspace quando não nulos.
- Verificar compatibilidade de `workspace_can_read/write` com o comportamento de Administrador Global, sem criar bypass novo.
- O gate de actividade Core continua a aplicar-se através das policies restritivas já existentes.

## 4. Preços e fiscalidade

- O preço-base é opcional e informativo; não é preço obrigatório nem preço final de uma operação.
- Preço específico por cliente, contrato ou operação é resolvido no módulo/fluxo que cria a operação.
- A moeda é explícita sempre que existe preço-base. Não assumir EUR silenciosamente.
- Perfil fiscal é uma predefinição configurada pelo workspace. Não inserir taxas oficiais nem calcular impostos automaticamente no catálogo.
- O módulo que regista a operação valida a aplicabilidade fiscal e grava os dados efectivamente usados.

## 5. Histórico e snapshots

O catálogo não é a fonte de verdade de operações históricas. Quando um módulo passar a usar o catálogo, a respectiva linha de operação deve guardar:

- `catalog_item_id` opcional, apenas como referência de origem;
- tipo, referência e designação no momento da operação;
- unidade e quantidade;
- preço unitário e moeda;
- perfil fiscal/código, tratamento e taxa efectivamente aplicados;
- desconto e valores calculados, quando existam.

A FK para o item deve usar `ON DELETE RESTRICT` e os snapshots devem continuar legíveis mesmo que o item seja posteriormente desactivado. Não fazer backfill automático de linhas históricas existentes.

## 6. Interface e navegação

- Área Core «Dados de base», contendo Entidades e Produtos e Serviços.
- Página de listagem com pesquisa, filtros por tipo/categoria/estado e paginação.
- Formulário único com campos comuns e campos condicionais por tipo.
- Gestão simples de categorias, unidades e perfis fiscais, com criação inline quando fizer sentido.
- Estados vazios e erros de carregamento explícitos.
- Acções de criar/editar/desactivar apenas para utilizadores com escrita.
- Sem gestão de stock, compras ou movimentos contabilísticos nesta área.

## 7. Integrações faseadas

1. **API/hooks — implementação inicial em `main`.** `useCoreCatalog` consulta artigos, unidades, categorias e perfis fiscais do workspace activo, com cache React Query segregada por workspace e opção `activeOnly`. `createCoreCatalogItemSnapshot` cria um snapshot explícito de artigo + unidade. `CoreCatalogItemSelector` permite filtrar por tipo; uma associação histórica a artigo desactivado continua visível, mas esse artigo não pode ser escolhido para uma nova associação. A opção de remover a associação mantém-se disponível. Teste unitário `src/hooks/useCoreCatalog.test.ts` adicionado com 3 casos: snapshot completo, unidade em falta e campos opcionais nulos. Build/typecheck/lint e execução deste teste ainda sem resultado de CI, pelo que a fase não está validada.
2. **FKT Obras — integração inicial implementada em 28-12-2026.** A tabela `obras_orcamento_linhas` tem `catalog_item_id` opcional com FK composta por workspace e `ON DELETE RESTRICT`. As RPCs `works_create_budget` e `works_save_budget_version` validam o artigo activo para novas associações, preservam associações históricas desactivadas e gravam a referência. A função de materialidade ignora a mera alteração do identificador de catálogo. O selector foi integrado no formulário de linhas; designação, referência, unidade e preço em EUR são copiados para a linha, mas o IVA permanece escolhido no modelo Works. Os snapshots ficam nos campos da própria linha e não são recalculados a partir do catálogo.
3. **Tesouraria e FKT Frotas ficam para fase posterior.** Os registos actuais `finance_items` e `fleet_contract_revenue_commitments` são compromissos agregados com descrição e montante, não linhas comerciais com quantidade/unidade/preço unitário. Não os tratar como linhas de catálogo nem criar ligação artificial. Reavaliar quando existir um modelo de linhas financeiras/comerciais ou uma necessidade explícita de classificação de compromisso por um único item.
4. Outros módulos por issue própria e após validação do modelo de dados do respectivo domínio.

## 8. Testes mínimos de aceitação

- Criar e editar produto e serviço no workspace correcto.
- Referência, código de barras e preço opcionais; moeda obrigatória apenas com preço.
- Rejeitar referência/código de barras duplicados no mesmo workspace.
- Rejeitar categoria, unidade ou perfil fiscal de outro workspace.
- Viewer lê e não escreve; Editor/Owner escrevem; utilizador sem membership não lê nem escreve.
- Rejeitar UPDATE que transfira o registo para outro workspace.
- Não permitir DELETE directo; permitir desactivação.
- Item desactivado continua consultável em operações históricas.
- Alterar nome, unidade, preço ou perfil fiscal não altera snapshots.
- Verificar políticas com o gate Core de actividade activo.
- Teste estrutural pgTAP criado em `supabase/tests/core_product_service_catalog.test.sql` com 35 asserções, ainda não executado pelo runner pgTAP. Em 28-12-2026, as mesmas 35 condições estruturais foram verificadas por consulta SQL somente de leitura na base oficial: 35/35 passaram.
- Teste de integração Works criado em `supabase/tests/works_core_catalog_integration.test.sql` com 6 asserções, ainda não executado pelo runner pgTAP. Em 28-12-2026, as 6 condições estruturais equivalentes foram verificadas por consulta SQL somente de leitura na base oficial: 6/6 passaram.
- Consultas SQL directas após a migration Works confirmaram a coluna opcional, FK composta `RESTRICT`, índice e integração das duas RPCs e da função de materialidade; verificação estruturada repetida: 6/6 condições passaram.
- Testes comportamentais negativos de duplicados, cross-workspace, Viewer/Editor/Owner, transferência de workspace e snapshots continuam pendentes.
- Workflows CI/database-tests para os commits recentes estão em fila, sem resultado confirmado.
- Build, lint e testes focados ainda sem resultado: workflows CI/database-tests em fila; Vercel assinalou `build-rate-limit` e o deployment público não contém ainda a interface do catálogo.

## 9. Limites de execução

- Trabalhar em `main`; não criar branches.
- A aplicação das migrações iniciais do catálogo na Supabase oficial foi autorizada pelo utilizador em 28-12-2026. Qualquer migração ou deploy adicional continua sujeito a autorização específica.
- Não inventar taxas fiscais nem pré-carregar taxas oficiais.
- Não marcar checklists como concluídas sem evidência.
