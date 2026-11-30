-- FKT Lex: workflow guidance verified against the current legal module screens.
-- The initial process FAQ already exists in production but is unpublished.
-- Refresh by the exact key so the migration does not silently skip it.
UPDATE public.fkt_support_faq
SET answer = 'No módulo FKT Lex, abra «Processos» e escolha «Novo processo». Indique o título; os restantes dados apresentados, como referência, número do processo, tipo e tribunal, podem ser preenchidos conforme a informação disponível. Depois de criar, abre a ficha do processo, onde pode organizar os elementos jurídicos.',
    is_published = true,
    reviewed_at = now()
WHERE module = 'lex'
  AND question = 'Como crio um processo no FKT Lex?';

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT v.module, v.category, v.question, v.answer, true, v.sort_order, now()
FROM (VALUES
  ('lex', 'Processos', 'Como crio um processo no FKT Lex?', 'No módulo FKT Lex, abra «Processos» e escolha «Novo processo». Indique o título; os restantes dados apresentados, como referência, número do processo, tipo e tribunal, podem ser preenchidos conforme a informação disponível. Depois de criar, abre a ficha do processo, onde pode organizar os elementos jurídicos.', 230),
  ('lex', 'FIRAC', 'Como organizo os factos de um processo?', 'Na ficha do processo, abra «Factos» e escolha «Registar facto». Registe cada acontecimento separadamente, indicando descrição, estado de validação, data, origem e notas. Pode associar intervenientes e documentos como evidência. Os estados disponíveis distinguem factos por confirmar, confirmados, contestados e não provados; o registo não decide por si a força probatória.', 240),
  ('lex', 'FIRAC', 'Como estruturo as questões jurídicas e ligo fontes?', 'No separador «Questões», escolha «Nova questão» e indique título, pergunta e ordem. Em cada questão pode associar factos já registados e fontes jurídicas. A aplicação da questão permite registar o raciocínio, argumentos favoráveis e contrários, pressupostos e lacunas, ligando os factos e fontes considerados. As fontes são associadas às questões e, a partir daí, às aplicações.', 250),
  ('lex', 'Conclusões', 'Como guardo e revejo uma conclusão FIRAC?', 'No separador «Conclusões», crie uma nova conclusão e escreva o texto. Pode associá-la a uma questão e à aplicação que a fundamenta. A conclusão é criada como rascunho. A submissão para revisão, a aprovação e as versões seguintes ficam registadas no histórico; consulte o histórico transversal para acompanhar os eventos.', 260),
  ('lex', 'Relatórios e prazos', 'Como obtenho um relatório FIRAC em PDF?', 'Na ficha do processo, escolha «Relatório PDF». O relatório pode ser consolidado para o processo ou aberto para uma questão específica. Na página do relatório, escolha «Imprimir / Guardar PDF» e, na janela de impressão do navegador, seleccione guardar como PDF. Se os dados necessários não puderem ser carregados, o sistema não gera um relatório parcial.', 270)
) AS v(module, category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq existing
  WHERE existing.module = v.module
    AND existing.question = v.question
);
