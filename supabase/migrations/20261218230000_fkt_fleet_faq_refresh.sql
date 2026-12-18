BEGIN;

-- Keep the Fleet support knowledge base aligned with the current controlled-test scope.
UPDATE public.fkt_support_faq
SET answer = 'O FKT Fleet está em preparação para testes controlados. A implementação no repositório inclui gestão de activos, pessoas, afectações, contratos e versões, eventos operacionais, importação/exportação CSV e manutenção planeada com alertas por data e odómetro. A utilização num workspace real depende da aplicação e validação das migrações necessárias e da activação pelo Administrador Global. O módulo ainda não está disponível para contratação nem activação pública.',
    reviewed_at = NULL
WHERE module = 'fleet'
  AND question = 'O que é o FKT Fleet?';

UPDATE public.fkt_support_faq
SET answer = 'O FKT Fleet está em preparação para testes controlados. A utilização depende da validação do ambiente e da activação pelo Administrador Global; não está disponível para contratação nem activação pública.',
    reviewed_at = NULL
WHERE module = 'fleet'
  AND question = 'O FKT Fleet já está disponível?';

UPDATE public.fkt_support_faq
SET answer = 'A implementação inclui importação CSV de activos, pessoas, afectações, contratos e eventos operacionais. Ainda não existe um formato de importação validado especificamente para relatórios Uber ou Bolt, nem sincronização automática ou ligação directa por API. Utilize apenas os modelos CSV disponibilizados e confirme a pré-visualização e os registos rejeitados antes de importar. Os exemplos são fictícios e destinam-se apenas a ambientes de demonstração isolados.',
    reviewed_at = NULL
WHERE module = 'fleet'
  AND question = 'Posso importar relatórios da Uber e da Bolt?';

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT 'fleet', v.category, v.question, v.answer, true, v.sort_order, NULL
FROM (VALUES
  ('Operação', 'Que informação posso gerir no FKT Fleet?', 'A implementação inclui activos, pessoas, afectações temporais, contratos e versões contratuais, eventos operacionais e fontes de dados. A disponibilidade efectiva depende da preparação e validação do ambiente de testes.', 50),
  ('Manutenção', 'Como funcionam os alertas de manutenção?', 'Os planos podem ser definidos por data, odómetro ou ambos. Os alertas por odómetro utilizam a leitura mais recente registada no histórico de eventos do activo; não estimam quilometragem futura.', 60),
  ('Eventos', 'Que eventos posso registar?', 'O histórico suporta manutenção, avarias, inspecções, abastecimentos, sinistros, limpeza e outros eventos. Os registos são preservados no histórico e não podem ser editados ou eliminados nesta versão.', 70),
  ('Economia operacional', 'O custo dos eventos é visível a todos os utilizadores?', 'Não. A consulta de custos depende das permissões económicas atribuídas no workspace. O registo de custos não constitui contabilidade certificada nem permite, por si só, determinar lucro líquido.', 80),
  ('Limitações', 'O Fleet tem GPS ou sincronização automática com plataformas?', 'Não. O FKT Fleet não disponibiliza rastreamento GPS, despacho, pagamentos automáticos nem sincronização automática com Uber, Bolt ou outras plataformas. Não deve ser interpretado como sistema de contabilidade certificada.', 90)
) AS v(category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq f
  WHERE f.module = 'fleet' AND f.question = v.question
);

COMMIT;
