BEGIN;

-- Align the published Lex FAQ with the public module page and its current CTA.
UPDATE public.fkt_support_faq
SET answer = 'O FKT Lex está em avaliação por convite. O Owner pode pedir uma avaliação de elegibilidade por workspace; o pedido e a respectiva aprovação não activam o módulo nem concedem acesso. Qualquer utilização futura dependerá de convite e autorização específicos, após validação funcional e de segurança.',
    reviewed_at = now()
WHERE module = 'lex'
  AND question = 'O FKT Lex já pode ser utilizado?';

COMMIT;
