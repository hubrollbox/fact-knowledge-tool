# Works #139 — contrato da consolidação de variações

**Estado:** decisão técnica para implementação; não autoriza aplicação remota.  
**Âmbito desta decisão:** consolidação de variações de trabalhos a menos numa nova versão contratual.  
**Fora do âmbito:** facturação, certificação legal, pagamento e alterações retroactivas a medições ou execuções.

## 1. Fonte de verdade e pré-condições

- A versão contratual activa é `obras_orcamentos.approved_version_id` do orçamento-base. `current_version_id` pode apontar para um rascunho e não determina a versão em vigor.
- A variação tem de existir em `obras_orcamento_variacoes`, ser do tipo `trabalhos_a_menos` e apontar para a versão-base que continua aprovada.
- A versão de orçamento da variação só está aprovada quando a sua versão ligada está em estado `aprovado` e o respectivo orçamento aponta para ela em `approved_version_id`.
- A consolidação é idempotente: uma variação já consolidada não pode criar outra versão.
- A RPC tem de validar autenticação, permissão de escrita e autoridade de aprovação definida para a obra.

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

**Nota de concorrência:** a ordem de bloqueio tem de ser compatível com `works_register_budget_variation`, que actualmente bloqueia primeiro o orçamento da variação e depois consulta/bloqueia em modo partilhado o orçamento-base. Antes de activar esta RPC, rever/refactorizar a ordem de bloqueio do registo de variação para evitar ciclos de deadlock.

## 3. Construção da nova versão e linhagem

- Cada linha quantitativa da versão de origem tem exactamente uma relação explícita na versão de destino: `mantida`, `reduzida`, `redefinida` ou `eliminada`.
- Linhas quantitativas novas no destino podem não ter origem.
- Linhas de verba global não entram na linhagem quantitativa; a sua preservação/alteração tem de ser tratada pela regra de cópia do orçamento, sem as confundir com medições.
- Redução parcial: a quantidade de destino é a quantidade de origem menos a redução aprovada.
- Eliminação integral: não cria linha de destino.
- A linha de variação que documenta a redução não é copiada para o contrato como uma segunda linha negativa; é uma instrução de alteração da linha-base.
- Unidade, preço unitário, desconto, modo de preço e IVA mantêm-se. Uma alteração comercial exige outro processo de aprovação.
- `redefinida` só é admissível quando existe continuidade física genuína e declaração/aprovação explícita; caso contrário, a linha anterior é eliminada e a nova linha não tem origem.

## 4. Limites quantitativos e dupla contagem

As quantidades aprovadas em medições e confirmadas em execução reportada são fontes separadas:

- Medições: `obras_medicoes.estado = 'aprovada'`, linhas em `obras_medicoes_linhas.quantidade_periodo`.
- Execução: `obras_execucoes.estado = 'confirmada'`, linhas em `obras_execucoes_linhas.quantidade_reportada`.
- Rascunhos, submetidas, rejeitadas e canceladas não entram nos acumulados validados.
- Nunca somar automaticamente medição e execução como se fossem grandezas independentes: podem descrever o mesmo trabalho.
- A leitura deve percorrer a linhagem transitiva e manter os dois acumulados separados.
- Se existir apenas uma fonte validada para a linha, o seu acumulado não pode exceder a quantidade contratual disponível.
- Se existirem ambas as fontes para a mesma linha e não houver reconciliação documentada e verificável da sobreposição, a consolidação deve ser bloqueada. Não é permitido assumir sobreposição zero nem assumir que os valores coincidem.
- A eliminação integral é bloqueada sempre que exista quantidade validada não reconciliada. A redução é bloqueada se a quantidade contratual resultante ficar abaixo da quantidade física validada/reconciliada.

**Ponto de implementação ainda necessário:** não foi identificada no schema actual uma entidade própria para documentar reconciliação entre medição e execução. A RPC não deve aceitar um simples booleano ou texto livre como prova de reconciliação. Antes de permitir estes casos, definir registo estruturado, autor, data, quantidades de ambas as fontes, quantidade de sobreposição reconhecida, justificação e evidência/referência, com decisão por pessoa autorizada.

## 5. Auditoria e imutabilidade

- A versão de origem, medições e execuções históricas não são reescritas.
- A linhagem é append-only.
- O evento de consolidação regista variação, versão-base, nova versão, autor, operações por linha e decisão de reconciliação, quando aplicável.
- A nova versão contratual só pode ser considerada activa depois de a transacção completar todas as validações e escritas.

## 6. Testes obrigatórios antes de retirar a PR de rascunho

1. Variação aprovada válida: cria uma única versão nova, preserva a anterior e gera linhagem completa.
2. Variação não aprovada, rejeitada ou de outro tipo: bloqueada.
3. Versão-base deixou de ser `approved_version_id`: bloqueada.
4. Duas variações concorrentes baseadas na mesma versão: apenas a primeira consolida; a segunda exige reapreciação.
5. Redução parcial válida e redução superior à quantidade disponível.
6. Eliminação integral sem acumulados e com acumulados.
7. Medições aprovadas apenas; execuções confirmadas apenas; ambas sem reconciliação; ambas com reconciliação documentada.
8. Rascunhos/submetidas/rejeitadas/canceladas não contaminam os acumulados validados.
9. Linhagem incompleta, duplicada, destino inválido e linha quantitativa sem relação: bloqueados.
10. Acesso sem autorização e acesso a outro workspace: bloqueados.
11. Repetição da mesma chamada: não duplica a consolidação.
12. Leitura de acumulados através de pelo menos duas versões consecutivas.

## 7. Estado de segurança

Este documento é uma especificação de implementação. Não aplica migrações, não altera dados remotos e não declara a funcionalidade concluída.
