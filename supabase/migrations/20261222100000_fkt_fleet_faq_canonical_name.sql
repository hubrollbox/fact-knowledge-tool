-- Canonicalise FKT Fleet support content.
-- The public module name is FKT Fleet; "FKT Frotas" is legacy wording.
-- Keep review timestamps unset until the published UI is checked end-to-end.
BEGIN;

UPDATE public.fkt_support_faq
SET question = replace(question, 'FKT Frotas', 'FKT Fleet'),
    answer = replace(answer, 'FKT Frotas', 'FKT Fleet'),
    updated_at = now()
WHERE module = 'fleet'
  AND (question LIKE '%FKT Frotas%' OR answer LIKE '%FKT Frotas%');

UPDATE public.fkt_support_faq
SET answer = 'O FKT Fleet é um módulo especializado em preparação para testes controlados. A implementação existente contempla gestão de activos, pessoas, afectações, contratos e versões, eventos operacionais, importação e exportação CSV e manutenção planeada com alertas por data e odómetro. A utilização num workspace real depende da validação funcional e das migrações aplicáveis, bem como de activação expressa pelo Administrador Global. Não está disponível para contratação nem activação pública.',
    updated_at = now()
WHERE module = 'fleet'
  AND question = 'O que é o FKT Fleet?';

UPDATE public.fkt_support_faq
SET answer = 'O FKT Fleet não está disponível para utilização geral, contratação ou activação pública. A implementação encontra-se em preparação para testes controlados. Qualquer acesso de piloto depende de autorização e activação expressas pelo Administrador Global no workspace correspondente.',
    updated_at = now()
WHERE module = 'fleet'
  AND question = 'O FKT Fleet já está disponível?';

-- Deliberately do not set reviewed_at: publication is not proof of UI validation.
COMMIT;
