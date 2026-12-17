# FKT Works — FAQ de preparação: medições e execução

**Estado:** rascunho interno. As migrations estão presentes no histórico da Supabase de produção; não publicar os passos operacionais até à validação autenticada na aplicação publicada.

## Estado confirmado no código

O módulo inclui:
- registo de medições físicas por período e versão contratual aprovada;
- registo separado de execução reportada pelo Empreiteiro;
- submissão ao Fiscal e decisão de aprovação/rejeição ou confirmação/rejeição;
- edição de rascunhos pelo autor/Empreiteiro designado;
- histórico de alterações do rascunho com snapshot anterior e novo;
- relatório PDF de medição e relatório PDF de execução reportada;
- comparação de quantidades contratadas, medidas aprovadas e execução confirmada.

A consulta ao histórico de migrations da Supabase de produção em 17-12-2026 confirmou as operações de edição de rascunhos (`works_edit_measurement_execution_drafts`), os papéis profissionais (`works_measurement_execution_core_roles`) e a autorização por workspace (`works_measurement_workspace_authorization`). A presença destas migrations confirma a instalação da estrutura e RPCs, mas não substitui a validação autenticada dos percursos na aplicação publicada.

## Perguntas e respostas propostas

### Qual é a diferença entre medição física e execução reportada?
A medição física regista quantidades medidas no local e fica sujeita à decisão do Fiscal. A execução reportada regista as quantidades comunicadas pelo Empreiteiro e fica sujeita à confirmação do Fiscal. São registos separados e nenhum deles equivale, por si só, a factura, certificação ou pagamento.

### Quem pode criar uma medição ou registar execução?
O percurso exige uma versão contratual aprovada e o perfil profissional de Empreiteiro associado à obra, além de permissão de escrita no workspace. A decisão cabe ao Fiscal designado e autorizado como aprovador da obra.

### Posso editar uma medição ou execução depois de a guardar?
O próprio Empreiteiro designado, com permissão de escrita na obra, pode editar apenas o seu registo enquanto estiver em «rascunho». Depois de submetido, aprovado, confirmado ou rejeitado, o registo deixa de estar disponível para edição por este percurso. Cada edição do rascunho acrescenta um evento de histórico com os dados anteriores e novos. Um registo rejeitado permanece no histórico; o período pode ser usado por um novo registo corrigido.

### Como obtenho o relatório de execução reportada?
No registo de execução reportada, escolha «Relatório / PDF». O relatório distingue a quantidade comunicada pelo Empreiteiro da execução confirmada pelo Fiscal. Se o registo ainda não estiver confirmado, o relatório assinala esse estado. A cópia PDF é obtida através de «Imprimir / Guardar PDF».

### O que mostra o controlo de desvios?
Compara, por linha da versão contratual seleccionada, a quantidade contratada, a medição aprovada e a execução confirmada. Os acumulados não incluem medições pendentes/rejeitadas nem execuções não confirmadas. Os valores monetários são indicativos e não representam facturação, certificação ou pagamento.

## Limitações e condições de publicação

- O histórico remoto de migrations confirma a aplicação das operações de edição de rascunhos; falta validar o comportamento com sessões autenticadas reais.
- A validação autenticada em browser/mobile com Empreiteiro, Fiscal, viewer e workspace diferente continua pendente.
- O fluxo de trabalhos adicionais/a menos associados a uma versão contratual ainda precisa de ser fechado, incluindo evidência documental.
- Não publicar as instruções acima até confirmar deployment, migração e permissões na aplicação publicada.
