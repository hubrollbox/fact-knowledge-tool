-- Clarify which parts of an occurrence dossier are editable and which are read-only.
-- Preserve publication state and reviewed_at; identify the row by stable module/question.
BEGIN;

DO $migration$
DECLARE
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count
  FROM public.fkt_support_faq
  WHERE module = 'works'
    AND question = 'Como consulto uma ocorrência?';

  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one Works occurrence FAQ, found %', v_count;
  END IF;
END;
$migration$;

UPDATE public.fkt_support_faq
SET answer = 'Abra «FKT Works» > «Obras», seleccione a obra e entre no separador «Ocorrências». Escolha a ocorrência para abrir o dossier. Pode consultar os dados, fotografias, factos, análise, referências técnicas, classificação, documentos associados, ocorrências relacionadas, acções, acompanhamento da eficácia e histórico. Com permissão de escrita, pode alterar os dados da ocorrência, fotografias, factos, análise, referências e classificação, bem como gerir as ligações a ocorrências e as acções. Os documentos associados e o histórico são apresentados para consulta neste dossier; o histórico não é editável. Se a ocorrência estiver ligada a uma visita, pode também consultar os formulários dessa visita. Sem visita associada, não existe o bloco de formulários.',
    updated_at = now()
WHERE module = 'works'
  AND question = 'Como consulto uma ocorrência?';

COMMIT;
