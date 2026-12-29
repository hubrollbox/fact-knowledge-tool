BEGIN;

-- FAQ de navegação e criação global: manter em rascunho até validação visual
-- do percurso na versão publicada. A existência desta migration não publica
-- nem comprova a disponibilização destas respostas.

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT
  'core',
  'Navegação',
  'Onde encontro as Tarefas no FKT?',
  'As Tarefas estão agrupadas na família Agenda do menu lateral. Expanda Agenda e seleccione Tarefas. Em telemóvel, abra «Mais» para aceder às restantes áreas da plataforma. A disponibilidade continua sujeita ao acesso atribuído à sua conta.',
  false,
  20,
  NULL
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module = 'core'
    AND question = 'Onde encontro as Tarefas no FKT?'
);

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT
  'core',
  'Navegação',
  'O que posso criar através da opção «Criar»?',
  'A opção global «Criar» reúne operações gerais do FKT Core e acrescenta operações dos módulos activos no workspace. As opções especializadas só aparecem quando o módulo correspondente está activo. A execução de cada operação continua sujeita às permissões do utilizador.',
  false,
  21,
  NULL
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module = 'core'
    AND question = 'O que posso criar através da opção «Criar»?'
);

INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT
  'core',
  'Navegação',
  'Porque não aparece uma opção de criação de um módulo?',
  'As opções de criação especializadas são apresentadas de acordo com os módulos activos no workspace. A possibilidade de executar a operação depende também das permissões atribuídas ao utilizador. Confirme a activação do módulo e os acessos da sua conta.',
  false,
  22,
  NULL
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module = 'core'
    AND question = 'Porque não aparece uma opção de criação de um módulo?'
);

COMMIT;
