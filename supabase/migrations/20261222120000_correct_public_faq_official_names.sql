-- Corrige a nomenclatura pública das FAQ para as designações oficiais em português.
-- Os identificadores internos dos módulos (fleet e lex) mantêm-se inalterados.
BEGIN;

UPDATE public.fkt_support_faq
SET question = replace(question, 'FKT Fleet', 'FKT Frotas'),
    answer = replace(answer, 'FKT Fleet', 'FKT Frotas'),
    updated_at = now()
WHERE module = 'fleet'
  AND (question LIKE '%FKT Fleet%' OR answer LIKE '%FKT Fleet%');

UPDATE public.fkt_support_faq
SET answer = 'O FKT Frotas é um módulo especializado em preparação, pensado para organizar activos, pessoas, afectações, contratos, eventos operacionais e manutenção. Ainda não está disponível para utilização, contratação ou pedido de activação. A informação publicada descreve o âmbito previsto, não funcionalidades operacionais.',
    updated_at = now()
WHERE module = 'fleet'
  AND question = 'O que é o FKT Frotas?';

UPDATE public.fkt_support_faq
SET answer = 'O FKT Frotas está em preparação. Não está disponível para utilização, contratação ou pedido de activação. A disponibilidade será anunciada quando o módulo cumprir os critérios aplicáveis.',
    updated_at = now()
WHERE module = 'fleet'
  AND question = 'O FKT Frotas já está disponível?';

UPDATE public.fkt_support_faq
SET question = replace(question, 'FKT Lex', 'FKT Jurídico'),
    answer = replace(answer, 'FKT Lex', 'FKT Jurídico'),
    updated_at = now()
WHERE module = 'lex'
  AND (question LIKE '%FKT Lex%' OR answer LIKE '%FKT Lex%');

COMMIT;
