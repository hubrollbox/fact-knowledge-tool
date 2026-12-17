-- Issue #42: ensure an occurrence can only reference a drawing version
-- belonging to the same worksite, not merely another worksite in its workspace.

CREATE OR REPLACE FUNCTION private.validate_obras_ocorrencia_reference_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_version_obra_id uuid;
  v_occurrence_obra_id uuid;
BEGIN
  IF NEW.documento_versao_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT v.obra_id
    INTO v_version_obra_id
  FROM public.obras_documento_versoes AS v
  WHERE v.id = NEW.documento_versao_id
    AND v.workspace_id = NEW.workspace_id;

  SELECT o.obra_id
    INTO v_occurrence_obra_id
  FROM public.obras_ocorrencias AS o
  WHERE o.id = NEW.ocorrencia_id
    AND o.workspace_id = NEW.workspace_id;

  IF v_version_obra_id IS NULL OR v_occurrence_obra_id IS NULL THEN
    RAISE EXCEPTION 'A versão documental ou a ocorrência não pertence ao workspace indicado'
      USING ERRCODE = '23503';
  END IF;

  IF v_version_obra_id <> v_occurrence_obra_id THEN
    RAISE EXCEPTION 'A versão documental tem de pertencer à mesma obra da ocorrência'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.validate_obras_ocorrencia_reference_version()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS obras_ocorrencia_referencias_validate_version
  ON public.obras_ocorrencia_referencias;

CREATE TRIGGER obras_ocorrencia_referencias_validate_version
  BEFORE INSERT OR UPDATE OF documento_versao_id, ocorrencia_id, workspace_id
  ON public.obras_ocorrencia_referencias
  FOR EACH ROW
  EXECUTE FUNCTION private.validate_obras_ocorrencia_reference_version();
