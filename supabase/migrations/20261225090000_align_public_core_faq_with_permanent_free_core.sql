BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'O FKT Core é gratuito permanentemente. Não existe período experimental nem prazo de expiração contado desde a configuração inicial do workspace. O acesso está sujeito às condições de utilização e segurança previstas nos Termos e Condições. A plataforma não disponibiliza actualmente checkout nem cobrança automática.',
    reviewed_at = now()
WHERE module = 'core'
  AND question = 'Durante quanto tempo posso utilizar o FKT Core gratuitamente?';

COMMIT;
