# FKT Works — FAQ de preparação: medições e execução

**Estado:** rascunho interno. As migrations estão presentes no histórico da Supabase de produção; não publicar os passos operacionais até à validação autenticada na aplicação publicada.

## Estado confirmado no código

O módulo inclui:
- registo de medições físicas por período e versão contratual aprovada;
- registo separado de execução reportada;
- submissão pelo autor e decisão pelo aprovador explicitamente designado para a obra;
- criação e edição de rascunhos por utilizadores com permissão de escrita no workspace, limitada ao próprio autor;
- histórico de alterações do rascunho com snapshot anterior e novo;
- relatório PDF de medição e relatório PDF de execução reportada;
- separação entre medições físicas e execução reportada; a reconciliação e o controlo de desvios ainda não estão disponíveis.

A autorização actual não depende dos antigos perfis profissionais «Empreiteiro» e «Fiscal»: criar exige permissão de escrita; submeter exige que o utilizador seja o autor do rascunho; decidir exige que seja o aprovador designado e tenha permissão de escrita. O perfil «Empreiteiro» continua a ter um âmbito separado na gestão de custos internos dos orçamentos. A presença das migrations no histórico de produção confirma a instalação da estrutura e RPCs, mas não substitui a validação autenticada dos percursos na aplicação publicada.

## Perguntas e respostas propostas

### Qual é a diferença entre medição física e execução reportada?
A medição física regista quantidades medidas no local e fica sujeita à decisão do aprovador designado. A execução reportada regista as quantidades comunicadas pelo utilizador que a cria e fica sujeita à confirmação do mesmo aprovador. São registos separados e nenhum deles equivale, por si só, a factura, certificação ou pagamento.

### Quem pode criar uma medição ou registar execução?
Qualquer membro autenticado com permissão de escrita no workspace pode criar o registo, desde que seleccione uma versão contratual aprovada. O autor do rascunho é o único que o pode submeter. A decisão cabe ao membro designado como aprovador da obra, desde que também tenha permissão de escrita. Estes controlos não dependem dos antigos perfis «Empreiteiro» e «Fiscal».

### Posso editar uma medição ou execução depois de a guardar?
O autor do registo pode editar apenas o seu próprio registo enquanto estiver em «rascunho» e mantiver permissão de escrita no workspace. Depois de submetido, aprovado, confirmado ou rejeitado, o registo deixa de estar disponível para edição por este percurso. Cada edição do rascunho acrescenta um evento de histórico com os dados anteriores e os novos. Um registo rejeitado permanece no histórico; o período pode ser usado por um novo registo corrigido.

### Como obtenho o relatório de execução reportada?
No registo de execução reportada, escolha «Relatório / PDF». O relatório distingue a quantidade comunicada da execução confirmada pelo aprovador. Se o registo ainda não estiver confirmado, o relatório assinala esse estado. A cópia PDF é obtida através de «Imprimir / Guardar PDF».

### O que mostra o controlo de desvios?
A reconciliação e o controlo de desvios entre medições físicas e execução reportada não estão disponíveis nesta versão. Os dois tipos de registo mantêm-se separados; não existe ainda um total físico reconciliado validado. Não interprete estes registos como facturação, certificação ou pagamento.

## Limitações e condições de publicação

- O histórico remoto de migrations confirma a aplicação das operações de edição de rascunhos e da autorização por workspace; falta validar o comportamento com sessões autenticadas reais.
- A validação autenticada em browser/mobile com autor, aprovador, utilizador sem escrita e workspace diferente continua pendente.
- O fluxo de trabalhos adicionais/a menos associados a uma versão contratual ainda precisa de ser fechado, incluindo evidência documental.
- Não publicar as instruções acima até confirmar deployment, migração e permissões na aplicação publicada.
