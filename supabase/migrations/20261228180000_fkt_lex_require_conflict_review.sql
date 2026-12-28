-- Require a reviewed, workspace-local conflict search before every new Lex process.
ALTER TABLE public.juridico_conflito_pesquisas
  ADD COLUMN decisao text,
  ADD COLUMN nota_revisao text;

ALTER TABLE public.juridico_conflito_pesquisas
  ADD CONSTRAINT juridico_conflito_pesquisas_decisao_check
  CHECK (
    decisao IS NULL
    OR (decisao = 'sem_correspondencia' AND jsonb_array_length(resultados) = 0)
    OR (decisao IN ('revisto_sem_impedimento', 'impedimento') AND jsonb_array_length(resultados) > 0)
  );

ALTER TABLE public.juridico_conflito_pesquisas
  ADD CONSTRAINT juridico_conflito_pesquisas_id_workspace_unique
  UNIQUE (id, workspace_id);

ALTER TABLE public.juridico_processos
  ADD COLUMN verificacao_conflito_id uuid;

ALTER TABLE public.juridico_processos
  ADD CONSTRAINT juridico_processos_conflito_review_fk
  FOREIGN KEY (verificacao_conflito_id, workspace_id)
  REFERENCES public.juridico_conflito_pesquisas(id, workspace_id)
  ON DELETE RESTRICT;

CREATE UNIQUE INDEX juridico_processos_conflito_review_unique
  ON public.juridico_processos(verificacao_conflito_id)
  WHERE verificacao_conflito_id IS NOT NULL;

CREATE OR REPLACE FUNCTION private.fkt_lex_require_conflict_review()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  review_created_by uuid;
  review_decision text;
BEGIN
  IF NEW.verificacao_conflito_id IS NULL THEN
    RAISE EXCEPTION 'A revisão de conflitos é obrigatória antes de criar um processo.'
      USING ERRCODE = '23514';
  END IF;

  SELECT r.created_by, r.decisao
    INTO review_created_by, review_decision
  FROM public.juridico_conflito_pesquisas r
  WHERE r.id = NEW.verificacao_conflito_id
    AND r.workspace_id = NEW.workspace_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'A revisão de conflitos não existe neste workspace.'
      USING ERRCODE = '23503';
  END IF;

  IF review_created_by IS DISTINCT FROM (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'A revisão de conflitos tem de ser efectuada pelo utilizador que cria o processo.'
      USING ERRCODE = '42501';
  END IF;

  IF review_decision IS NULL OR review_decision NOT IN ('sem_correspondencia', 'revisto_sem_impedimento') THEN
    RAISE EXCEPTION 'A revisão de conflitos não autoriza a criação deste processo.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS juridico_processos_require_conflict_review ON public.juridico_processos;
CREATE TRIGGER juridico_processos_require_conflict_review
  BEFORE INSERT ON public.juridico_processos
  FOR EACH ROW EXECUTE FUNCTION private.fkt_lex_require_conflict_review();

COMMENT ON COLUMN public.juridico_processos.verificacao_conflito_id IS
  'Revisão de conflitos do mesmo workspace e do utilizador que criou o processo; obrigatória em novos processos.';
COMMENT ON COLUMN public.juridico_conflito_pesquisas.decisao IS
  'Decisão humana registada no momento da revisão: sem_correspondencia, revisto_sem_impedimento ou impedimento.';
