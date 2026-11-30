-- FKT Dev: practical guidance verified against the current project and ADR screens.
-- The ADR entry may already exist from the earlier platform FAQ seed.
-- Update it by its stable key instead of letting NOT EXISTS leave stale unpublished content.
UPDATE public.fkt_support_faq
SET answer = 'Abra um projecto no FKT Dev, entre em «ADRs» e escolha «Novo ADR». Indique um título e registe o contexto, problema, alternativas, análise e decisão. Termine em «Guardar ADR». Só o título é obrigatório. O registo é criado com o estado «proposto» e fica associado ao projecto.',
    is_published = true,
    reviewed_at = now()
WHERE module = 'dev'
  AND question = 'Como registo uma decisão de arquitectura (ADR)?';

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT v.module, v.category, v.question, v.answer, true, v.sort_order, now()
FROM (VALUES
  ('dev', 'Projectos', 'Como registo um projecto no FKT Dev?', 'No FKT Dev, escolha «Novo projecto». O nome é obrigatório. Pode acrescentar descrição, URL do repositório, URL da documentação, URL de deploy, versão actual e stack tecnológica (separada por vírgulas). Os campos de URL, quando preenchidos, têm de começar por http:// ou https://. Carregue em «Criar» para guardar o projecto e abrir a respectiva ficha.', 330),
  ('dev', 'Projectos', 'Que informação encontro na ficha de um projecto?', 'Abra um projecto a partir do painel FKT Dev. A ficha apresenta o estado e a versão actual, quando definidos, e permite consultar os dados do projecto, incluindo repositório, documentação, deploy e stack tecnológica. Os separadores «Issues» e «ADRs» mostram, respectivamente, os registos de issues associados e as decisões de arquitectura do projecto.', 340),
  ('dev', 'Issues', 'Como consulto e filtro as issues de um projecto?', 'Na ficha do projecto, abra o separador «Issues». Pode filtrar os registos por tipo (bug, funcionalidade, decisão, discussão ou outro), prioridade (crítica, alta, média ou baixa) e estado (aberto, em progresso, resolvido ou fechado). Os filtros actuam sobre os registos associados ao projecto. A página actual permite consultar e filtrar; não apresenta um formulário para criar novas issues.', 350),
  ('dev', 'Decisões de arquitectura', 'Como registo uma decisão de arquitectura (ADR)?', 'Na ficha do projecto, abra «ADRs» e escolha «Novo ADR». Indique um título e registe, sempre que aplicável, o contexto, o problema, as alternativas consideradas, a análise dos compromissos e a decisão tomada. Só o título é obrigatório no formulário. Carregue em «Guardar ADR». O registo é criado com o estado «proposto» e fica associado ao projecto.', 360),
  ('dev', 'Decisões de arquitectura', 'O que devo escrever nas secções de um ADR?', 'Use «Contexto» para descrever a situação técnica relevante; «Problema» para explicar a decisão necessária e porquê; «Alternativas» para registar as opções consideradas, incluindo as rejeitadas; «Análise» para comparar vantagens e custos de cada opção; e «Decisão» para documentar a escolha e a respectiva justificação. Registar o raciocínio permite compreender mais tarde porque foi tomada a decisão.', 370)
) AS v(module, category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq existing
  WHERE existing.module = v.module
    AND existing.question = v.question
);
