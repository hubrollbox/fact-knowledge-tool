# FKT Works — FAQ de preparação: medições e execução

**Estado:** rascunho interno. Não publicar os passos operacionais até à aplicação da migração de edição e validação autenticada na aplicação publicada.

## Estado confirmado no código

O módulo inclui:
- registo de medições físicas por período e versão contratual aprovada;
- registo separado de execução reportada pelo Empreiteiro;
- submissão ao Fiscal e decisão de aprovação/rejeição ou confirmação/rejeição;
- edição de rascunhos pelo autor/Empreiteiro designado;
- histórico de alterações do rascunho com snapshot anterior e novo;
- relatório PDF de medição e relatório PDF de execução reportada;
- comparação de quantidades contratadas, medidas aprovadas e execução confirmada.

A migração que introduz as RPCs de edição de rascunhos existe em `main`, mas não constava do histórico da Supabase remota consultado em 03-12-2026. Por isso, não assumir que a edição está disponível em produção.

## Perguntas e respostas propostas

### Qual é a diferença entre medição física e execução reportada?
A medição física regista quantidades medidas no local e fica sujeita à decisão do Fiscal. A execução reportada regista as quantidades comunicadas pelo Empreiteiro e fica sujeita à confirmação do Fiscal. São registos separados e nenhum deles equivale, por si só, a factura, certificação ou pagamento.

### Quem pode criar uma medição ou registar execução?
O percurso exige uma versão contratual aprovada e o perfil profissional de Empreiteiro associado à obra, além de permissão de escrita no workspace. A decisão cabe ao Fiscal designado e autorizado como aprovador da obra.

### Posso editar uma medição ou execução depois de a guardar?
O código permite editar apenas o rascunho criado pelo próprio Empreiteiro designado. Depois de submetido, aprovado, confirmado ou rejeitado, o registo deixa de estar disponível para edição por este percurso. Cada edição do rascunho acrescenta um evento de histórico com os dados anteriores e novos. A disponibilidade em produção depende da aplicação da migração correspondente.

### Como obtenho o relatório de execução reportada?
No registo de execução reportada, escolha «Relatório / PDF». O relatório distingue a quantidade comunicada pelo Empreiteiro da execução confirmada pelo Fiscal. Se o registo ainda não estiver confirmado, o relatório assinala esse estado. A cópia PDF é obtida através de «Imprimir / Guardar PDF».

### O que mostra o controlo de desvios?
Compara, por linha da versão contratual seleccionada, a quantidade contratada, a medição aprovada e a execução confirmada. Os acumulados não incluem medições pendentes/rejeitadas nem execuções não confirmadas. Os valores monetários são indicativos e não representam facturação, certificação ou pagamento.

## Limitações e condições de publicação

- A migração de edição de rascunhos ainda não estava aplicada à BD remota na última consulta.
- A validação autenticada em browser/mobile com Empreiteiro, Fiscal, viewer e workspace diferente continua pendente.
- O fluxo de trabalhos adicionais/a menos associados a uma versão contratual ainda precisa de ser fechado, incluindo evidência documental.
- Não publicar as instruções acima até confirmar deployment, migração e permissões na aplicação publicada.
