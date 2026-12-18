# FKT Works — Modelo de dados da orçamentação

## Decisão funcional vigente — identidade, plano e acesso (06-12-2026)

Esta decisão prevalece sobre referências históricas a perfis profissionais por obra neste documento.

- Fiscal e Empreiteiro são modalidades comerciais de utilização do Works, não papéis de segurança nem identidades de autorização.
- **Solo** destina-se ao percurso Fiscal; **Pro** destina-se ao percurso Empreiteiro.
- Em ambos os casos, o subscritor é o **Owner/Proprietário do workspace** e mantém os mesmos poderes Core de Owner.
- O plano é escolhido no onboarding e associado à subscrição do workspace. O modelo-alvo não atribui um perfil Empreiteiro/Fiscal por obra ou por membro.
- As capacidades diferenciadas entre Solo e Pro devem ser verificadas por entitlement de subscrição no servidor/RLS/RPC; nunca por `workspace_members.role` nem por uma etiqueta apresentada no frontend.
- **Excepção técnica legada actualmente presente no código:** os custos internos ainda usam `obras_perfis_profissionais` como gate adicional: exigem permissão de escrita no workspace e perfil `empreiteiro` na obra. A gestão desses perfis está limitada ao Owner/Administrador Global. Isto descreve a implementação existente e não valida o perfil profissional como papel Core ou modelo-alvo.
- Não está definida uma diferença funcional entre Solo e Pro relativa à decomposição de custos internos, nem está decidida a autorização futura Owner-only vs Owner+Editors. Não associar custos a um plano nem alterar as RPCs/RLS actuais antes de decisão funcional explícita. A migração técnica deve preservar a confidencialidade dos dados e incluir testes RLS/RPC.
- Editor e Viewer continuam a ser membros convidados pelo Owner; não se tornam Owner por escolherem um plano ou uma modalidade profissional.
- A aprovação de orçamentos continua a ser uma atribuição funcional explícita por obra, sem transformar Fiscal/Empreiteiro em papéis Core.

**Estado:** decisão de produto registada; a migração do modelo técnico legado para entitlements de subscrição ainda não está concluída. Não declarar a separação comercial operacional até existir fonte de verdade de subscrição e validação server-side.

**Estado:** criação, submissão/aprovação e edição/versionamento integrados na `main`; migrações ainda não aplicadas à BD remota.
**Data:** 30-11-2026
**Base de referência:** esquema real da única BD `gllrqrqonwuacjxbtgnp`, migrações da `main` e auditoria em `fkt-works-budgeting-schema-audit.md`.
**Importante:** este documento não é uma migração SQL e não autoriza alterações à BD.

## 1. Princípios

- Uma obra pode ter vários orçamentos e cada orçamento pode ter várias versões.
- O modelo-alvo Core usa Owner, Editor e Viewer; Fiscal/Empreiteiro não são papéis Core. O código actual ainda usa `obras_perfis_profissionais` como gate nos custos internos/orçamentos. As dependências de medições/execução/reconciliação presentes em migrações históricas foram substituídas por migrações posteriores que usam as permissões Core e não consultam esta tabela.
- O orçamento simples não exige decomposição de custos.
- A versão aprovada é preservada. Uma alteração material cria nova versão e exige nova aprovação; o fluxo tem de ser curto.
- Os custos internos são informação separada. A regra funcional de quem pode consultar e gerir esta informação ainda tem de ser definida; não inferir essa autorização a partir de Fiscal/Empreiteiro ou de Solo/Pro.
- Ficheiros originais e comprovativos usam o arquivo documental existente.
- Todas as entidades operacionais ficam ligadas a `workspace_id` e `obra_id`, com integridade composta e RLS.
- Os cálculos são feitos no servidor com decimal exacto; o cliente não é fonte de verdade para totais, autoria, estado ou permissões.

## 2. Relações

```mermaid
erDiagram
  OBRAS ||--o{ OBRAS_ORCAMENTOS : tem
  OBRAS_ORCAMENTOS ||--o{ OBRAS_ORCAMENTO_VERSOES : possui
  OBRAS_ORCAMENTO_VERSOES ||--o{ OBRAS_ORCAMENTO_LINHAS : contem
  OBRAS_ORCAMENTO_LINHAS ||--o{ OBRAS_ORCAMENTO_CUSTOS : decompoe
  OBRAS_ORCAMENTO_VERSOES ||--o{ OBRAS_ORCAMENTO_APROVACOES : recebe
  OBRAS_ORCAMENTOS ||--o{ OBRAS_ORCAMENTO_EVENTOS : audita
  OBRAS ||--o{ OBRAS_PERFIS_PROFISSIONAIS : atribui
  OBRAS_DOCUMENTOS ||--o{ OBRAS_ORCAMENTOS : documento_origem
```

As relações são lógicas. Os nomes finais e as chaves concretas serão validados no desenho SQL.

## 3. Entidades propostas

### 3.1 `obras_orcamentos` — identidade estável do orçamento

Um registo por orçamento, independentemente das versões.

Campos principais:
- `id`, `workspace_id`, `obra_id`;
- `codigo`, `titulo`, `tipo`: inicial, revisão, alternativo, trabalhos adicionais, trabalhos a menos;
- `origem`: manual ou importação;
- `documento_origem_id` opcional, ligado a `obras_documentos`;
- `entidade_proponente` e identificação descritiva da contraparte, quando aplicável;
- `current_version_id` e `approved_version_id`;
- `created_by`, `created_at`, `updated_at`.

Restrições:
- FK composta para `obras(id, workspace_id)`.
- Unicidade de `(id, workspace_id, obra_id)` para permitir FKs compostas das tabelas filhas.
- Não guardar aqui valores que pertencem a uma versão.

### 3.2 `obras_orcamento_versoes` — fotografia imutável do conteúdo

Cada versão contém o cabeçalho comercial e os totais daquela revisão.

Campos principais:
- `id`, `orcamento_id`, `workspace_id`, `obra_id`, `numero_versao`;
- `versao_anterior_id` opcional;
- `estado`: rascunho, submetido, pendente_aprovacao, aprovado, rejeitado, substituido;
- `modo_preco`: com_iva ou sem_iva;
- `taxa_iva_predefinida` e referência opcional à configuração de taxas;
- `validade`, `prazo` e condições comerciais, se aplicáveis;
- `moeda` (código ISO 4217; exclusivamente `EUR` no MVP);
- totais calculados: base tributável, IVA e total;
- `created_by`, `created_at`, `submitted_at`.

Regras:
- Depois de submetida, a versão não é editada directamente.
- Alteração material gera nova versão derivada da anterior.
- `approved_version_id` no orçamento continua a apontar para a última versão aprovada enquanto a versão seguinte aguarda decisão.
- A versão anterior aprovada mantém-se consultável e comparável.
- Alterações não materiais são registadas e não devem criar um pedido de aprovação desnecessário. A representação é feita por evento de auditoria append-only, sem criar uma nova versão nem exigir aprovação.

### 3.3 `obras_orcamento_linhas` — artigos/itens comerciais

Uma linha pertence sempre a uma versão, nunca directamente ao orçamento.

Campos principais:
- `id`, `orcamento_versao_id`, `workspace_id`, `obra_id`;
- `ordem`, `referencia` opcional, `descricao`, `rubrica` opcional;
- `tipo_linha`: quantidade ou verba_global;
- `quantidade` e `unidade` (obrigatórios para quantidade);
- `preco_unitario` (obrigatório para quantidade);
- `valor_global` (obrigatório para verba_global);
- desconto opcional: `desconto_tipo` percentual ou valor; `desconto_valor`;
- modo de preço e taxa de IVA opcionais para substituir as predefinições da versão;
- snapshots calculados: valor antes do desconto, desconto, base tributável, taxa, IVA e total.

Checks de integridade:
- Linha quantidade: quantidade positiva, unidade e preço unitário presentes; `valor_global` nulo.
- Linha verba global: `valor_global` presente; quantidade, unidade e preço unitário nulos.
- Não permitir descontos superiores ao valor da linha.
- O servidor recalcula os valores e rejeita totais enviados pelo cliente que não correspondam às regras.

### 3.4 `obras_orcamento_custos` — decomposição interna opcional

Uma ou mais componentes ligadas a uma linha:
- `id`, `linha_id`, `workspace_id`, `obra_id`;
- `categoria`: materiais, mão_de_obra, equipamentos, outros;
- `descricao`, quantidade/unidade opcionais, custo unitário e custo total;
- ordem e autoria.

Não é necessária para criar uma linha simples. A soma dos componentes permite calcular custo interno estimado e margem, mas não altera automaticamente o preço proposto ao cliente.

**Implementação técnica actual (legada, não decisão final):** RLS/RPC exige permissão de escrita no workspace e perfil profissional Empreiteiro na obra para consultar/alterar custos internos; o perfil Fiscal não recebe acesso por defeito. A regra futura de autorização (Owner-only ou Owner+Editors) permanece por decidir. A interface nunca deve incluir custos internos em PDFs ou exportações destinadas ao cliente/fiscal sem uma acção explícita e autorizada.

### 3.5 `obras_orcamento_aprovacoes` — decisões sobre versões

Regista pedidos e decisões sem reescrever aprovações anteriores.

Campos principais:
- `id`, `orcamento_id`, `versao_id`, `workspace_id`, `obra_id`;
- `estado`: pendente, aprovado, rejeitado, cancelado;
- `decidido_por`, nome/entidade declarada, `decidido_em`, observação;
- `documento_comprovativo_id` opcional, FK para `obras_documentos`;
- timestamps de criação/decisão.

Uma decisão é append-only: nova decisão não apaga uma decisão anterior. A aprovação registada no FKT é uma declaração do utilizador, não assinatura electrónica nem certificação jurídica.

### 3.6 `obras_orcamento_eventos` — auditoria detalhada append-only

Eventos tipados para o domínio orçamental:
- `id`, `orcamento_id`, `versao_id` opcional, `workspace_id`, `obra_id`;
- `tipo_evento`: criado, linha_adicionada, linha_alterada, linha_removida, submetido, aprovado, rejeitado, alteracao_material, alteracao_nao_material, importado, etc.;
- `actor_id`, `ocorrido_em`;
- `dados_anteriores` e `dados_novos` JSONB;
- resumo legível e identificadores das entidades afectadas.

Sem UPDATE/DELETE para utilizadores normais. Os eventos complementam `obras_historico_eventos`, não substituem o histórico transversal existente. O conteúdo deve excluir segredos, tokens e caminhos internos de Storage que não sejam necessários à auditoria.

### 3.7 `obras_perfis_profissionais` — perfil por obra

- `id`, `workspace_id`, `obra_id`, `user_id`;
- `perfil`: empreiteiro ou fiscal;
- actor e data de atribuição.

Unicidade proposta de `(obra_id, user_id)`, com alteração de perfil auditada. A mesma pessoa pode ter perfis diferentes em obras diferentes.

Este é o modelo legado ainda presente no esquema e ainda usado no gate dos custos internos/orçamentos. Migrações históricas de medições/execução e reconciliação consultavam a tabela, mas as migrações posteriores `20261206230000_works_measurement_execution_core_roles.sql` e `20261213170000_align_reconciliation_decision_with_core_approver.sql` redefinem as RPCs finais sem essa dependência. Os testes de migração verificam que as definições finais dessas RPCs não contêm `obras_perfis_profissionais`. Não constitui o modelo-alvo de autorização Core. A migração do gate que permanece nos custos internos só deve ocorrer depois de decisão funcional e testes RLS/RPC.

## 4. Taxas de IVA e valores

- A versão guarda modo de preço e taxa predefinida.
- A linha pode herdar esses valores ou substituí-los.
- Guardar snapshot numérico da taxa usada em cada linha e referência à configuração de taxa, quando existir.
- A tabela/configuração de taxas deve ser administrada centralmente, com país/região, código, taxa, vigência e estado. Não codificar taxas no frontend nem inferir taxas ausentes durante importação.
- Guardar base tributável, IVA e total com IVA em cada linha e totais por versão.
- Precisão decimal e arredondamento seguem a secção 7 de `fkt-works-budgeting-schema-audit.md`.
- O MVP suporta exclusivamente `EUR`; não existe conversão cambial.

## 5. Integridade, RLS e operações

- Todas as tabelas operacionais incluem `workspace_id` e `obra_id`.
- FKs compostas asseguram que orçamento, versão, linha, custo, aprovação e evento pertencem à mesma obra/workspace.
- Índices nas FKs e nas pesquisas usuais por obra, estado, número de versão e data.
- RLS em todas as tabelas públicas, alinhada com `private.obras_can_read(workspace_id)` e `private.obras_can_write(workspace_id)`.
- **Implementação actual legada:** a tabela de custos internos tem política adicional pelo perfil profissional Empreiteiro, além da permissão de escrita no workspace.
- O perfil profissional não substitui `owner/editor/viewer` nem deve ser interpretado como papel Core. A sua utilização como gate técnico está pendente de substituição após decisão funcional sobre quem pode aceder aos custos internos.
- RPCs transaccionais para criar orçamento+primeira versão+linhas, submeter, aprovar/rejeitar e criar nova versão. Preferir SECURITY INVOKER; qualquer excepção exige justificação e revisão de segurança.
- Validar actor com `auth.uid()`; nunca aceitar actor, workspace, estado ou totais como verdade vindos do cliente.
- Triggers/RPCs impedem alteração ou eliminação de versões submetidas/aprovadas, linhas associadas, aprovações e eventos.
- O arquivo existente `obras_documentos` / `obras_documento_versoes` é reutilizado para ficheiros originais e comprovativos; não criar novo bucket nesta fase.

## 6. Fluxo de alteração e aprovação rápida

1. Abrir o orçamento e editar normalmente.
2. Guardar cria uma nova versão, preservando a aprovada.
3. O sistema compara automaticamente a versão anterior e a nova.
4. Se a alteração for não material, regista evento e não exige decisão da contraparte.
5. Se for material, a nova versão fica `pendente_aprovacao`; o orçamento continua a apontar para a última versão aprovada como referência.
6. O responsável abre uma ligação directa, vê um resumo curto (campos alterados, valores anterior/novo, diferença no total) e escolhe **Aprovar alterações** ou **Rejeitar alterações**.
7. A decisão fica registada sem apagar versões ou decisões anteriores.

O fluxo não deve exigir formulário longo nem navegação por várias páginas. O aprovador é designado por obra e tem de pertencer ao mesmo workspace. A RPC valida a permissão de escrita no momento da decisão.

## 7. Decisões de produto confirmadas

As decisões seguintes estão fechadas para o MVP e não devem voltar a ser tratadas como questões em aberto:

1. **Colaboração externa:** fora do MVP. Todos os intervenientes pertencem ao workspace da obra; não existe partilha entre workspaces nesta fase.
2. **Moeda:** exclusivamente `EUR`; não há conversão cambial.
3. **Aprovador:** um utilizador designado por obra, membro do mesmo workspace. A RPC valida novamente a permissão de escrita no momento da decisão.
4. **Taxas de IVA:** mantidas pelo Administrador Global, com jurisdição e período de vigência.

A fundação SQL e a primeira RPC transaccional de criação estão integradas na `main`. A RPC cria orçamento, primeira versão, linhas calculadas no servidor e evento de auditoria. As operações de edição/versionamento, submissão, aprovação e rejeição, bem como a interface, continuam por implementar. A migração não foi aplicada à base de dados remota.

## 8. Estado da implementação da fundação

A fundação SQL proposta cria as tabelas de taxas de IVA, perfis profissionais por obra, aprovador designado, orçamentos, versões, linhas, custos internos, aprovações e eventos. Todas têm RLS e privilégios separados. A escrita directa do domínio orçamental permanece bloqueada até à implementação das RPCs transaccionais. Os custos internos têm leitura restrita a membros com permissão de escrita e perfil Empreiteiro. A gestão das taxas de IVA fica limitada ao Administrador Global.

Migração proposta: `20261129140000_create_works_budgeting_foundation.sql`.

Testes: `supabase/tests/fkt_works_budgeting_foundation.test.sql` (cobertura estrutural e de privilégios; não substitui testes comportamentais das RPCs).

Esta alteração não autoriza nem executa aplicação à base de dados remota.

## 9. Primeira operação transaccional implementada

A migração `20261129225000_add_works_budget_create_rpc.sql` acrescenta:

- `private.works_calculate_budget_line(...)`: cálculo decimal no servidor, sem acesso directo para utilizadores autenticados.
- `private.works_create_budget(...)`: operação transaccional que valida o actor e a permissão de escrita na obra, cria o orçamento, a versão inicial, as linhas calculadas e o evento de auditoria.
- `public.works_create_budget(...)`: wrapper `SECURITY INVOKER` para chamada autenticada; a implementação privada valida explicitamente o workspace e a obra.

A criação exige pelo menos uma linha e uma taxa de IVA activa/vigente por linha (a taxa pode ser herdada do orçamento ou substituída na linha). O cliente não envia totais calculados como fonte de verdade. A função rejeita linhas incompletas, descontos inválidos e taxas sem vigência.

Testes acrescentados à suite pgTAP: acesso à RPC, ausência de acesso anónimo e cálculos de IVA incluído/excluído, descontos percentual/fixo, verba global e arredondamento ao cêntimo. A suite passa a 53 asserções.

**Limites actuais:** ainda não estão implementadas as RPCs de edição/versionamento, submissão, aprovação e rejeição; também não existe interface de orçamentação ligada à RPC de criação. A fundação e a RPC de criação passaram CI e Supabase Database Tests em 30-11-2026. A migração não foi aplicada à BD remota.


## 10. Estado actualizado da implementação — 30-11-2026

As PRs seguintes foram integradas na `main`:

- **#233 — Fundação SQL:** tabelas, constraints, RLS, privilégios e cálculo decimal.
- **#250 — Criação/listagem:** interface de criação de rascunhos por obra, linhas por quantidade/preço ou verba global, taxa e modo de IVA, descontos.
- **#251 — Submissão e decisão:** atribuição de aprovador por obra, submissão, aprovação/rejeição e eventos transaccionais.
- **#265 — Edição/versionamento:** edição de rascunhos, novas versões após aprovação/rejeição, snapshots comerciais por versão, histórico e comparação de linhas/totais.

### 10.1 Edição e versionamento implementados

Migração fonte: `supabase/migrations/20261130153000_add_works_budget_version_edit_rpc.sql`.

- `public.works_save_budget_version(...)` é o wrapper `SECURITY INVOKER`; a implementação `private.works_save_budget_version(...)` é `SECURITY DEFINER`, usa `search_path = ''`, valida `auth.uid()`, workspace e obra e bloqueia concorrência com `FOR UPDATE`.
- Um rascunho pode ser editado na mesma versão; o servidor recalcula todas as linhas e regista snapshots anterior/novo no evento de auditoria.
- Uma versão aprovada ou rejeitada não é alterada. A operação cria uma nova versão em rascunho, preserva a versão aprovada e a decisão anterior e muda apenas a referência `current_version_id`.
- O título e a entidade proponente são guardados por versão. As versões anteriores não herdam alterações posteriores do cabeçalho.
- Versões submetidas ou pendentes de aprovação não podem ser editadas.
- Se existirem custos internos ligados às linhas, a operação bloqueia a edição para não eliminar decomposições ainda não suportadas pelo editor.
- A UI permite editar rascunhos, preparar novas versões e comparar campos/linhas/totais no histórico.
- Todas as alterações a versões aprovadas/rejeitadas são, nesta fase, tratadas como materiais e exigem nova aprovação.

### 10.2 Limites que permanecem

- Classificação automática de alterações não materiais (por exemplo, gralhas/notas internas) sem nova aprovação.
- Resumo comparativo dentro do próprio ecrã de decisão e notificação ao aprovador com fallback.
- Editor de decomposição de custos internos e protecção/visibilidade específica do perfil profissional.
- Apresentação completa da base tributável e discriminação por taxa no ecrã do orçamento.
- Duplicação para alternativa, pré-visualização e exportação PDF A4.
- Testes comportamentais autenticados com dois workspaces e revisão visual funcional em dispositivos reais.

### 10.3 Validação e estado da base de dados

Na PR #265, CI e Supabase Database Tests passaram no head `a8a32ac845539af3a16a1233f94f30e5c77bbe7b` (runs `46439975365` e `46439955674`). Os testes incluem rebuild integral das migrações e pgTAP.

As migrações continuam apenas no repositório. **Não foram aplicadas à BD remota**; por isso, as novas operações de edição/versionamento só ficam disponíveis depois da aplicação controlada da migração. A interface mantém compatibilidade com a BD anterior, ocultando as acções novas enquanto as colunas da migração não existirem.


### 10.4 Apresentação financeira no orçamento — PR #266

A listagem de orçamentos apresenta base tributável, IVA e total com IVA. A discriminação por taxa agrega a base, o IVA e o total de cada grupo usando os valores persistidos por linha; o cliente não recalcula os preços. PR #266 integrada na `main` (commit `9e8ec77c06484817fac58949619c9d10fd68b4f8`), CI run `46440634018` e Supabase Database Tests run `46440634006` aprovados. Sem alterações à BD remota.


### 10.5 Pré-visualização e PDF A4 — PR #267

Foi criada a rota protegida `/obras/:id/orcamentos/:budgetId/versao/:versionId/relatorio`. O relatório permite consultar e imprimir cada versão, incluindo versões anteriores, com identificação da obra/orçamento, linhas, preços, descontos, IVA, totais, discriminação por taxa e decisão registada. Usa a folha A4 já existente no FKT Works e a função de impressão do navegador para guardar em PDF. PR #267 integrada no commit `0bbb57aaec01ac0d22461a35a195ba99c3fe8894`; CI run `46441778241` e Supabase Database Tests run `46441778239` aprovados. Sem alterações à BD remota.


### 10.6 Duplicação para orçamento alternativo — PR #268

A acção «Duplicar alternativa» cria um novo orçamento independente do tipo `alternativo`, copiando a versão actual e as suas linhas, referências, rubricas, quantidades, unidades, preços/verbas, descontos e taxas/modos de IVA. A criação usa a RPC autenticada `works_create_budget`; o orçamento original, versões e aprovações não são alterados. PR #268 integrada no commit `d7e10faab2fe401ac5b2f8a7d8d8681f1bdf482d`; CI run `46442479486` e Supabase Database Tests run `46442479831` aprovados. Sem alterações à BD remota.
