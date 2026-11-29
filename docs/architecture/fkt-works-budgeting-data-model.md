# FKT Works — Modelo de dados da orçamentação

**Estado:** fundação SQL proposta na PR #211; ainda não integrada na `main`, sem migração aplicada à BD.
**Última actualização:** 29-11-2026
**Desenho original:** 28-11-2026
**Base de referência:** esquema real da única BD `gllrqrqonwuacjxbtgnp`, migrações da `main` e auditoria em `fkt-works-budgeting-schema-audit.md`.
**Importante:** a migração da PR #211 é apenas uma proposta versionada. Não foi aplicada à BD de produção. As operações transaccionais e a interface continuam por implementar.

## 1. Princípios

- Uma obra pode ter vários orçamentos e cada orçamento pode ter várias versões.
- Empreiteiro e Fiscal usam o mesmo núcleo de dados; o perfil profissional é atribuído por obra e não substitui os papéis de segurança do workspace.
- O orçamento simples não exige decomposição de custos.
- A versão aprovada é preservada. Uma alteração material cria nova versão e exige nova aprovação; o fluxo tem de ser curto.
- Custos internos são informação separada e não são visíveis ao perfil Fiscal por defeito.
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
- `moeda` (código ISO 4217; proposta inicial EUR, a confirmar);
- totais calculados: base tributável, IVA e total;
- `created_by`, `created_at`, `submitted_at`.

Regras:
- Depois de submetida, a versão não é editada directamente.
- Alteração material gera nova versão derivada da anterior.
- `approved_version_id` no orçamento continua a apontar para a última versão aprovada enquanto a versão seguinte aguarda decisão.
- A versão anterior aprovada mantém-se consultável e comparável.
- Alterações não materiais são registadas e não devem criar um pedido de aprovação desnecessário. A forma exacta de as representar (evento de auditoria ou nova versão não material) será fechada no contrato da RPC.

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

**Segurança específica:** RLS mais restritiva. Só utilizadores com permissão de escrita no workspace e perfil profissional Empreiteiro na obra podem consultar/alterar custos internos. O perfil Fiscal não recebe acesso por defeito. A interface nunca deve incluir custos internos em PDFs ou exportações destinadas ao cliente/fiscal sem uma acção explícita e autorizada.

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

Este perfil é contextual e não concede acesso por si só. A autorização exige também pertença e papel válido no workspace, mais acesso à obra. A atribuição é feita por utilizador autorizado do workspace.

## 4. Taxas de IVA e valores

- A versão guarda modo de preço e taxa predefinida.
- A linha pode herdar esses valores ou substituí-los.
- Guardar snapshot numérico da taxa usada em cada linha e referência à configuração de taxa, quando existir.
- A tabela/configuração de taxas deve ser administrada centralmente, com país/região, código, taxa, vigência e estado. Não codificar taxas no frontend nem inferir taxas ausentes durante importação.
- Guardar base tributável, IVA e total com IVA em cada linha e totais por versão.
- Precisão decimal e arredondamento seguem a secção 7 de `fkt-works-budgeting-schema-audit.md`.
- Não está decidido se o MVP suporta moedas além de EUR; não converter moedas automaticamente.

## 5. Integridade, RLS e operações

- Todas as tabelas operacionais incluem `workspace_id` e `obra_id`.
- FKs compostas asseguram que orçamento, versão, linha, custo, aprovação e evento pertencem à mesma obra/workspace.
- Índices nas FKs e nas pesquisas usuais por obra, estado, número de versão e data.
- RLS em todas as tabelas públicas, alinhada com `private.obras_can_read(workspace_id)` e `private.obras_can_write(workspace_id)`.
- A tabela de custos internos tem política adicional por perfil profissional Empreiteiro.
- O perfil profissional não substitui `owner/admin/editor/viewer` nem contorna RLS.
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

O fluxo não deve exigir formulário longo nem navegação por várias páginas. A configuração do aprovador e a possibilidade de aprovação por utilizador externo ainda precisam de decisão funcional.

## 7. Pontos que impedem fechar a migração

1. **Colaboração externa:** a tabela `obras` pertence actualmente a um único `workspace_id`. O desenho acima cobre utilizadores membros desse workspace. Se o cliente/empreiteiro/fiscal de outra empresa tiver de entrar no FKT e aprovar directamente, é necessário decidir um modelo de partilha entre workspaces (não se resolve atribuindo apenas o perfil Fiscal).
2. **Moeda:** confirmar se o MVP é exclusivamente EUR ou se deve aceitar outras moedas desde o início.
3. **Aprovador:** definir quem pode aprovar (responsável designado na obra, owner/admin, ou membro com perfil Fiscal/Empreiteiro) e o fallback se não houver responsável.
4. **Taxas:** confirmar a origem e o responsável pela manutenção da configuração de taxas, incluindo jurisdição e vigência.

Não criar migração enquanto estes pontos não forem decididos e enquanto o desenho não tiver testes de RLS/isolamento e de cálculos.


## 8. Decisões confirmadas em 29-11-2026

As quatro decisões anteriormente pendentes foram confirmadas pelo proprietário do produto:

1. **Colaboração entre workspaces:** excluída do MVP. Só utilizadores autorizados no workspace da obra podem aceder ao orçamento.
2. **Moeda:** exclusivamente EUR.
3. **Aprovador:** uma pessoa designada por obra. A atribuição fica limitada a um membro do workspace; a RPC de decisão terá ainda de validar que o utilizador tem permissões de escrita adequadas e é o aprovador designado.
4. **IVA:** configuração central, com país/região e período de vigência. As taxas não são fixadas no código; a selecção é explícita.

## 9. Estado da fundação SQL na PR #211

A proposta de migração cria:
- configuração de taxas de IVA;
- perfis profissionais por obra;
- aprovador designado por obra;
- cabeçalhos de orçamento, versões e linhas;
- decomposição opcional de custos internos;
- registos de aprovação e eventos de auditoria.

A migração inclui RLS e privilégios separados. Os custos internos exigem pertença com capacidade de escrita e perfil Empreiteiro. As taxas de IVA são geridas apenas pelo Administrador Global. As operações de escrita do domínio orçamental permanecem bloqueadas até serem implementadas RPCs transaccionais.

**Ainda não incluído:** CRUD, cálculo decimal no servidor, submissão/aprovação, versionamento imutável, importação Excel/PDF, medições, relatórios e interface. Os testes pgTAP estão escritos, mas necessitam de execução e validação. A migração não foi aplicada à BD.


## 10. Contrato transaccional proposto para a primeira API

Esta secção prepara a implementação das RPCs. Não significa que as funções já existam.

### 10.1 Criação de orçamento e primeira versão

`public.create_works_budget(p_obra_id, p_titulo, p_tipo, p_modo_preco, p_taxa_iva_id, p_linhas)`

- Exige sessão autenticada e `private.obras_can_write(workspace_id)` para a obra.
- Obtém `workspace_id` a partir de `public.obras`; nunca o aceita do cliente.
- Define autor com `auth.uid()`.
- Cria cabeçalho, versão 1, linhas, totais e evento inicial numa única transacção.
- Recebe apenas dados de entrada comercial; ignora/rejeita quaisquer campos calculados, actor, estado ou totais fornecidos no JSON.
- Rejeita lista vazia, descrições em branco, ordem repetida, campos incompatíveis com o tipo de linha e referências de IVA inexistentes/inactivas/fora da vigência.
- Devolve identificadores e totais calculados pelo servidor.

### 10.2 Edição de rascunho

`public.save_works_budget_draft(p_orcamento_id, p_versao_id, p_cabecalho, p_linhas)`

- Só altera versões em estado `rascunho`; bloqueia versões submetidas, pendentes, aprovadas, rejeitadas ou substituídas.
- Confirma que orçamento, versão e obra pertencem ao mesmo workspace e que o actor tem permissão de escrita.
- Substitui atomicamente as linhas do rascunho, recalcula todas as linhas e totais e regista diferenças no evento.
- Custos internos são gravados por operação separada e apenas por membro autorizado com perfil Empreiteiro.
- Não aceita totais calculados pelo cliente.

### 10.3 Submissão

`public.submit_works_budget_version(p_versao_id)`

- Só aceita rascunho não vazio.
- Confirma que existe aprovador designado para a obra.
- Recalcula novamente as linhas e totais antes da transição.
- Altera o estado para `pendente_aprovacao`, regista actor/data e cria pedido pendente.
- Não permite submissão por utilizador sem permissão de escrita.

### 10.4 Decisão

`public.decide_works_budget_approval(p_aprovacao_id, p_decisao, p_observacao)`

- Só aceita `aprovado` ou `rejeitado` e um pedido ainda pendente.
- Exige que `auth.uid()` seja o aprovador designado naquele momento e tenha permissão de escrita no workspace.
- Regista actor e timestamp a partir do servidor; não aceita estes valores do cliente.
- Actualiza estado da versão e, em caso de aprovação, o `approved_version_id` do orçamento na mesma transacção.
- A decisão anterior não é editada nem apagada; eventos e aprovações mantêm-se consultáveis.
- A aprovação no FKT é um registo de decisão declarada, não assinatura electrónica.

### 10.5 Cálculo por linha

Para cada linha, o servidor resolve a taxa e o modo de preço da linha; quando não definidos, herda os valores da versão. A taxa seleccionada tem de existir e estar vigente na data de referência da versão.

- Quantitativa: valor bruto de entrada = quantidade × preço unitário.
- Verba global: valor bruto de entrada = valor global.
- Desconto: percentagem ou valor fixo, nunca ambos; não pode exceder o valor bruto.
- Preço sem IVA: base tributável = arredondamento a 2 casas de (valor de entrada − desconto); IVA = arredondamento a 2 casas de (base × taxa / 100); total = base + IVA.
- Preço com IVA: total bruto após desconto é preservado a 2 casas; base = arredondamento a 2 casas de (total bruto / (1 + taxa / 100)); IVA = total bruto − base. Esta regra preserva o preço final introduzido ao cêntimo.
- O arredondamento usa `numeric` e `round(..., 2)` em PostgreSQL, sem `float`/`double precision`.
- Totais da versão são a soma dos valores já arredondados por linha.

### 10.6 Concorrência e idempotência

- As RPCs de escrita bloqueiam a linha do orçamento/versão com `FOR UPDATE` antes de alterar estado ou linhas.
- A submissão e a decisão verificam o estado actual depois do bloqueio, impedindo duplo clique e decisões concorrentes.
- A criação não é idempotente por omissão; se a interface precisar de retry seguro, deverá enviar uma chave de idempotência persistida e única.
- A política para várias edições enquanto já existe aprovação pendente permanece por decidir; até essa decisão, a API deve rejeitar nova submissão/edição material enquanto existir pedido pendente, em vez de cancelar ou reescrever silenciosamente o pedido anterior.

### 10.7 Segurança da implementação

- Preferir `SECURITY INVOKER`; fixar `search_path` em funções e qualificar objectos.
- Revogar `EXECUTE` de `PUBLIC` e `anon`; conceder apenas a `authenticated`.
- Usar `auth.uid()` e as funções canónicas `private.obras_can_write` / `private.obras_can_read`.
- Não criar RPC pública `SECURITY DEFINER` para contornar RLS.
- As tabelas de orçamento continuam sem escrita directa; apenas as RPCs aprovadas recebem privilégios específicos.
- Os testes devem cobrir isolamento entre workspaces, membro sem escrita, aprovador não designado, submissão sem aprovador, dupla decisão, versão imutável, taxa fora de vigência, desconto excessivo, cálculo com/sem IVA, verba global, arredondamento e atomicidade em falha intermédia.

**Ponto de bloqueio:** a migração de fundação na PR #211 ainda usa a versão `20261129130000`, já ocupada por uma migração Inspect na `main`. É necessário gerar uma versão de migração única com a Supabase CLI e reconciliar a branch antes de acrescentar e testar as RPCs. Não aplicar nada à BD remota.
