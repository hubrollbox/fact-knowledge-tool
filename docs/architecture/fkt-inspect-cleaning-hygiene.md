# FKT Inspect — primeira fatia de higienização

## Estado

Implementação em revisão na PR #210. A migração é apenas código versionado; não foi aplicada à base de dados remota. A interface de utilização ainda não está incluída.

## Modelo

- Plano ligado a uma versão HACCP publicada, a uma área ou a um equipamento e a um método/frequência configurados pelo estabelecimento.
- Atribuições temporais a membros do estabelecimento.
- Geração on-demand de tarefas com cursor próprio, lock transaccional e unicidade por plano/instante.
- Snapshot da instrução e localização na tarefa gerada.
- Execução com autor, instante, resultado, produtos/método usados e motivo obrigatório para registo retroactivo.
- Registo original imutável; correcções guardadas como eventos append-only.

## RPCs

- `inspect_generate_cleaning_tasks`: gera tarefas numa janela máxima de 14 dias, até 5000 tarefas por chamada.
- `inspect_submit_cleaning_record`: valida papel/atribuição, regista execução e encerra a tarefa.
- `inspect_correct_cleaning_record`: permite ao gerente/responsável HACCP acrescentar uma correcção justificada sem alterar o registo original.

## Segurança

- RLS activa nas seis tabelas.
- Sem acesso `anon`.
- Sem escrita directa em tarefas, execuções ou eventos.
- Atribuição e submissão verificadas no servidor, por estabelecimento.
- FKs compostas preservam organização e estabelecimento.

## Limites desta entrega

Não inclui interface, catálogo estruturado de produtos de limpeza, anexos, alertas, desvios/não conformidades ou relatórios. Produtos e métodos são texto registado na execução. Não são definidos parâmetros técnicos universais. A validação do procedimento concreto continua a exigir profissional competente e restaurante piloto.

## Validação pendente

- Reconstrução completa da BD local e pgTAP.
- Build e testes da aplicação.
- Testes negativos com organizações, estabelecimentos e perfis distintos.
- Revisão SQL/RLS independente.
- Teste manual em telemóvel depois de existir interface.

A aplicação à BD remota exige autorização explícita separada.
