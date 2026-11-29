-- FKT Lex: append-only audit trail for changes and deletions of procedural acts.
CREATE TABLE public.juridico_actos_processuais_eventos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  acto_id uuid,
  processo_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  operacao text NOT NULL CHECK (operacao IN ('actualizado','eliminado')),
  actor_id uuid,
  dados_anteriores jsonb NOT NULL,
  dados_novos jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT juridico_actos_eventos_process_workspace_fk
    FOREIGN KEY (processo_id, workspace_id)
    REFERENCES public.juridico_processos(id, workspace_id) ON DELETE CASCADE
);

CREATE INDEX juridico_actos_eventos_history_idx
  ON public.juridico_actos_processuais_eventos (acto_id, created_at DESC);
CREATE INDEX juridico_actos_eventos_process_idx
  ON public.juridico_actos_processuais_eventos (processo_id, created_at DESC);

ALTER TABLE public.juridico_actos_processuais_eventos ENABLE ROW LEVEL SECURITY;
CREATE POLICY juridico_actos_eventos_select
  ON public.juridico_actos_processuais_eventos FOR SELECT TO authenticated
  USING (public.workspace_can_read(workspace_id, (SELECT auth.uid())));

REVOKE ALL ON TABLE public.juridico_actos_processuais_eventos FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.juridico_actos_processuais_eventos TO authenticated;

CREATE OR REPLACE FUNCTION public.record_juridico_acto_processual_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.juridico_actos_processuais_eventos (
    acto_id, processo_id, workspace_id, operacao, actor_id, dados_anteriores, dados_novos
  ) VALUES (
    OLD.id, OLD.processo_id, OLD.workspace_id,
    CASE WHEN TG_OP = 'UPDATE' THEN 'actualizado' ELSE 'eliminado' END,
    auth.uid(), to_jsonb(OLD), CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(NEW) ELSE NULL END
  );
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.record_juridico_acto_processual_event() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER juridico_actos_processuais_audit
  AFTER UPDATE OR DELETE ON public.juridico_actos_processuais
  FOR EACH ROW EXECUTE FUNCTION public.record_juridico_acto_processual_event();

CREATE OR REPLACE FUNCTION public.prevent_juridico_acto_event_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'O histórico dos actos processuais é imutável.';
END;
$$;
REVOKE ALL ON FUNCTION public.prevent_juridico_acto_event_mutation() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER juridico_actos_eventos_immutable
  BEFORE UPDATE OR DELETE ON public.juridico_actos_processuais_eventos
  FOR EACH ROW EXECUTE FUNCTION public.prevent_juridico_acto_event_mutation();
ALTER TABLE public.juridico_actos_processuais_eventos ENABLE ALWAYS TRIGGER juridico_actos_eventos_immutable;

CREATE TRIGGER juridico_actos_eventos_no_truncate
  BEFORE TRUNCATE ON public.juridico_actos_processuais_eventos
  FOR EACH STATEMENT EXECUTE FUNCTION public.prevent_juridico_acto_event_mutation();
ALTER TABLE public.juridico_actos_processuais_eventos ENABLE ALWAYS TRIGGER juridico_actos_eventos_no_truncate;