-- Consolidate duplicate public module-availability FAQs and correct a typo.
-- Match stable module/question keys because UUIDs differ across environments.
BEGIN;

UPDATE public.fkt_support_faq
SET is_published = false
WHERE (module = 'inspect' AND question = 'O FKT Inspect já está disponível?')
   OR (module = 'lex' AND question = 'O FKT Lex já está disponível?')
   OR (module = 'vet' AND question = 'O FKT Vet já está disponível?');

UPDATE public.fkt_support_faq
SET answer = 'Não. É uma ferramenta de organização factual e de apoio à estruturação de processos. Não substitui a análise nem o aconselhamento de um profissional habilitado.'
WHERE module = 'lex'
  AND question = 'O FKT Lex presta aconselhamento jurídico?';

COMMIT;
