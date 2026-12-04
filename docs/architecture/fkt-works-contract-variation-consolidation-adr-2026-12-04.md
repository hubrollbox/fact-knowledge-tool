# Works #139 — contrato da consolidação de variações

**Estado:** especificação técnica para implementação; não autoriza aplicação remota.  
**Âmbito:** consolidação de variações de trabalhos a menos numa nova versão contratual.  
**Fora do âmbito:** facturação, certificação legal, pagamento e alterações retroactivas a medições ou execuções.

## 1. Fonte de verdade e pré-condições

- A versão contratual activa é `obras_orcamentos.approved_version_id` do orçamento-base. `current_version_id` pode apontar para um rascunho e não determina a versão em vigor.
- A variação tem de existir em `obras_orcamento_variacoes`, ser do tipo `trabalhos_a_menos` e apontar para a versão-base que continua aprovada.
- A versão da variação só está aprovada quando a versão ligada está em estado `aprovado` e o orçamento da variação aponta para ela em `approved_version_id`.
- Uma variação já consolidada não pode criar outra versão.
- A RPC valida autenticação, permissão de escrita e autoridade de aprovação definida para a obra.

## 2. Concorrência e transacção

Uma única RPC transaccional deve:

1. Bloquear o orçamento-base com `FOR UPDATE`.
2. Revalidar `approved_version_id = versao_contratual_base_id` depois de obter o bloqueio.
3. Bloquear o orçamento da variação e a respectiva versão aprovada.
4. Confirmar que a variação ainda não foi consolidada e que não existe outra consolidação concorrente.
5. Criar uma nova versão do orçamento-base, com `versao_anterior_id` igual à versão contratual-base, sem alterar a versão anterior.
6. Copiar cabeçalho, condições e linhas não afectadas; aplicar as reduções/eliminações aprovadas.
7. Criar a linhagem completa da versão anterior para a nova versão.
8. Actualizar `current_version_id` e `approved_version_id` do orçamento-base apenas no fim da operação, e registar eventos de auditoria.
9. Fazer rollback integral perante qualquer falha.

**Ordem de bloqueios — resolvida na branch da PR #522:** a migração `20261204040000_works_variation_lock_order.sql` actualiza `works_register_budget_variation` para bloquear primeiro o orçamento-base (contrato) e só depois o orçamento da variação. A futura RPC de consolidação tem de respeitar exactamente a mesma ordem: orçamento-base → orçamento da variação → versão aprovada da variação. Não inverter esta sequência.

## 3. Construção da nova versão e linhagem

- Cada linha quantitativa da versão de origem tem exactamente uma relação explícita na versão de destino: `mantida`, `reduzida`, `redefinida` ou `eliminada`.
- Linhas quantitativas novas no destino podem não ter origem.
- Linhas de verba global não entram na linhagem quantitativa; a sua preservação/alteração tem de ser tratada pela regra de cópia do orçamento, sem as confundir com medições.
- Redução parcial: quantidade de destino = quantidade de origem − redução aprovada.
- Eliminação integral: não cria linha de destino.
- A linha de variação que documenta a redução não é copiada como segunda linha negativa; é uma instrução de alteração da linha-base.
- Unidade, preço unitário, desconto, modo de preço e IVA mantêm-se. Uma alteração comercial exige outro processo de aprovação.
- `redefinida` só é admissível quando existe continuidade física genuína e declaração/aprovação explícita; caso contrário, a linha anterior é eliminada e a nova linha não tem origem.

## 4. Limites quantitativos e dupla contagem

As quantidades aprovadas em medições e confirmadas em execução reportada são fontes separadas:

- Medições: `obras_medicoes.estado = 'aprovada'`, linhas em `obras_medicoes_linhas.quantidade_periodo`.
- Execução: `obras_execucoes.estado = 'confirmada'`, linhas em `obras_execucoes_linhas.quantidade_reportada`.
- Rascunhos, submetidas, rejeitadas e canceladas não entram nos acumulados validados.
- Nunca somar automaticamente medição e execução: podem descrever o mesmo trabalho.
- A leitura deve percorrer a linhagem transitiva e manter os dois acumulados separados.
- Se existir apenas uma fonte validada para a linha, o seu acumulado não pode exceder a quantidade contratual disponível.
- Se existirem ambas as fontes para a mesma linha e não houver reconciliação documentada e verificável da sobreposição, a consolidação é bloqueada. Não assumir sobreposição zero nem que os valores coincidem.
- A eliminação integral é bloqueada sempre que exista quantidade validada não reconciliada. A redução é bloqueada se a quantidade contratual resultante ficar abaixo da quantidade física validada/reconciliada.

**Modelo ainda necessário:** não foi identificada uma entidade própria para documentar reconciliação entre medição e execução. A RPC não deve aceitar um booleano ou texto livre como prova. Definir registo estruturado com autor, data, quantidades de ambas as fontes, quantidade de sobreposição reconhecida, justificação e evidência/referência, com decisão por pessoa autorizada.

## 5. Auditoria e imutabilidade

- A versão de origem, medições e execuções históricas não são reescritas.
- A linhagem é append-only.
- O evento de consolidação regista variação, versão-base, nova versão, autor, operações por linha e decisão de reconciliação, quando aplicável.
- A nova versão só é considerada activa depois de a transacção completar todas as validações e escritas.

## 6. Testes obrigatórios

1. Variação aprovada válida: cria uma única versão nova, preserva a anterior e gera linhagem completa.
2. Variação não aprovada, rejeitada ou de outro tipo: bloqueada.
3. Versão-base deixou de ser `approved_version_id`: bloqueada.
4. Duas variações concorrentes baseadas na mesma versão: apenas a primeira consolida; a segunda exige reapreciação.
5. Redução parcial válida e redução superior à quantidade disponível.
6. Eliminação integral sem acumulados e com acumulados.
7. Medições aprovadas apenas; execuções confirmadas apenas; ambas sem reconciliação; ambas com reconciliação documentada.
8. Rascunhos/submetidas/rejeitadas/canceladas não contaminam os acumulados validados.
9. Linhagem incompleta, duplicada, destino inválido e linha quantitativa sem relação: bloqueados.
10. Acesso sem autorização e a outro workspace: bloqueados.
11. Repetição da chamada: não duplica a consolidação.
12. Leitura de acumulados através de pelo menos duas versões consecutivas.

## 7. Estado de segurança

Esta especificação não aplica migrações, não altera dados remotos e não declara a funcionalidade concluída.


## 8. Modelo proposto para reconciliação entre medição e execução

A reconciliação representa uma sobreposição física reconhecida entre linhas de medição aprovada e execução confirmada. O modelo admite relações parciais muitos-para-muitos: uma linha pode ser reconciliada com várias linhas da outra fonte, desde que os limites acumulados sejam respeitados.

### Estrutura lógica (ainda sem DDL)

- `obras_medicao_execucao_reconciliacoes`: facto imutável que liga `medicao_linha_id` a `execucao_linha_id`, regista a quantidade sobreposta, unidade comum, justificação, evidência, autor e data. Pode referenciar outra reconciliação quando for um ajuste correctivo.
- `obras_medicao_execucao_reconciliacao_eventos`: histórico append-only de submissão, aprovação, rejeição e correcção, com actor, data, motivo e evidência. O estado efectivo resulta dos eventos válidos; não se altera nem apaga uma decisão anterior.
- Correcções não editam nem anulam silenciosamente o registo original. São novos registos de ajuste ligados ao original, com quantidade assinada/delta, motivo e evidência, sujeitos a nova submissão e aprovação. O cálculo considera apenas o efeito líquido dos ajustes aprovados.

### Invariantes

1. As linhas pertencem à mesma obra e workspace; a medição tem `estado = 'aprovada'` e a execução `estado = 'confirmada'`.
2. As linhas têm de representar a mesma identidade física de trabalho e a mesma unidade. Os campos reais existentes são `obras_medicoes_linhas.linha_orcamento_id` / `unidade_snapshot` e `obras_execucoes_linhas.linha_orcamento_id` / `unidade_snapshot`.
3. Quando as linhas pertencem a versões contratuais diferentes, a identidade física tem de ser demonstrada pela linhagem transitiva de `obras_orcamento_linhas`; descrições iguais não provam equivalência.
4. Cada reconciliação é parcial e positiva; não pode exceder a quantidade ainda disponível de nenhuma das duas linhas.
5. A soma líquida das reconciliações aprovadas, incluindo ajustes aprovados, nunca pode exceder a quantidade original de qualquer linha. As linhas envolvidas são bloqueadas em ordem determinística antes da validação e gravação.
6. A aprovação exige perfil com autoridade de decisão na obra e actor diferente de `created_by`. O autor não pode aprovar a própria reconciliação, mesmo que acumule outro perfil.
7. Registos factuais e eventos são append-only. Correcções são novos ajustes ligados ao registo corrigido, com motivo e evidência; decisões históricas mantêm-se consultáveis.
8. A evidência documental tem de pertencer à mesma obra/workspace e respeitar o acesso privado do módulo.
9. A reconciliação não é uma terceira fonte de quantidade: o total físico combinado é `medição aprovada + execução confirmada − sobreposição líquida aprovada`.
10. Cada par de linhas elegível tem de ter uma decisão aprovada: sobreposição positiva ou declaração explícita de ausência de sobreposição. Se faltar uma decisão, a consolidação contratual bloqueia; nunca se presume sobreposição zero.

### Critérios para DDL e testes

Antes da migração, confirmar no esquema efectivo a chave de linhagem e as funções/perfis autorizados para decisão. Implementar RPCs transaccionais para criar, submeter e decidir; bloquear todas as linhas relacionadas em ordem determinística; validar workspace, estado dos cabeçalhos, unidade, linhagem e limites acumulados. Os testes devem cobrir reconciliação parcial many-to-many, concorrência, auto-aprovação, correcções, workspace cruzado, versões sucessivas e excesso de quantidade.

Esta especificação não aplica migrações nem altera a Supabase remota.


## 9. Estado de implementação — 2026-12-04

As decisões funcionais da secção 8 estão fechadas e a fundação de reconciliação está implementada na PR #522, ainda em rascunho:

- Migração `20261204050000_works_measurement_execution_reconciliation.sql`.
- Factos em `obras_medicao_execucao_reconciliacoes` e eventos em `obras_medicao_execucao_reconciliacao_eventos`; ambos protegidos contra UPDATE/DELETE.
- Workflow por RPCs públicas de criação, submissão e decisão. O estado é derivado do último evento append-only.
- Relações parciais muitos-para-muitos; declarações explícitas de ausência de sobreposição; ajustes assinados ligados à declaração original, sem permitir saldo negativo.
- Aprovação por Fiscal com autoridade de decisão, sempre diferente do autor.
- Validação de estados finais, workspace/obra, unidade, evidência documental e linhagem contratual transitiva.
- Bloqueio das linhas de medição e execução durante submissão/decisão; ordem fixa medição → execução.
- Leitura transaccional `works_get_contract_line_reconciliation_summary`: percorre linhagem transitiva, exige decisão aprovada para cada par elegível e não devolve total físico enquanto houver pares pendentes ou fontes sem linhagem.
- Interface Works em `MeasurementsPanel.tsx` e `ReconciliationPanel.tsx`: propor sobreposição, declarar explicitamente ausência de sobreposição, submeter, aprovar/rejeitar, registar ajustes correctivos e consultar o resumo por linha contratual.
- Testes: 52 asserções pgTAP e teste de integração CI com duas submissões concorrentes sobre a mesma linha física.

**Validação registada na PR #522 (04/12/2026):** CI passou; reconstrução local completa das migrações passou; teste concorrente passou; 111 ficheiros / 1713 testes pgTAP passaram. A PR recebeu também um deployment Preview Vercel com estado Ready. As tentativas anteriores bloqueadas por quota não representam falha de código.

**Limites ainda em aberto:** a RPC `works_get_contract_line_reconciliation_summary` já calcula a reconciliação, mas a consolidação de variações contratuais ainda não consome esse resumo nem bloqueia reduções/eliminações com base nele. A migração não foi aplicada à Supabase remota. A PR #522 permanece em rascunho até concluir essa integração e os respectivos testes; não activar nem apresentar esta capacidade como concluída antes disso.


## 10. Auditoria do esquema de variações e linhagem — 2026-12-04

A leitura das migrações existentes confirmou os seguintes elementos concretos:

- `obras_orcamento_variacao_linhas` já associa cada linha da variação a uma linha contratual-base e distingue redução parcial de eliminação integral. Existem unicidade por linha da variação e por par (variação, linha-base).
- O trigger `private.validar_obras_orcamento_variacao_linha()` confirma o tipo de variação, a pertença das linhas às versões correctas, a correspondência das quantidades declaradas e a preservação de unidade, preço, desconto e IVA.
- A tabela de mapeamento ainda não tem RPC pública de escrita para o fluxo normal; a consolidação terá de inserir os mapeamentos dentro da sua própria transacção privilegiada, sem abrir INSERT directo ao cliente.
- `obras_orcamento_linhas_linhagem` exige relação entre versões consecutivas do mesmo orçamento e valida a relação declarada. A consolidação deve criar uma relação para cada linha quantitativa de origem, incluindo `eliminada`, e não pode deixar linhas sem classificação.
- A aprovação actual de um orçamento de variação actualiza apenas `approved_version_id` do próprio orçamento de variação. Não altera o orçamento-base, o que confirma que a consolidação exige uma RPC distinta.
- O trigger de mapeamento valida a coerência documental/comercial, mas não valida a quantidade física acumulada. Essa validação tem de ser executada pela RPC de consolidação, consumindo `works_get_contract_line_reconciliation_summary` sob os bloqueios transaccionais.

### Condições adicionais para a RPC

1. Rejeitar qualquer variação cuja versão não seja simultaneamente `aprovado` e igual ao `approved_version_id` do orçamento da variação.
2. Revalidar que a versão-base indicada continua a ser o `approved_version_id` do orçamento-base, depois de obter o seu bloqueio.
3. Impedir uma segunda consolidação da mesma variação através de uma marca persistente e protegida por unicidade, ou de um evento de consolidação com chave única por variação.
4. Somar as reduções propostas por linha-base antes de criar a versão; validar o total líquido contra a quantidade física validada da linha, nunca contra medições ou execuções isoladamente quando ambas existam.
5. Para eliminação integral, exigir quantidade física validada igual a zero. Para redução parcial, exigir quantidade contratual após redução igual ou superior à quantidade física validada.
6. Copiar linhas e custos dependentes de forma consistente; não copiar como linha contratual negativa a linha documental da variação a menos.
7. Criar a nova versão, linhas, linhagem, evento e marca de consolidação na mesma transacção. Actualizar `current_version_id` e `approved_version_id` do orçamento-base apenas no fim.
8. Testar duas consolidações concorrentes, duas variações concorrentes sobre a mesma versão-base, repetição idempotente, redução agregada de várias linhas, unidade divergente, fontes físicas sem linhagem e pares de reconciliação pendentes.

**Estado:** a ordem de bloqueios e os modelos de mapeamento/linhagem estão identificados e parcialmente implementados na branch. A RPC de consolidação e a sua suite de testes continuam por implementar e validar. Nenhuma alteração foi aplicada à Supabase remota.

## 11. Cópia de linhas, custos internos e cálculo — auditoria complementar

A implementação existente confirma que os custos internos são dados privados ligados à linha por `obras_orcamento_custos.linha_id`; cada registo contém categoria, descrição, quantidade, unidade, custo unitário, custo total e ordem. O caminho normal de criação usa `private.works_insert_budget_line_costs`, que valida o perfil de empreiteiro designado e calcula `custo_total` como quantidade (ou 1 quando nula) vezes custo unitário.

A consolidação contratual não deve chamar esse helper para copiar custos históricos: isso voltaria a validar a autorização do actor que executa a consolidação e poderia recalcular valores históricos em vez de os preservar. A RPC de consolidação, em `SECURITY DEFINER`, deve copiar directamente os campos de cada custo da linha de origem para a linha de destino, atribuindo novo ID e `created_by` ao actor da consolidação, preservando categoria, descrição, quantidade, unidade, custo unitário, custo total e ordem. A leitura/escrita continua protegida pela função privada e pelas permissões da tabela; não conceder INSERT directo a authenticated.

Para as linhas comerciais, usar `private.works_calculate_budget_line` com os valores da linha-base e a quantidade final (ou valor global original para verba global), em vez de copiar os totais calculados. Recalcular totais da nova versão a partir das linhas efectivamente criadas. A redução quantitativa altera apenas quantidade; unidade, preço unitário, desconto, modo de preço e taxa de IVA permanecem iguais. A verba global não é alvo de redução física e deve ser copiada sem alteração.

**Bloqueio de implementação:** `private.works_save_budget_version` não é um mecanismo reutilizável para consolidação: a sua lógica edita rascunhos/cria versões com payload do cliente e tem ramificações de aprovação próprias. A consolidação precisa de uma RPC específica, sem payload comercial livre, que derive todas as linhas a partir da versão aprovada e dos mapeamentos aprovados da variação. Não reutilizar o editor através de chamadas encadeadas.

### Testes específicos de preservação

- Uma linha reduzida mantém condições comerciais e copia todos os custos internos sem os alterar.
- Uma linha mantida preserva exactamente todos os campos comerciais e custos internos.
- Uma linha eliminada não deixa linha nem custos órfãos na versão nova; os registos antigos permanecem ligados à versão histórica.
- Linhas de verba global são preservadas, sem linhagem quantitativa, conforme o modelo actual.
- O total de custos internos copiado não altera base tributável, IVA ou total comercial do orçamento.
- Actor sem perfil de empreiteiro não pode consultar custos por via da RPC nem obter custos de outro workspace; a consolidação só copia custos no contexto da obra e do orçamento bloqueados.