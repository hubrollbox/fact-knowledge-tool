-- Consolidate overlapping Core FAQs while preserving legacy rows.
-- Use module + question as stable keys: FAQ UUIDs differ across environments.
BEGIN;

UPDATE public.fkt_support_faq
SET is_published = false
WHERE module = 'core'
  AND question IN (
    'Como crio uma conta ou inicio sessão no FKT?',
    'Como utilizo a pesquisa transversal?',
    'A pesquisa encontra texto dentro dos ficheiros PDF e documentos?',
    'Como mudo o módulo activo do meu workspace?'
  );

UPDATE public.fkt_support_faq
SET answer = 'Abra «Módulos» no menu da aplicação. Actualmente, apenas o FKT Works está aberto à activação normal. A mudança para outro módulo só é possível se esse módulo já estiver activo no workspace. Quando existir mais do que um módulo activo, seleccione o pretendido no selector de módulos; não é necessário criar outro workspace. A mudança mantém as permissões que lhe foram atribuídas nesse espaço de trabalho.'
WHERE module = 'core'
  AND question = 'Como escolho ou altero o módulo activo?';

COMMIT;
