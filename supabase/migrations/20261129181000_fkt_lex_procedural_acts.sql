-- FKT Lex: structured procedural acts, scoped to the same process and workspace.
ALTER TABLE public.juridico_partes
  ADD CONSTRAINT juridico_partes_id_process_workspace_unique UNIQUE (id, processo_id, workspace_id);
ALTER TABLE public.juridico_prazos
  ADD CONSTRAINT juridico_prazos_id_process_workspace_unique UNIQUE (id, processo_id, workspace_id);

CREATE TABLE public.juridico_actos_processuais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  processo_id uuid NOT NULL,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (length(btrim(tipo)) > 0),
  titulo text NOT NULL CHECK (length(btrim(titulo)) > 0),
  descricao text,
  data_acto date,
  data_notificacao date,
  referencia text,
  parte_id uuid,
  documento_id uuid,
  prazo_id uuid,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT juridico_actos_processuais_process_workspace_fk FOREIGN KEY (processo_id, workspace_id)
    REFERENCES public.juridico_processos(id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT juridico_actos_processuais_parte_fk FOREIGN KEY (parte_id, processo_id, workspace_id)
    REFERENCES public.juridico_partes(id, processo_id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT juridico_actos_processuais_documento_fk FOREIGN KEY (documento_id, processo_id, workspace_id)
    REFERENCES public.juridico_documentos(id, processo_id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT juridico_actos_processuais_prazo_fk FOREIGN KEY (prazo_id, processo_id, workspace_id)
    REFERENCES public.juridico_prazos(id, processo_id, workspace_id) ON DELETE RESTRICT
);
CREATE INDEX juridico_actos_processuais_process_date_idx ON public.juridico_actos_processuais (processo_id, data_acto DESC, created_at DESC);
CREATE INDEX juridico_actos_processuais_workspace_idx ON public.juridico_actos_processuais (workspace_id);
ALTER TABLE public.juridico_actos_processuais ENABLE ROW LEVEL SECURITY;
CREATE POLICY juridico_actos_processuais_select ON public.juridico_actos_processuais FOR SELECT TO authenticated USING (public.workspace_can_read(workspace_id, (SELECT auth.uid())));
CREATE POLICY juridico_actos_processuais_insert ON public.juridico_actos_processuais FOR INSERT TO authenticated WITH CHECK (public.workspace_can_write(workspace_id, (SELECT auth.uid())));
CREATE POLICY juridico_actos_processuais_update ON public.juridico_actos_processuais FOR UPDATE TO authenticated USING (public.workspace_can_write(workspace_id, (SELECT auth.uid()))) WITH CHECK (public.workspace_can_write(workspace_id, (SELECT auth.uid())));
CREATE POLICY juridico_actos_processuais_delete ON public.juridico_actos_processuais FOR DELETE TO authenticated USING (public.workspace_can_write(workspace_id, (SELECT auth.uid())));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.juridico_actos_processuais TO authenticated;
REVOKE ALL ON public.juridico_actos_processuais FROM anon;