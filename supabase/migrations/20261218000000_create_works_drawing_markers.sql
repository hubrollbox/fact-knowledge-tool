-- Issue #37: persistent occurrence markers tied to an exact drawing revision.
BEGIN;

CREATE TABLE public.obras_planta_marcacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  documento_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  ocorrencia_id uuid NOT NULL,
  x numeric(8,7) NOT NULL CHECK (x >= 0 AND x <= 1),
  y numeric(8,7) NOT NULL CHECK (y >= 0 AND y <= 1),
  titulo text,
  notas text,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obras_planta_marcacoes_documento_fkey
    FOREIGN KEY (documento_id, workspace_id, obra_id)
    REFERENCES public.obras_documentos(id, workspace_id, obra_id) ON DELETE CASCADE,
  CONSTRAINT obras_planta_marcacoes_versao_fkey
    FOREIGN KEY (documento_versao_id, workspace_id)
    REFERENCES public.obras_documento_versoes(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT obras_planta_marcacoes_ocorrencia_fkey
    FOREIGN KEY (ocorrencia_id, workspace_id, obra_id)
    REFERENCES public.obras_ocorrencias(id, workspace_id, obra_id) ON DELETE CASCADE,
  CONSTRAINT obras_planta_marcacoes_documento_ocorrencia_unique
    UNIQUE (documento_versao_id, ocorrencia_id)
);

COMMENT ON TABLE public.obras_planta_marcacoes IS
  'Localizações persistentes de ocorrências em desenhos técnicos, sempre associadas à versão exacta do desenho. Coordenadas normalizadas entre 0 e 1.';

CREATE INDEX obras_planta_marcacoes_obra_versao_idx
  ON public.obras_planta_marcacoes(workspace_id, obra_id, documento_versao_id);

CREATE INDEX obras_planta_marcacoes_ocorrencia_idx
  ON public.obras_planta_marcacoes(ocorrencia_id, workspace_id, obra_id);

CREATE OR REPLACE FUNCTION private.validate_obras_planta_marcacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_documento_id uuid;
  v_documento_categoria text;
  v_versao_documento_id uuid;
BEGIN
  SELECT d.id, d.categoria
    INTO v_documento_id, v_documento_categoria
  FROM public.obras_documentos d
  WHERE d.id = NEW.documento_id
    AND d.workspace_id = NEW.workspace_id
    AND d.obra_id = NEW.obra_id;

  IF NOT FOUND OR v_documento_categoria <> 'desenho_tecnico' THEN
    RAISE EXCEPTION 'A marcação exige um desenho técnico da mesma obra'
      USING ERRCODE = '23514';
  END IF;

  SELECT v.documento_id INTO v_versao_documento_id
  FROM public.obras_documento_versoes v
  WHERE v.id = NEW.documento_versao_id
    AND v.workspace_id = NEW.workspace_id
    AND v.obra_id = NEW.obra_id;

  IF NOT FOUND OR v_versao_documento_id <> NEW.documento_id THEN
    RAISE EXCEPTION 'A revisão indicada não pertence ao desenho seleccionado'
      USING ERRCODE = '23514';
  END IF;

  IF TG_OP = 'UPDATE' AND (
    NEW.workspace_id <> OLD.workspace_id
    OR NEW.obra_id <> OLD.obra_id
    OR NEW.documento_id <> OLD.documento_id
    OR NEW.documento_versao_id <> OLD.documento_versao_id
    OR NEW.ocorrencia_id <> OLD.ocorrencia_id
  ) THEN
    RAISE EXCEPTION 'A origem e a revisão de uma marcação são imutáveis'
      USING ERRCODE = '23514';
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.validate_obras_planta_marcacao() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER obras_planta_marcacoes_validate
  BEFORE INSERT OR UPDATE ON public.obras_planta_marcacoes
  FOR EACH ROW EXECUTE FUNCTION private.validate_obras_planta_marcacao();

ALTER TABLE public.obras_planta_marcacoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY obras_planta_marcacoes_select
  ON public.obras_planta_marcacoes
  FOR SELECT TO authenticated
  USING (private.obras_can_read(workspace_id));

CREATE POLICY obras_planta_marcacoes_insert
  ON public.obras_planta_marcacoes
  FOR INSERT TO authenticated
  WITH CHECK (
    private.obras_can_write(workspace_id)
    AND created_by = auth.uid()
  );

CREATE POLICY obras_planta_marcacoes_update
  ON public.obras_planta_marcacoes
  FOR UPDATE TO authenticated
  USING (private.obras_can_write(workspace_id))
  WITH CHECK (private.obras_can_write(workspace_id));

CREATE POLICY obras_planta_marcacoes_delete
  ON public.obras_planta_marcacoes
  FOR DELETE TO authenticated
  USING (private.obras_can_write(workspace_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.obras_planta_marcacoes TO authenticated;

COMMIT;
