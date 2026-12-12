-- FKT V1: persist the registration profile and start the 12-month Core trial
-- only when the initial configuration creates the free workspace.
BEGIN;

CREATE TABLE public.workspace_registration_profiles (
  workspace_id uuid PRIMARY KEY
    REFERENCES public.workspaces(id) ON DELETE CASCADE,
  profile_type text NOT NULL
    CHECK (profile_type IN ('company', 'professional', 'individual')),
  tax_id text,
  legal_representative_name text,
  professional_name text,
  professional_category text,
  professional_certification text,
  trial_started_at timestamptz NOT NULL,
  trial_expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT workspace_registration_profile_trial_order
    CHECK (trial_expires_at > trial_started_at),
  CONSTRAINT workspace_registration_profile_required_fields
    CHECK (
      (
        profile_type = 'company'
        AND nullif(btrim(tax_id), '') IS NOT NULL
        AND char_length(btrim(tax_id)) <= 32
        AND nullif(btrim(legal_representative_name), '') IS NOT NULL
        AND char_length(btrim(legal_representative_name)) <= 200
        AND professional_name IS NULL
        AND professional_category IS NULL
        AND professional_certification IS NULL
      )
      OR
      (
        profile_type = 'professional'
        AND nullif(btrim(professional_name), '') IS NOT NULL
        AND char_length(btrim(professional_name)) <= 200
        AND nullif(btrim(professional_category), '') IS NOT NULL
        AND char_length(btrim(professional_category)) <= 200
        AND (professional_certification IS NULL OR char_length(btrim(professional_certification)) <= 200)
        AND tax_id IS NULL
        AND legal_representative_name IS NULL
      )
      OR
      (
        profile_type = 'individual'
        AND tax_id IS NULL
        AND legal_representative_name IS NULL
        AND professional_name IS NULL
        AND professional_category IS NULL
        AND professional_certification IS NULL
      )
    )
);

ALTER TABLE public.workspace_registration_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workspace_registration_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.workspace_registration_profiles TO authenticated;
GRANT ALL ON public.workspace_registration_profiles TO service_role;

CREATE POLICY workspace_registration_profiles_select_owner
  ON public.workspace_registration_profiles
  FOR SELECT TO authenticated
  USING (private.workspace_is_owner(workspace_id));

CREATE POLICY workspace_registration_profiles_insert_owner
  ON public.workspace_registration_profiles
  FOR INSERT TO authenticated
  WITH CHECK (private.workspace_is_owner(workspace_id));

CREATE POLICY workspace_registration_profiles_update_owner
  ON public.workspace_registration_profiles
  FOR UPDATE TO authenticated
  USING (private.workspace_is_owner(workspace_id))
  WITH CHECK (private.workspace_is_owner(workspace_id));

CREATE OR REPLACE FUNCTION public.create_fkt_workspace_with_profile(
  _name text,
  _profile_type text,
  _tax_id text DEFAULT NULL,
  _legal_representative_name text DEFAULT NULL,
  _professional_name text DEFAULT NULL,
  _professional_category text DEFAULT NULL,
  _professional_certification text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  _user_id uuid := auth.uid();
  _workspace_id uuid;
  _workspace_name text := nullif(btrim(_name), '');
  _normalized_tax_id text := nullif(btrim(_tax_id), '');
  _normalized_legal_name text := nullif(btrim(_legal_representative_name), '');
  _normalized_professional_name text := nullif(btrim(_professional_name), '');
  _normalized_professional_category text := nullif(btrim(_professional_category), '');
  _normalized_professional_certification text := nullif(btrim(_professional_certification), '');
  _trial_started_at timestamptz := clock_timestamp();
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  IF _workspace_name IS NULL OR char_length(_workspace_name) > 100 THEN
    RAISE EXCEPTION 'Workspace name must contain between 1 and 100 characters'
      USING ERRCODE = '22023';
  END IF;

  IF _profile_type NOT IN ('company', 'professional', 'individual') THEN
    RAISE EXCEPTION 'Invalid registration profile type' USING ERRCODE = '22023';
  END IF;

  IF _profile_type = 'company' AND (
    _normalized_tax_id IS NULL
    OR char_length(_normalized_tax_id) > 32
    OR _normalized_legal_name IS NULL
    OR char_length(_normalized_legal_name) > 200
    OR _normalized_professional_name IS NOT NULL
    OR _normalized_professional_category IS NOT NULL
    OR _normalized_professional_certification IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Company registration requires NIF and legal representative name'
      USING ERRCODE = '22023';
  ELSIF _profile_type = 'professional' AND (
    _normalized_professional_name IS NULL
    OR char_length(_normalized_professional_name) > 200
    OR _normalized_professional_category IS NULL
    OR char_length(_normalized_professional_category) > 200
    OR (_normalized_professional_certification IS NOT NULL AND char_length(_normalized_professional_certification) > 200)
    OR _normalized_tax_id IS NOT NULL
    OR _normalized_legal_name IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Professional registration requires name and category'
      USING ERRCODE = '22023';
  ELSIF _profile_type = 'individual' AND (
    _normalized_tax_id IS NOT NULL
    OR _normalized_legal_name IS NOT NULL
    OR _normalized_professional_name IS NOT NULL
    OR _normalized_professional_category IS NOT NULL
    OR _normalized_professional_certification IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Individual registration does not accept company or professional fields'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (SELECT 1 FROM public.workspaces w WHERE w.user_id = _user_id)
     OR EXISTS (SELECT 1 FROM public.workspace_members wm WHERE wm.user_id = _user_id) THEN
    RAISE EXCEPTION 'This account is already associated with a workspace'
      USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.workspaces (user_id, modulo, name)
  VALUES (_user_id, 'core', _workspace_name)
  RETURNING id INTO _workspace_id;

  INSERT INTO public.workspace_modules (workspace_id, module_slug, is_active, activated_by)
  VALUES (_workspace_id, 'core', true, _user_id);

  INSERT INTO public.user_workspace_preferences (workspace_id, user_id, active_module_slug)
  VALUES (_workspace_id, _user_id, 'core');

  INSERT INTO public.workspace_module_onboarding
    (workspace_id, module_slug, status, current_step, started_at, updated_at)
  VALUES (_workspace_id, 'core', 'in_progress', 'modules', _trial_started_at, _trial_started_at)
  ON CONFLICT (workspace_id, module_slug) DO NOTHING;

  INSERT INTO public.workspace_registration_profiles (
    workspace_id, profile_type, tax_id, legal_representative_name,
    professional_name, professional_category, professional_certification,
    trial_started_at, trial_expires_at
  ) VALUES (
    _workspace_id, _profile_type, _normalized_tax_id, _normalized_legal_name,
    _normalized_professional_name, _normalized_professional_category, _normalized_professional_certification,
    _trial_started_at, _trial_started_at + interval '12 months'
  );

  INSERT INTO public.countdown_events (workspace_id, title, target_date, settings)
  VALUES (
    _workspace_id,
    'Período gratuito do FKT Core',
    _trial_started_at + interval '12 months',
    jsonb_build_object(
      'colorTheme', '#2563eb',
      'showSeconds', true,
      'modeAfterEnd', 'finished',
      'systemEvent', 'core_trial'
    )
  );

  RETURN _workspace_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_fkt_workspace_with_profile(text, text, text, text, text, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_fkt_workspace_with_profile(text, text, text, text, text, text, text)
  TO authenticated;

-- The previous two-argument RPC would bypass the required registration profile.
REVOKE ALL ON FUNCTION public.create_workspace_with_module(text, text)
  FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.workspace_registration_profiles IS
  'Dados mínimos declarados no registo inicial e validade do período gratuito do FKT Core.';
COMMENT ON COLUMN public.workspace_registration_profiles.trial_started_at IS
  'Momento de conclusão da configuração inicial e criação do espaço gratuito.';
COMMENT ON COLUMN public.workspace_registration_profiles.trial_expires_at IS
  'Fim do período gratuito inicial de 12 meses; não constitui, isoladamente, mecanismo de bloqueio de acesso.';

COMMIT;
