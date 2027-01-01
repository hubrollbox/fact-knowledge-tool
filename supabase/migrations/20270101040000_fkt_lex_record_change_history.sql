-- FKT Lex: immutable change history for facts, questions, sources and legal applications.
BEGIN;

CREATE TABLE public.juridico_registo_alteracoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  processo_id uuid NOT NULL,
  entidade text NOT NULL CHECK (entidade IN ('facto', 'questao', 'fonte', 'aplicacao')),
  registo_id uuid NOT NULL,
  operacao text NOT NULL CHECK (operacao IN ('INSERT', 'UPDATE', 'DELETE')),
  estado_anterior jsonb,
  estado_novo jsonb,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ocorrido_em timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT juridico_registo_alteracoes_payload_check CHECK (
    (operacao = 'INSERT' AND estado_anterior IS NULL AND estado_novo IS NOT NULL)
    OR (operacao = 'UPDATE' AND estado_anterior IS NOT NULL AND estado_novo IS NOT NULL)
    OR (operacao = 'DELETE' AND estado_anterior IS NOT NULL AND estado_novo IS NULL)
  )
);

COMMENT ON TABLE public.juridico_registo_alteracoes IS
  'Histórico append-only de alterações a factos, questões, fontes e aplicações FIRAC.';

CREATE INDEX juridico_registo_alteracoes_process_idx
  ON public.juridico_registo_alteracoes (workspace_id, processo_id, ocorrido_em DESC);

CREATE INDEX juridico_registo_alteracoes_record_idx
  ON public.juridico_registo_alteracoes (workspace_id, entidade, registo_id, ocorrido_em DESC);

ALTER TABLE public.juridico_registo_alteracoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY juridico_registo_alteracoes_select
  ON public.juridico_registo_alteracoes
  FOR SELECT TO authenticated
  USING (public.workspace_can_read(workspace_id, (SELECT auth.uid())));

REVOKE ALL ON public.juridico_registo_alteracoes FROM PUBLIC, anon;
GRANT SELECT ON public.juridico_registo_alteracoes TO authenticated;

CREATE OR REPLACE FUNCTION private.reject_juridico_history_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'FKT Lex change history is append-only';
END;
$function$;

REVOKE ALL ON FUNCTION private.reject_juridico_history_mutation()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER juridico_registo_alteracoes_immutable
  BEFORE UPDATE OR DELETE ON public.juridico_registo_alteracoes
  FOR EACH ROW EXECUTE FUNCTION private.reject_juridico_history_mutation();

ALTER TABLE public.juridico_registo_alteracoes
  ENABLE ALWAYS TRIGGER juridico_registo_alteracoes_immutable;

CREATE OR REPLACE FUNCTION private.capture_juridico_registo_alteracao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _old jsonb;
  _new jsonb;
  _row jsonb;
  _entidade text;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    _old := to_jsonb(OLD);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    _new := to_jsonb(NEW);
  END IF;

  _row := COALESCE(_new, _old);
  _entidade := CASE TG_TABLE_NAME
    WHEN 'juridico_factos' THEN 'facto'
    WHEN 'juridico_questoes' THEN 'questao'
    WHEN 'juridico_fontes' THEN 'fonte'
    WHEN 'juridico_aplicacoes' THEN 'aplicacao'
  END;

  INSERT INTO public.juridico_registo_alteracoes (
    workspace_id, processo_id, entidade, registo_id,
    operacao, estado_anterior, estado_novo, actor_id
  ) VALUES (
    (_row->>'workspace_id')::uuid,
    (_row->>'processo_id')::uuid,
    _entidade,
    (_row->>'id')::uuid,
    TG_OP,
    _old,
    _new,
    auth.uid()
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.capture_juridico_registo_alteracao()
  FROM PUBLIC, anon, authenticated, service_role;

DO $juridico_history_triggers$
DECLARE
  _table text;
BEGIN
  FOREACH _table IN ARRAY ARRAY[
    'juridico_factos',
    'juridico_questoes',
    'juridico_fontes',
    'juridico_aplicacoes'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS fkt_lex_capture_change ON public.%I', _table);
    EXECUTE format(
      'CREATE TRIGGER fkt_lex_capture_change AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.capture_juridico_registo_alteracao()',
      _table
    );
  END LOOP;
END;
$juridico_history_triggers$;

COMMIT;
