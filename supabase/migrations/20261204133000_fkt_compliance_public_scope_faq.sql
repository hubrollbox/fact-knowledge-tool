-- Publish a small, non-operational FAQ set for FKT Compliance.
-- These entries describe product scope and limitations only; they are not legal guidance.
-- The module remains unavailable and this migration does not activate it.
BEGIN;

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT v.module, v.category, v.question, v.answer, true, v.sort_order, now()
FROM (VALUES
  ('compliance', 'Conhecer o módulo', 'O que é o FKT Compliance?', 'O FKT Compliance é um módulo do FKT concebido para ajudar uma organização a estruturar informação sobre requisitos, controlos internos, evidências, avaliações humanas, decisões e acções de acompanhamento. O módulo encontra-se em preparação e ainda não está disponível para utilização.', 10),
  ('compliance', 'Público', 'A quem se destina o FKT Compliance?', 'O âmbito inicial do produto está orientado para micro, pequenas e médias empresas em Portugal e para profissionais que apoiem uma organização em matérias de privacidade e protecção de dados. Esta definição descreve o público-alvo previsto; não significa que o módulo esteja disponível ou que seja adequado a todas as situações.', 20),
  ('compliance', 'Âmbito', 'Que legislação está no âmbito inicial do FKT Compliance?', 'O âmbito inicial definido para o módulo está limitado ao Regulamento (UE) 2016/679 — Regulamento Geral sobre a Protecção de Dados (RGPD) — e à Lei n.º 58/2019. Esta indicação descreve o âmbito do produto e não constitui interpretação da legislação nem aconselhamento para um caso concreto.', 30),
  ('compliance', 'Limites e responsabilidade', 'O FKT Compliance garante que uma organização cumpre o RGPD?', 'Não. O FKT Compliance não certifica, não emite selos e não garante o cumprimento da legislação. A ferramenta destina-se a apoiar a organização e os profissionais responsáveis na estruturação de informação e acompanhamento. A avaliação e as decisões permanecem sob responsabilidade das pessoas e da organização.', 40),
  ('compliance', 'Estado do módulo', 'O FKT Compliance já está disponível?', 'Ainda não. O FKT Compliance encontra-se em preparação documental e técnica e não está disponível para activação ou utilização geral. A informação desta página descreve o âmbito previsto, não funcionalidades operacionais já disponíveis.', 50)
) AS v(module, category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.fkt_support_faq existing
  WHERE existing.module = v.module
    AND existing.question = v.question
);

COMMIT;
