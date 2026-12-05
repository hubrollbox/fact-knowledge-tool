-- Align the public Core FAQ with the current Base de Conhecimento interface.
-- Preserve publication state and reviewed_at: this is a wording correction, not a review stamp.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Na Base de Conhecimento, escreva uma palavra ou expressão no campo «O que procura?». A pesquisa abrange as perguntas, respostas, categorias e nomes dos módulos. Também pode seleccionar uma área no filtro «Filtrar por módulo». Os artigos não são apresentados por defeito: surgem depois de efectuar uma pesquisa ou seleccionar um módulo.'
WHERE module = 'core'
  AND question = 'Como encontro uma resposta na Base de Conhecimento?'
  AND is_published = true;

UPDATE public.fkt_support_faq
SET answer = 'Use o filtro «Filtrar por módulo» para limitar os artigos a uma área. Depois de seleccionar um módulo, pode escolher um dos assuntos apresentados para restringir os resultados. Também pode escrever uma palavra ou expressão no campo de pesquisa para procurar em toda a Base de Conhecimento. Para limpar a pesquisa e os filtros e regressar ao início, escolha «Ver toda a base».'
WHERE module = 'core'
  AND question = 'Como filtro as perguntas por módulo ou categoria?'
  AND is_published = true;

COMMIT;
