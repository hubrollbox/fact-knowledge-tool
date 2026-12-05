-- Align the public Works action-queue FAQ with its actual incomplete-analysis indicator.
-- Preserve publication state and reviewed_at; identify the row by stable module/question.
BEGIN;

DO $migration$
DECLARE
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count
  FROM public.fkt_support_faq
  WHERE module = 'works'
    AND question = 'Como acompanho as acções pendentes da equipa?';

  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one Works action queue FAQ, found %', v_count;
  END IF;
END;
$migration$;

UPDATE public.fkt_support_faq
SET answer = 'Abra «Fila de acções» na área de acompanhamento operacional. A fila é transversal ao espaço de trabalho e permite filtrar por estado, responsável, obra e prazo. Os indicadores identificam acções abertas, atrasadas, com prazo nos três dias seguintes e ocorrências com lacunas de análise — sem registo de análise, sem conclusão ou sem recomendação. A verificação da eficácia de uma acção só é permitida depois de concluída e quando está associada a uma ocorrência.',
    updated_at = now()
WHERE module = 'works'
  AND question = 'Como acompanho as acções pendentes da equipa?';

COMMIT;
