-- FKT Works: prepare FAQ for measurement and reported execution workflows.
-- Drafts only: do not publish before migration and authenticated workflow validation.
INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT 'works', v.category, v.question, v.answer, false, v.sort_order, NULL
FROM (VALUES
  ('Medições e execução', 'Qual é a diferença entre medição física e execução reportada?', 'A medição física regista quantidades medidas no local e fica sujeita à decisão do Fiscal. A execução reportada regista as quantidades comunicadas pelo Empreiteiro e fica sujeita à confirmação do Fiscal. São registos separados e nenhum deles equivale, por si só, a factura, certificação ou pagamento.', 700),
  ('Medições e execução', 'Quem pode criar uma medição ou registar execução?', 'O percurso exige uma versão contratual aprovada e o perfil profissional de Empreiteiro associado à obra, além de permissão de escrita no workspace. A decisão cabe ao Fiscal designado e autorizado como aprovador da obra.', 710),
  ('Medições e execução', 'Posso editar uma medição ou execução depois de a guardar?', 'O código permite editar apenas o rascunho criado pelo próprio Empreiteiro designado. Depois de submetido, aprovado, confirmado ou rejeitado, o registo deixa de estar disponível para edição por este percurso. Cada edição do rascunho acrescenta um evento de histórico com os dados anteriores e novos. A disponibilidade em produção depende da aplicação da migração correspondente.', 720),
  ('Relatórios', 'Como obtenho o relatório de execução reportada?', 'No registo de execução reportada, escolha «Relatório / PDF». O relatório distingue a quantidade comunicada pelo Empreiteiro da execução confirmada pelo Fiscal. Se o registo ainda não estiver confirmado, o relatório assinala esse estado. A cópia PDF é obtida através de «Imprimir / Guardar PDF».', 730),
  ('Medições e execução', 'O que mostra o controlo de desvios?', 'Compara, por linha da versão contratual seleccionada, a quantidade contratada, a medição aprovada e a execução confirmada. Os acumulados não incluem medições pendentes/rejeitadas nem execuções não confirmadas. Os valores monetários são indicativos e não representam facturação, certificação ou pagamento.', 740)
) AS v(category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq f
  WHERE f.module='works' AND f.question=v.question
);
