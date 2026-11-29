-- FKT Lex: explicit links between facts and case participants.
-- A fact can involve several participants; the same participant can appear in many facts.
CREATE TABLE public.juridico_factos_partes (
  workspace_id uuid NOT NULL,
  processo_id uuid NOT NULL,
  facto_id uuid NOT NULL,
  parte_id uuid NOT NULL,
  papel text,
  notas text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (facto_id, parte_id),
  CONSTRAINT juridico_factos_partes_fact_fk
    FOREIGN KEY (facto_id, processo_id, workspace_id)
    REFERENCES public.juridico_factos(id, processo_id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT juridico_factos_partes_party_fk
    FOREIGN KEY (parte_id, processo_id, workspace_id)
    REFERENCES public.juridico_partes(id, processo_id, workspace_id) ON DELETE CASCADE
);

CREATE INDEX juridico_factos_partes_party_idx
  ON public.juridico_factos_partes(parte_id, processo_id, workspace_id);

ALTER TABLE public.juridico_factos_partes ENABLE ROW LEVEL SECURITY;
CREATE POLICY juridico_factos_partes_select ON public.juridico_factos_partes
  FOR SELECT TO authenticated
  USING (public.workspace_can_read(workspace_id, (select auth.uid())));
CREATE POLICY juridico_factos_partes_insert ON public.juridico_factos_partes
  FOR INSERT TO authenticated
  WITH CHECK (public.workspace_can_write(workspace_id, (select auth.uid())));
CREATE POLICY juridico_factos_partes_delete ON public.juridico_factos_partes
  FOR DELETE TO authenticated
  USING (public.workspace_can_write(workspace_id, (select auth.uid())));
GRANT SELECT, INSERT, DELETE ON public.juridico_factos_partes TO authenticated;
REVOKE ALL ON public.juridico_factos_partes FROM anon;
