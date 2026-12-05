# Reconciliação de medições — integração pendente

Em 05-12-2026, a leitura do projecto Supabase ligado confirmou a ausência das tabelas `obras_medicao_execucao_reconciliacoes` e `obras_medicao_execucao_reconciliacao_eventos` e das RPCs de reconciliação usadas pela interface.

As chamadas estavam no carregamento comum de medições: uma relação ausente fazia falhar o painel inteiro. Os tipos gerados também não incluem estes objectos, originando erros de compilação.

Os dois ficheiros `.txt` preservam integralmente o código anterior, sem execução. A interface activa informa que a reconciliação está indisponível; criação, edição, submissão e decisão de medições continuam a usar apenas as operações presentes no esquema gerado. Nenhum tipo foi inventado e nenhuma migração foi aplicada.

Para retomar: reconciliar o histórico por conteúdo, rever e autorizar a entrega de backend, gerar os tipos a partir do esquema efectivo e reintegrar estes ficheiros com testes de autorização e validação ponta a ponta. Não restaurar cegamente os snapshots: incorporar as alterações entretanto feitas no carregamento de medições.