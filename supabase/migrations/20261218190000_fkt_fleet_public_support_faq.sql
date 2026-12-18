BEGIN;

-- Fleet can be selected in support requests and used to classify public FAQs.
ALTER TABLE public.fkt_support_faq
  DROP CONSTRAINT IF EXISTS fkt_support_faq_module_check;
ALTER TABLE public.fkt_support_faq
  ADD CONSTRAINT fkt_support_faq_module_check
  CHECK (module IN ('core','works','lex','vet','dev','inspect','perito','compliance','fleet'));

ALTER TABLE public.fkt_support_tickets
  DROP CONSTRAINT IF EXISTS fkt_support_tickets_module_check;
ALTER TABLE public.fkt_support_tickets
  ADD CONSTRAINT fkt_support_tickets_module_check
  CHECK (module IN ('core','works','lex','vet','dev','inspect','perito','compliance','fleet'));

INSERT INTO public.fkt_support_faq (module,category,question,answer,is_published,sort_order)
SELECT 'fleet','Âmbito','O que é o FKT Fleet?',
  'O FKT Fleet é um módulo de gestão integrada de frotas. Organiza activos, pessoas, afectações, contratos e informação operacional e económica no mesmo workspace FKT Core. O módulo encontra-se em fase de testes controlados. O acesso depende de activação pelo Administrador Global no workspace correspondente; não está disponível comercialmente.',
  true,10
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='fleet' AND question='O que é o FKT Fleet?'
);

INSERT INTO public.fkt_support_faq (module,category,question,answer,is_published,sort_order)
SELECT 'fleet','Integrações','Posso importar relatórios da Uber e da Bolt?',
  'A integração está a ser preparada com base em relatórios exportados pelos portais de frota. Os formatos concretos têm de ser validados com amostras legítimas antes de disponibilizar importações. Não anunciamos sincronização automática nem acesso por API nesta fase.',
  true,20
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='fleet' AND question='Posso importar relatórios da Uber e da Bolt?'
);

INSERT INTO public.fkt_support_faq (module,category,question,answer,is_published,sort_order)
SELECT 'fleet','Gestão económica','O FKT Fleet calcula automaticamente o lucro?',
  'Não deve ser interpretado como contabilidade certificada nem apresentar lucro líquido sem bases completas. Os componentes económicos, custos, pagamentos e apuramentos serão separados e sujeitos a revisão humana.',
  true,30
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='fleet' AND question='O FKT Fleet calcula automaticamente o lucro?'
);

INSERT INTO public.fkt_support_faq (module,category,question,answer,is_published,sort_order)
SELECT 'fleet','Disponibilidade','O FKT Fleet já está disponível?',
  'O FKT Fleet encontra-se em fase de testes controlados, com acesso mediante activação pelo Administrador Global. A disponibilidade comercial ainda não foi anunciada.',
  true,40
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='fleet' AND question='O FKT Fleet já está disponível?'
);

COMMIT;
