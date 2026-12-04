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

**Bloqueio por resolver:** `works_register_budget_variation` bloqueia actualmente primeiro o orçamento da variação e depois consulta o orçamento-base. A consolidação não pode usar uma ordem inversa sem rever o registo de variações, sob risco de deadlock. Uniformizar a ordem dos bloqueios antes de activar ambas as operações.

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

A reconciliação deve representar uma sobreposição física reconhecida entre **uma linha de medição aprovada** e **uma linha de execução confirmada**. Não deve ser um campo booleano no cabeçalho nem uma nota livre.

### Registo de reconciliação

Proposta de tabela append-only `obras_medicao_execucao_reconciliacoes`, com:

- `id`, `workspace_id`, `obra_id`;
- `medicao_linha_id` e `execucao_linha_id`;
- `quantidade_sobreposta` na unidade comum das duas linhas;
- `estado`: `rascunho`, `submetida`, `aprovada`, `rejeitada`;
- `justificacao` obrigatória;
- `documento_versao_id` obrigatório como evidência;
- `created_by`, `created_at`, `submetida_por`, `submetida_em`, `decidida_por`, `decidida_em`, `observacao_decisao`.

### Invariantes

1. As duas linhas têm de pertencer à mesma obra e workspace.
2. Ambas têm de estar em cabeçalhos finais: medição `aprovada` e execução `confirmada`.
3. As linhas têm de representar a mesma unidade e a mesma identidade física de trabalho. Se pertencem a versões contratuais diferentes, a equivalência tem de ser demonstrada pela linhagem contratual transitiva; não basta comparar descrições.
4. A quantidade sobreposta é positiva e não pode exceder a quantidade ainda não reconciliada de nenhuma das duas linhas.
5. A soma de reconciliações aprovadas para uma linha não pode exceder a quantidade dessa linha. A validação tem de bloquear as linhas em ordem determinística para evitar sobreposição concorrente.
6. Só uma pessoa com autoridade de decisão na obra pode aprovar/rejeitar; o autor não pode aprovar a própria reconciliação se o modelo de perfis da obra o impedir.
7. Registos aprovados/rejeitados não são editados nem apagados. Correcções são novos registos de ajuste, ligados ao registo original, com motivo e evidência.
8. O documento de evidência tem de pertencer à mesma obra/workspace e respeitar o acesso privado já usado pelo módulo.
9. O acumulado reconciliado não é uma terceira fonte de quantidade: serve apenas para calcular a união das duas fontes sem dupla contagem. O total físico combinado é `medição + execução − sobreposição aprovada`.
10. Na ausência de reconciliação aprovada suficiente, a consolidação contratual bloqueia; nunca presume sobreposição zero.

### Questões que exigem decisão funcional antes de DDL

- Confirmar se a aprovação deve exigir sempre um fiscal/aprovador distinto do autor, segundo os perfis configurados na obra.
- Confirmar se uma reconciliação pode ser parcial entre várias linhas ou se o MVP exige correspondência um-para-um. A proposta acima permite várias relações parciais, com limites acumulados por linha.
- Definir como são registados ajustes/correcções sem reescrever decisões históricas.

Até estas decisões estarem fechadas, não criar a tabela nem permitir que a RPC aceite reconciliações.
