-- FKT Perito phase 12: case properties and participants.
BEGIN;

CREATE TABLE public.perito_case_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  case_id uuid NOT NULL,
  display_name text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 2 AND 200),
  participant_role text NOT NULL CHECK (length(btrim(participant_role)) BETWEEN 2 AND 100),
  organisation text CHECK (organisation IS NULL OR length(btrim(organisation)) <= 200),
  email text CHECK (email IS NULL OR length(btrim(email)) <= 254),
  phone text CHECK (phone IS NULL OR length(btrim(phone)) <= 40),
  notes text CHECK (notes IS NULL OR length(btrim(notes)) <= 3000),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT perito_case_participants_case_workspace_fk
    FOREIGN KEY (case_id, workspace_id)
    REFERENCES public.perito_cases(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT perito_case_participants_id_workspace_unique UNIQUE (id, workspace_id)
);

CREATE INDEX perito_case_participants_case_idx
  ON public.perito_case_participants (workspace_id, case_id, created_at);

ALTER TABLE public.perito_case_participants ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.perito_case_participants FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.perito_case_participants TO authenticated;
GRANT ALL ON TABLE public.perito_case_participants TO service_role;

CREATE POLICY perito_case_participants_workspace_select
  ON public.perito_case_participants
  FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));

CREATE OR REPLACE FUNCTION private.perito_add_case_participant(
  _workspace_id uuid,
  _case_id uuid,
  _display_name text,
  _participant_role text,
  _organisation text DEFAULT NULL,
  _email text DEFAULT NULL,
  _phone text DEFAULT NULL,
  _notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _participant_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF length(btrim(coalesce(_display_name, ''))) NOT BETWEEN 2 AND 200
    OR length(btrim(coalesce(_participant_role, ''))) NOT BETWEEN 2 AND 100
    OR length(coalesce(_organisation, '')) > 200
    OR length(coalesce(_email, '')) > 254
    OR length(coalesce(_phone, '')) > 40
    OR length(coalesce(_notes, '')) > 3000 THEN
    RAISE EXCEPTION 'Dados do interveniente inválidos'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.perito_cases c
    WHERE c.id = _case_id AND c.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Processo inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  INSERT INTO public.perito_case_participants (
    workspace_id, case_id, display_name, participant_role,
    organisation, email, phone, notes, created_by, created_at
  ) VALUES (
    _workspace_id, _case_id, btrim(_display_name), btrim(_participant_role),
    nullif(btrim(_organisation), ''), nullif(btrim(_email), ''),
    nullif(btrim(_phone), ''), nullif(btrim(_notes), ''),
    _actor, clock_timestamp()
  )
  RETURNING id INTO _participant_id;

  RETURN _participant_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_add_case_participant(uuid,uuid,text,text,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.perito_add_case_participant(uuid,uuid,text,text,text,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.perito_add_case_participant(
  _workspace_id uuid,
  _case_id uuid,
  _display_name text,
  _participant_role text,
  _organisation text DEFAULT NULL,
  _email text DEFAULT NULL,
  _phone text DEFAULT NULL,
  _notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_add_case_participant(
    _workspace_id, _case_id, _display_name, _participant_role,
    _organisation, _email, _phone, _notes
  );
$function$;

REVOKE ALL ON FUNCTION public.perito_add_case_participant(uuid,uuid,text,text,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_add_case_participant(uuid,uuid,text,text,text,text,text,text) TO authenticated;

COMMENT ON TABLE public.perito_case_participants IS
  'Intervenientes identificados num processo pericial; não são membros nem permissões do workspace.';
COMMENT ON FUNCTION public.perito_add_case_participant(uuid,uuid,text,text,text,text,text,text) IS
  'Regista um interveniente num processo, com validação de workspace, módulo activo e autoria server-side.';

COMMIT;
