-- Seed FKT Perito support FAQ as drafts only.
-- Do not publish operational instructions before authenticated end-to-end validation.
INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT 'perito', v.category, v.question, v.answer, false, v.sort_order, NULL
FROM (VALUES
  ('Estado do módulo', 'O FKT Perito já está disponível?', 'Não. O FKT Perito continua em preparação. Os fluxos existentes no repositório ainda não foram validados integralmente na aplicação publicada nem disponibilizados para utilização geral.', 800),
  ('Âmbito', 'Que informação pretende organizar?', 'O âmbito inclui processos, imóveis, intervenientes, vistorias por zonas, observações factuais, fotografias, documentos, medições, análise, conclusões, recomendações e versões de relatórios. A presença destas áreas no código não significa que estejam disponíveis para utilização.', 810),
  ('Observações e análise', 'O sistema determina automaticamente a causa de uma anomalia?', 'Não. Deve manter separadas a observação factual, a evidência, a hipótese de causa, a análise e a conclusão assumida pelo técnico. Uma hipótese não pode ser apresentada como facto confirmado.', 820),
  ('Rectificações e adendas', 'Como são tratadas rectificações e adendas?', 'A decisão de produto é suportar ambas sem alterar o registo original. A rectificação referencia o registo corrigido, exige motivo e mantém o original consultável. A adenda acrescenta informação ao registo anterior sem o invalidar. O percurso ainda não está implementado nem validado.', 830),
  ('Relatórios', 'O FKT Perito permite emitir relatórios PDF ou assinar electronicamente?', 'O código integrado contempla a preparação, revisão e emissão de snapshots/versionamentos de relatórios. Não foi confirmado um PDF técnico paginado nem assinatura electrónica. Não anunciar essas capacidades como disponíveis.', 840),
  ('Limites', 'O FKT Perito faz avaliações do valor de mercado?', 'Não faz parte do âmbito inicial. A vistoria técnica ao estado de um imóvel é distinta da avaliação formal do seu valor de mercado.', 850),
  ('Responsabilidade', 'O FKT Perito substitui o técnico ou certifica relatórios?', 'Não. A plataforma organiza informação e evidência. A competência, a análise, as conclusões, a assinatura e a responsabilidade profissional pertencem ao técnico responsável.', 860)
) AS v(category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.fkt_support_faq f
  WHERE f.module = 'perito' AND f.question = v.question
);
