-- FKT Perito: append-only corrections and addenda for technical records.
BEGIN;

ALTER TABLE public.perito_measurements
  ADD CONSTRAINT perito_measurements_id_workspace_unique UNIQUE (id, workspace_id);
ALTER TABLE public.perito_analysis_entries
  ADD CONSTRAINT perito_analysis_entries_id_workspace_unique UNIQUE (id, workspace_id);

CREATE TABLE public.perito_record_amendments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  observation_id uuid,
  measurement_id uuid,
  analysis_entry_id uuid,
  change_type text NOT NULL CHECK (change_type IN ('correction', 'addendum')),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 2000),
  content text NOT NULL CHECK (length(btrim(content)) BETWEEN 2 AND 10000),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT perito_record_amendments_single_target CHECK (
    num_nonnulls(observation_id, measurement_id, analysis_entry_id) = 1
  ),
  CONSTRAINT perito_record_amendments_observation_fk
    FOREIGN KEY (observation_id, workspace_id)
    REFERENCES public.perito_observations(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT perito_record_amendments_measurement_fk
    FOREIGN KEY (measurement_id, workspace_id)
    REFERENCES public.perito_measurements(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT perito_record_amendments_analysis_fk
    FOREIGN KEY (analysis_entry_id, workspace_id)
    REFERENCES public.perito_analysis_entries(id, workspace_id) ON DELETE RESTRICT
);

CREATE INDEX perito_record_amendments_observation_idx
  ON public.perito_record_amendments (workspace_id, observation_id, created_at);
CREATE INDEX perito_record_amendments_measurement_idx
  ON public.perito_record_amendments (workspace_id, measurement_id, created_at);
CREATE INDEX perito_record_amendments_analysis_idx
  ON public.perito_record_amendments (workspace_id, analysis_entry_id, created_at);

ALTER TABLE public.perito_record_amendments ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.perito_record_amendments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.perito_record_amendments TO authenticated;
GRANT ALL ON TABLE public.perito_record_amendments TO service_role;
CREATE POLICY perito_record_amendments_workspace_select
  ON public.perito_record_amendments FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));

CREATE OR REPLACE FUNCTION private.perito_guard_record_amendment_immutable()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'Registos de rectificação e adenda são imutáveis'
    USING ERRCODE = '55000';
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_guard_record_amendment_immutable() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER perito_record_amendments_immutable
BEFORE UPDATE OR DELETE ON public.perito_record_amendments
FOR EACH ROW EXECUTE FUNCTION private.perito_guard_record_amendment_immutable();

CREATE OR REPLACE FUNCTION private.perito_create_record_amendment(
  _workspace_id uuid,
  _record_type text,
  _record_id uuid,
  _change_type text,
  _reason text,
  _content text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _amendment_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF _record_type NOT IN ('observation', 'measurement', 'analysis') THEN
    RAISE EXCEPTION 'Tipo de registo inválido'
      USING ERRCODE = '22023';
  END IF;
  IF _change_type NOT IN ('correction', 'addendum') THEN
    RAISE EXCEPTION 'Tipo de alteração inválido'
      USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(_reason, ''))) NOT BETWEEN 3 AND 2000
    OR length(btrim(coalesce(_content, ''))) NOT BETWEEN 2 AND 10000 THEN
    RAISE EXCEPTION 'O motivo e o conteúdo da alteração são obrigatórios'
      USING ERRCODE = '22023';
  END IF;

  IF _record_type = 'observation' THEN
    PERFORM 1 FROM public.perito_observations
    WHERE id = _record_id AND workspace_id = _workspace_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Observação inexistente neste workspace'
        USING ERRCODE = '23503';
    END IF;
    INSERT INTO public.perito_record_amendments
      (workspace_id, observation_id, change_type, reason, content, created_by, created_at)
    VALUES
      (_workspace_id, _record_id, _change_type, btrim(_reason), btrim(_content), _actor, clock_timestamp())
    RETURNING id INTO _amendment_id;

  ELSIF _record_type = 'measurement' THEN
    PERFORM 1 FROM public.perito_measurements
    WHERE id = _record_id AND workspace_id = _workspace_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Medição inexistente neste workspace'
        USING ERRCODE = '23503';
    END IF;
    INSERT INTO public.perito_record_amendments
      (workspace_id, measurement_id, change_type, reason, content, created_by, created_at)
    VALUES
      (_workspace_id, _record_id, _change_type, btrim(_reason), btrim(_content), _actor, clock_timestamp())
    RETURNING id INTO _amendment_id;

  ELSE
    PERFORM 1 FROM public.perito_analysis_entries
    WHERE id = _record_id AND workspace_id = _workspace_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Registo de análise inexistente neste workspace'
        USING ERRCODE = '23503';
    END IF;
    INSERT INTO public.perito_record_amendments
      (workspace_id, analysis_entry_id, change_type, reason, content, created_by, created_at)
    VALUES
      (_workspace_id, _record_id, _change_type, btrim(_reason), btrim(_content), _actor, clock_timestamp())
    RETURNING id INTO _amendment_id;
  END IF;

  RETURN _amendment_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.perito_create_record_amendment(
  _workspace_id uuid,
  _record_type text,
  _record_id uuid,
  _change_type text,
  _reason text,
  _content text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_create_record_amendment(
    _workspace_id, _record_type, _record_id, _change_type, _reason, _content
  );
$function$;

REVOKE ALL ON FUNCTION private.perito_create_record_amendment(uuid,text,uuid,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.perito_create_record_amendment(uuid,text,uuid,text,text,text) TO authenticated;
REVOKE ALL ON FUNCTION public.perito_create_record_amendment(uuid,text,uuid,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_create_record_amendment(uuid,text,uuid,text,text,text) TO authenticated;

COMMENT ON FUNCTION public.perito_create_record_amendment(uuid,text,uuid,text,text,text) IS
  'Acrescenta rectificação ou adenda imutável a observação, medição ou entrada de análise, preservando o registo original.';

COMMIT;
