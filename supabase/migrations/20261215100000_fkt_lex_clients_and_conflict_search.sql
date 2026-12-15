-- FKT Lex issue #231: reusable workspace clients and auditable conflict searches.
-- A client is a workspace-level identity; juridico_partes remains process-specific.

CREATE TABLE public.juridico_clientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  nome text NOT NULL CHECK (length(trim(nome)) > 0),
  nif text,
  contacto text,
  email text,
  notas text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT juridico_clientes_id_workspace_unique UNIQUE (id, workspace_id)
);

CREATE INDEX juridico_clientes_workspace_nome_idx
  ON public.juridico_clientes (workspace_id, lower(nome));
CREATE INDEX juridico_clientes_workspace_nif_idx
  ON public.juridico_clientes (workspace_id, nif)
  WHERE nif IS NOT NULL AND nif <> '';

ALTER TABLE public.juridico_partes
  ADD COLUMN cliente_id uuid;

ALTER TABLE public.juridico_partes
  ADD CONSTRAINT juridico_partes_cliente_workspace_fk
  FOREIGN KEY (cliente_id, workspace_id)
  REFERENCES public.juridico_clientes(id, workspace_id)
  ON DELETE SET NULL (cliente_id);

CREATE INDEX juridico_partes_cliente_idx
  ON public.juridico_partes (workspace_id, cliente_id)
  WHERE cliente_id IS NOT NULL;

CREATE TABLE public.juridico_conflito_pesquisas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  termo_pesquisa text NOT NULL CHECK (length(trim(termo_pesquisa)) > 0),
  resultados jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(resultados) = 'array'),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX juridico_conflito_pesquisas_workspace_created_idx
  ON public.juridico_conflito_pesquisas (workspace_id, created_at DESC);

ALTER TABLE public.juridico_clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.juridico_conflito_pesquisas ENABLE ROW LEVEL SECURITY;

CREATE POLICY juridico_clientes_select_workspace
  ON public.juridico_clientes FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));
CREATE POLICY juridico_clientes_insert_workspace
  ON public.juridico_clientes FOR INSERT TO authenticated
  WITH CHECK (private.workspace_can_write(workspace_id) AND created_by = (SELECT auth.uid()));
CREATE POLICY juridico_clientes_update_workspace
  ON public.juridico_clientes FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY juridico_clientes_delete_workspace
  ON public.juridico_clientes FOR DELETE TO authenticated
  USING (private.workspace_can_write(workspace_id));

CREATE POLICY juridico_conflito_pesquisas_select_workspace
  ON public.juridico_conflito_pesquisas FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));
CREATE POLICY juridico_conflito_pesquisas_insert_workspace
  ON public.juridico_conflito_pesquisas FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND created_by = (SELECT auth.uid())
  );
-- Search records are append-only: intentionally no UPDATE or DELETE policy.

CREATE TRIGGER update_juridico_clientes_updated_at
  BEFORE UPDATE ON public.juridico_clientes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

COMMENT ON TABLE public.juridico_clientes IS
  'Reusable client identities scoped to one workspace. Process-specific roles remain in juridico_partes.';
COMMENT ON TABLE public.juridico_conflito_pesquisas IS
  'Append-only audit trail of workspace-local potential conflict searches. Results require human review; no automatic conflict decision.';
