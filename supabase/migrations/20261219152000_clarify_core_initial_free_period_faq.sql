BEGIN;
UPDATE public.fkt_support_faq
SET answer = 'O FKT Core inclui um período inicial de 12 meses de utilização gratuita. Após esse período, a continuidade depende das condições aplicáveis e de eventual extensão autorizada pelo Administrador Global. A plataforma não apresenta actualmente checkout nem cobrança automática; quaisquer condições comerciais futuras devem ser comunicadas antes de produzirem efeitos.',
    reviewed_at = now()
WHERE module = 'core'
  AND question = 'Durante quanto tempo posso utilizar o FKT Core gratuitamente?';
COMMIT;