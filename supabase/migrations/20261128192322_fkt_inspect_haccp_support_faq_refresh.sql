-- Refresh FKT Inspect support FAQs to reflect the approved full digital HACCP scope.
-- All operational capabilities remain planned until implemented, tested and released.
WITH faq_data(category, question, answer, sort_order) AS (
  VALUES
  ('Estado do módulo', 'O FKT Inspect já está disponível?', 'Não. O FKT Inspect está em desenvolvimento e ainda não pode ser activado nem utilizado em produção. A página descreve o âmbito previsto, não funcionalidades já disponíveis.', 10),
  ('Âmbito', 'Qual é a primeira área de aplicação?', 'A primeira aplicação está orientada para restaurantes e estabelecimentos de preparação de alimentos. A expansão para outros sectores exige análise e validação próprias.', 20),
  ('Utilizadores', 'A quem se destina o FKT Inspect?', 'O produto entra pela realidade operacional dos restaurantes e dos seus responsáveis. A arquitectura também contempla consultores e profissionais que acompanham vários clientes e estabelecimentos.', 30),
  ('HACCP diário', 'Que trabalho pretende apoiar?', 'O âmbito previsto é a gestão digital diária do HACCP: plano e procedimentos, equipamentos, temperaturas, higienização, recepção de mercadorias, lotes e rastreabilidade, validades, óleos alimentares, desvios, acções correctivas, auditorias, documentação e relatórios. Estas capacidades ainda não estão disponíveis para utilização.', 40),
  ('HACCP e responsabilidade', 'O FKT Inspect substitui um plano HACCP ou um profissional competente?', 'Não. A ferramenta pretende apoiar a execução, o registo e o acompanhamento do sistema definido para cada estabelecimento. Não substitui a responsabilidade do operador alimentar nem o trabalho do profissional competente que concebe, implementa ou revê o HACCP.', 50),
  ('Conformidade', 'O módulo determina automaticamente se um estabelecimento cumpre a lei?', 'Não. O FKT Inspect não garante conformidade legal automática. A avaliação de perigos, os procedimentos, os limites e a frequência dos controlos têm de ser adequados ao estabelecimento e validados por profissionais competentes.', 60),
  ('Carteira', 'É possível gerir vários clientes e estabelecimentos?', 'A arquitectura prevê uma carteira de clientes e estabelecimentos para consultores e organizações com várias unidades. A gestão e os fluxos operacionais completos ainda não estão disponíveis para utilização.', 70),
  ('Temperaturas', 'Como são definidos os limites de temperatura?', 'Os limites e a frequência dos registos devem resultar da avaliação de perigos, do plano HACCP e das regras aplicáveis ao produto, processo e equipamento. Não será imposto um limite universal sem fundamento técnico.', 80),
  ('Higienização', 'O FKT Inspect vai incluir registos de limpeza e higienização?', 'Sim, faz parte do âmbito previsto: planos por zona e tarefa, frequência, produtos utilizados e confirmação de execução. O fluxo ainda está em desenvolvimento.', 90),
  ('Recepção e rastreabilidade', 'Vai ser possível registar a recepção de mercadorias e os lotes?', 'Esse é um dos fluxos previstos. O registo deverá permitir associar fornecedor, produto, lote, validade e controlos efectuados na recepção, apoiando a rastreabilidade. Ainda não está disponível.', 100),
  ('Validades', 'O módulo vai acompanhar validades e produtos preparados?', 'O âmbito previsto inclui acompanhar produtos abertos ou preparados, datas relevantes e identificação. A implementação ainda não está disponível.', 110),
  ('Acções correctivas', 'Como serão acompanhados os desvios e as acções correctivas?', 'A concepção prevê ligar cada desvio ao registo de origem, à medida tomada, ao responsável, ao prazo e à verificação posterior. Este fluxo ainda não está disponível.', 120)
)
UPDATE public.fkt_support_faq f
SET category = d.category, answer = d.answer, is_published = true,
    sort_order = d.sort_order, reviewed_at = now()
FROM faq_data d
WHERE f.module = 'inspect' AND f.question = d.question;

WITH faq_data(category, question, answer, sort_order) AS (
  VALUES
  ('Estado do módulo', 'O FKT Inspect já está disponível?', 'Não. O FKT Inspect está em desenvolvimento e ainda não pode ser activado nem utilizado em produção. A página descreve o âmbito previsto, não funcionalidades já disponíveis.', 10),
  ('Âmbito', 'Qual é a primeira área de aplicação?', 'A primeira aplicação está orientada para restaurantes e estabelecimentos de preparação de alimentos. A expansão para outros sectores exige análise e validação próprias.', 20),
  ('Utilizadores', 'A quem se destina o FKT Inspect?', 'O produto entra pela realidade operacional dos restaurantes e dos seus responsáveis. A arquitectura também contempla consultores e profissionais que acompanham vários clientes e estabelecimentos.', 30),
  ('HACCP diário', 'Que trabalho pretende apoiar?', 'O âmbito previsto é a gestão digital diária do HACCP: plano e procedimentos, equipamentos, temperaturas, higienização, recepção de mercadorias, lotes e rastreabilidade, validades, óleos alimentares, desvios, acções correctivas, auditorias, documentação e relatórios. Estas capacidades ainda não estão disponíveis para utilização.', 40),
  ('HACCP e responsabilidade', 'O FKT Inspect substitui um plano HACCP ou um profissional competente?', 'Não. A ferramenta pretende apoiar a execução, o registo e o acompanhamento do sistema definido para cada estabelecimento. Não substitui a responsabilidade do operador alimentar nem o trabalho do profissional competente que concebe, implementa ou revê o HACCP.', 50),
  ('Conformidade', 'O módulo determina automaticamente se um estabelecimento cumpre a lei?', 'Não. O FKT Inspect não garante conformidade legal automática. A avaliação de perigos, os procedimentos, os limites e a frequência dos controlos têm de ser adequados ao estabelecimento e validados por profissionais competentes.', 60),
  ('Carteira', 'É possível gerir vários clientes e estabelecimentos?', 'A arquitectura prevê uma carteira de clientes e estabelecimentos para consultores e organizações com várias unidades. A gestão e os fluxos operacionais completos ainda não estão disponíveis para utilização.', 70),
  ('Temperaturas', 'Como são definidos os limites de temperatura?', 'Os limites e a frequência dos registos devem resultar da avaliação de perigos, do plano HACCP e das regras aplicáveis ao produto, processo e equipamento. Não será imposto um limite universal sem fundamento técnico.', 80),
  ('Higienização', 'O FKT Inspect vai incluir registos de limpeza e higienização?', 'Sim, faz parte do âmbito previsto: planos por zona e tarefa, frequência, produtos utilizados e confirmação de execução. O fluxo ainda está em desenvolvimento.', 90),
  ('Recepção e rastreabilidade', 'Vai ser possível registar a recepção de mercadorias e os lotes?', 'Esse é um dos fluxos previstos. O registo deverá permitir associar fornecedor, produto, lote, validade e controlos efectuados na recepção, apoiando a rastreabilidade. Ainda não está disponível.', 100),
  ('Validades', 'O módulo vai acompanhar validades e produtos preparados?', 'O âmbito previsto inclui acompanhar produtos abertos ou preparados, datas relevantes e identificação. A implementação ainda não está disponível.', 110),
  ('Acções correctivas', 'Como serão acompanhados os desvios e as acções correctivas?', 'A concepção prevê ligar cada desvio ao registo de origem, à medida tomada, ao responsável, ao prazo e à verificação posterior. Este fluxo ainda não está disponível.', 120)
)
INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT 'inspect', d.category, d.question, d.answer, true, d.sort_order, now()
FROM faq_data d
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq f
  WHERE f.module = 'inspect' AND f.question = d.question
);

-- Retire the older, narrower wording now superseded by the full HACCP scope.
UPDATE public.fkt_support_faq
SET is_published = false, reviewed_at = now()
WHERE module = 'inspect'
  AND question = 'O FKT Inspect substitui um plano HACCP ou uma auditoria oficial?';
