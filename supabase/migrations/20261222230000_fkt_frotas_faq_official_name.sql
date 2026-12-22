-- Restore the approved Portuguese public name for the FKT Fleet module.
-- Internal slug and database identifiers remain unchanged.
-- Keep review timestamps unset until the published UI is checked end-to-end.
BEGIN;

UPDATE public.fkt_support_faq
SET question = replace(question, 'FKT Fleet', 'FKT Frotas'),
    answer = replace(answer, 'FKT Fleet', 'FKT Frotas'),
    updated_at = now()
WHERE module = 'fleet'
  AND (question LIKE '%FKT Fleet%' OR answer LIKE '%FKT Fleet%');

UPDATE public.fkt_support_faq
SET answer = 'O FKT Frotas é um módulo especializado em preparação para testes controlados. A implementação existente contempla gestão de activos, pessoas, afectações, contratos e versões, eventos operacionais, importação e exportação CSV e manutenção planeada com alertas por data e odómetro. A utilização num workspace real depende da validação funcional e das migrações aplicáveis, bem como de activação expressa pelo Administrador Global. Não está disponível para contratação nem activação pública.',
    updated_at = now()
WHERE module = 'fleet'
  AND question = 'O que é o FKT Frotas?';

UPDATE public.fkt_support_faq
SET answer = 'O FKT Frotas não está disponível para utilização geral, contratação ou activação pública. A implementação encontra-se em preparação para testes controlados. Qualquer acesso de piloto depende de autorização e activação expressas pelo Administrador Global no workspace correspondente.',
    updated_at = now()
WHERE module = 'fleet'
  AND question = 'O FKT Frotas já está disponível?';

-- Deliberately do not set reviewed_at: publication is not proof of UI validation.
COMMIT;
