BEGIN;

-- Public availability notice for the first FKT desktop evaluation builds.
INSERT INTO public.fkt_support_faq (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT
  'core',
  'Aplicações',
  'Que aplicações FKT posso instalar neste momento?',
  'O FKT Escritório tem builds temporárias de avaliação para Windows e Linux, compiladas em 27/12/2026. Ainda não foram validadas em computadores reais nem aprovadas como versões finais de produção. O instalador macOS ainda não está disponível nesta execução. O FKT Campo tem apenas uma APK debug/POC experimental, não destinada a produção nem à utilização com dados reais. As ligações de acesso encontram-se na página pública FKT, na secção Aplicações instaláveis. Os artefactos Desktop expiram em 26/01/2027 e a APK experimental Campo em 03/01/2027.',
  true,
  5,
  now()
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module = 'core'
    AND question = 'Que aplicações FKT posso instalar neste momento?'
);

INSERT INTO public.fkt_support_faq (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT
  'core',
  'Aplicações',
  'O FKT Escritório e o FKT Campo usam contas e dados diferentes?',
  'Não. O FKT Escritório (web e desktop) e o FKT Campo (Android) partilham a mesma conta, workspace, permissões, backend e dados. São experiências distintas da mesma plataforma. A versão inicial do Campo funciona online; não deve ser assumido funcionamento offline.',
  true,
  6,
  now()
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module = 'core'
    AND question = 'O FKT Escritório e o FKT Campo usam contas e dados diferentes?'
);

COMMIT;
