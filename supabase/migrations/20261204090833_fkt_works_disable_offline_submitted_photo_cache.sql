-- FKT Works: submitted photos require an online server read.
-- Pending captures remain in the offline operations queue and can still be uploaded later.

BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'As visitas e ocorrências suportadas podem ser registadas sem Internet. Também pode captar novas fotografias: ficam pendentes no dispositivo e são enviadas quando a ligação regressar. As fotografias que já foram submetidas ao servidor só podem ser consultadas com ligação à Internet; não ficam disponíveis na cache offline. Os restantes dados e páginas só funcionam offline quando expressamente indicados na respectiva funcionalidade. Consulte o indicador de sincronização e confirme «Tudo sincronizado» antes de considerar o trabalho concluído.',
    reviewed_at = NULL
WHERE module = 'works'
  AND question = 'Como sincronizo os registos feitos sem Internet?';

COMMIT;
