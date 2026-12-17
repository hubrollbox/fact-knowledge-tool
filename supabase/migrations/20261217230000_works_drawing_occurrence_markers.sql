-- Issue #37: persistent 2D markers on a specific Works drawing revision.
-- Coordinates are normalized to the source image (0..1), so responsive
-- rendering does not change their position. Markers remain attached to the
-- exact revision on which they were created.
BEGIN;

ALTER TABLE public.obras_documento_versoes
  ADD CONSTRAINT obras_documento_versoes_id_workspace_obra_unique
  UNIQUE (id, workspace_id, obra_id);

CREATE TABLE public.obras_planta_marcacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  ocorrencia_id uuid NOT NULL,
  tipo_geometria text NOT NULL DEFAULT 'ponto'
    CHECK (tipo_geometria IN ('ponto', 'area')),
  x numeric(7,6) NOT NULL CHECK (x >= 0 AND x <= 1),
  y numeric(7,6) NOT NULL CHECK (y >= 0 AND y <= 1),
  largura numeric(7,6),
  altura numeric(7,6),
  etiqueta text,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obras_planta_marcacoes_area_check CHECK (
    (tipo_geometria = 'ponto' AND largura IS NULL AND altura IS NULL)
    OR
    (tipo_geometria = 'area'
      AND largura IS NOT NULL AND altura IS NOT NULL
      AND largura > 0 AND altura > 0
      AND x + largura <= 1 AND y + altura <= 1)
  ),
  CONSTRAINT obras_planta_marcacoes_versao_fkey
    FOREIGN KEY (documento_versao_id, workspace_id, obra_id)
    REFERENCES public.obras_documento_versoes(id, workspace_id, obra_id)
    ON DELETE RESTRICT,
  CONSTRAINT obras_planta_marcacoes_ocorrencia_fkey
    FOREIGN KEY (ocorrencia_id, workspace_id, obra_id)
    REFERENCES public.obras_ocorrencias(id, workspace_id, obra_id)
    ON DELETE CASCADE
);

CREATE INDEX obras_planta_marcacoes_workspace_obra_idx
  ON public.obras_planta_marcacoes(workspace_id, obra_id);
CREATE INDEX obras_planta_marcacoes_versao_idx
  ON public.obras_planta_marcacoes(documento_versao_id);
CREATE INDEX obras_planta_marcacoes_ocorrencia_idx
  ON public.obras_planta_marcacoes(ocorrencia_id);

ALTER TABLE public.obras_planta_marcacoes ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obras_planta_marcacoes TO authenticated;
GRANT ALL ON public.obras_planta_marcacoes TO service_role;

CREATE POLICY obras_planta_marcacoes_select
  ON public.obras_planta_marcacoes
  FOR SELECT TO authenticated
  USING (
    private.workspace_can_read(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
  );

CREATE POLICY obras_planta_marcacoes_insert
  ON public.obras_planta_marcacoes
  FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
    AND created_by = auth.uid()
  );

CREATE POLICY obras_planta_marcacoes_update
  ON public.obras_planta_marcacoes
  FOR UPDATE TO authenticated
  USING (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
  )
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
  );

CREATE POLICY obras_planta_marcacoes_delete
  ON public.obras_planta_marcacoes
  FOR DELETE TO authenticated
  USING (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
  );

CREATE TRIGGER obras_planta_marcacoes_updated_at
  BEFORE UPDATE ON public.obras_planta_marcacoes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

COMMIT;
