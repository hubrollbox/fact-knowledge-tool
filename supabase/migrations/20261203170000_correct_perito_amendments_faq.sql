-- FKT Perito: align the draft FAQ with the implemented append-only UI.
-- Content only: preserve publication and review state.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Na vistoria, os utilizadores com permissão de escrita podem registar rectificações e adendas a observações, medições e entradas de análise técnica. Em ambos os casos é obrigatório indicar o motivo e o conteúdo. A rectificação acrescenta a informação corrigida; a adenda acrescenta informação complementar. Os registos originais não são alterados: cada alteração fica guardada separadamente, com autor e data/hora do servidor, e não pode ser editada nem apagada. O histórico apresenta o tipo de alteração, a data, o motivo e o conteúdo. Esta funcionalidade está presente no código actual, mas o FKT Perito continua em preparação e não está disponibilizado para utilização geral.'
    , updated_at = clock_timestamp()
WHERE module = 'perito'
  AND question = 'Como são tratadas rectificações e adendas?';

COMMIT;
