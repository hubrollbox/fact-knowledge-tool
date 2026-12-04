-- FKT Compliance F1 — organisational profile and treatment register.
-- Local/CI migration candidate only. Does not activate the module or alter module slug constraints.
BEGIN;

CREATE TABLE public.compliance_profiles (
  workspace_id uuid PRIMARY KEY
    REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  legal_name text NOT NULL CHECK (char_length(btrim(legal_name)) BETWEEN 1 AND 200),
  trading_name text,
  country_code char(2) NOT NULL DEFAULT 'PT'
    CHECK (country_code ~ '^[A-Z]{2}$'),
  tax_id text,
  registered_address text,
  contact_email text,
  contact_phone text,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (trading_name IS NULL OR char_length(trading_name) <= 200),
  CHECK (tax_id IS NULL OR char_length(tax_id) <= 40),
  CHECK (registered_address IS NULL OR char_length(registered_address) <= 500),
  CHECK (contact_email IS NULL OR char_length(contact_email) <= 254),
  CHECK (contact_phone IS NULL OR char_length(contact_phone) <= 40)
);

CREATE TABLE public.compliance_treatments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL
    REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  reference text NOT NULL CHECK (char_length(btrim(reference)) BETWEEN 1 AND 40),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 200),
  description text,
  organisation_role text NOT NULL
    CHECK (organisation_role IN ('controller', 'processor')),
  purposes text[] NOT NULL DEFAULT '{}',
  data_subject_categories text[] NOT NULL DEFAULT '{}',
  personal_data_categories text[] NOT NULL DEFAULT '{}',
  recipient_categories text[] NOT NULL DEFAULT '{}',
  third_country_transfers boolean NOT NULL DEFAULT false,
  transfer_destinations text[] NOT NULL DEFAULT '{}',
  transfer_safeguards text,
  retention_period text,
  security_measures text,
  article_30_exception_claimed boolean NOT NULL DEFAULT false,
  article_30_exception_reason text,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'archived')),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT compliance_treatments_id_workspace_unique UNIQUE (id, workspace_id),
  CONSTRAINT compliance_treatments_reference_unique UNIQUE (workspace_id, reference),
  CONSTRAINT compliance_treatments_description_length CHECK (
    description IS NULL OR char_length(description) <= 5000
  ),
  CONSTRAINT compliance_treatments_transfer_consistency CHECK (
    (third_country_transfers = true)
    OR (
      cardinality(transfer_destinations) = 0
      AND transfer_safeguards IS NULL
    )
  ),
  CONSTRAINT compliance_treatments_exception_reason CHECK (
    article_30_exception_claimed = false
    OR nullif(btrim(article_30_exception_reason), '') IS NOT NULL
  )
);

CREATE TABLE public.compliance_treatment_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  treatment_id uuid NOT NULL,
  revision_number integer NOT NULL CHECK (revision_number > 0),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  change_reason text NOT NULL CHECK (char_length(btrim(change_reason)) BETWEEN 1 AND 1000),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT compliance_treatment_revisions_number_unique
    UNIQUE (treatment_id, revision_number),
  CONSTRAINT compliance_treatment_revisions_id_workspace_unique
    UNIQUE (id, workspace_id),
  CONSTRAINT compliance_treatment_revisions_treatment_fk
    FOREIGN KEY (treatment_id, workspace_id)
    REFERENCES public.compliance_treatments(id, workspace_id)
    ON DELETE RESTRICT
);

CREATE INDEX compliance_treatments_workspace_status_idx
  ON public.compliance_treatments (workspace_id, status, updated_at DESC);

CREATE INDEX compliance_treatment_revisions_workspace_created_idx
  ON public.compliance_treatment_revisions (workspace_id, created_at DESC);

ALTER TABLE public.compliance_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.compliance_treatments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.compliance_treatment_revisions ENABLE ROW LEVEL SECURITY;

CREATE POLICY compliance_profiles_read
  ON public.compliance_profiles FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));

CREATE POLICY compliance_treatments_read
  ON public.compliance_treatments FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));

CREATE POLICY compliance_treatment_revisions_read
  ON public.compliance_treatment_revisions FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));

REVOKE ALL ON public.compliance_profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.compliance_treatments FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.compliance_treatment_revisions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.compliance_profiles TO authenticated;
GRANT SELECT ON public.compliance_treatments TO authenticated;
GRANT SELECT ON public.compliance_treatment_revisions TO authenticated;

CREATE OR REPLACE FUNCTION private.compliance_save_treatment(
  _workspace_id uuid,
  _treatment_id uuid,
  _reference text,
  _name text,
  _description text,
  _organisation_role text,
  _purposes text[],
  _data_subject_categories text[],
  _personal_data_categories text[],
  _recipient_categories text[],
  _third_country_transfers boolean,
  _transfer_destinations text[],
  _transfer_safeguards text,
  _retention_period text,
  _security_measures text,
  _article_30_exception_claimed boolean,
  _article_30_exception_reason text,
  _status text,
  _change_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := auth.uid();
  _id uuid := coalesce(_treatment_id, gen_random_uuid());
  _revision integer;
  _snapshot jsonb;
  _module_active boolean;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  IF NOT private.workspace_can_write(_workspace_id) THEN
    RAISE EXCEPTION 'Workspace write access denied' USING ERRCODE = '42501';
  END IF;

  SELECT coalesce(wm.is_active, false)
    INTO _module_active
  FROM public.workspace_modules wm
  WHERE wm.workspace_id = _workspace_id
    AND wm.module_slug = 'compliance';

  IF NOT coalesce(_module_active, false) THEN
    RAISE EXCEPTION 'FKT Compliance is not active in this workspace'
      USING ERRCODE = '42501';
  END IF;

  IF nullif(btrim(_reference), '') IS NULL OR char_length(_reference) > 40
     OR nullif(btrim(_name), '') IS NULL OR char_length(_name) > 200
     OR (_description IS NOT NULL AND char_length(_description) > 5000)
     OR _organisation_role NOT IN ('controller', 'processor')
     OR _status NOT IN ('draft', 'active', 'archived')
     OR nullif(btrim(_change_reason), '') IS NULL
     OR char_length(_change_reason) > 1000 THEN
    RAISE EXCEPTION 'Invalid treatment data' USING ERRCODE = '22023';
  END IF;

  IF _organisation_role = 'controller'
     AND coalesce(cardinality(_purposes), 0) = 0 THEN
    RAISE EXCEPTION 'Purposes are required for a controller treatment'
      USING ERRCODE = '22023';
  END IF;

  IF NOT coalesce(_third_country_transfers, false)
     AND (
       coalesce(cardinality(_transfer_destinations), 0) > 0
       OR nullif(btrim(_transfer_safeguards), '') IS NOT NULL
     ) THEN
    RAISE EXCEPTION 'Transfer details require third-country transfers to be enabled'
      USING ERRCODE = '22023';
  END IF;

  IF coalesce(_article_30_exception_claimed, false)
     AND nullif(btrim(_article_30_exception_reason), '') IS NULL THEN
    RAISE EXCEPTION 'An exception reason is required'
      USING ERRCODE = '22023';
  END IF;

  IF _treatment_id IS NULL THEN
    INSERT INTO public.compliance_treatments (
      id, workspace_id, reference, name, description, organisation_role,
      purposes, data_subject_categories, personal_data_categories,
      recipient_categories, third_country_transfers, transfer_destinations,
      transfer_safeguards, retention_period, security_measures,
      article_30_exception_claimed, article_30_exception_reason,
      status, created_by
    ) VALUES (
      _id, _workspace_id, btrim(_reference), btrim(_name), _description,
      _organisation_role, coalesce(_purposes, '{}'),
      coalesce(_data_subject_categories, '{}'),
      coalesce(_personal_data_categories, '{}'),
      coalesce(_recipient_categories, '{}'),
      coalesce(_third_country_transfers, false),
      coalesce(_transfer_destinations, '{}'), _transfer_safeguards,
      _retention_period, _security_measures,
      coalesce(_article_30_exception_claimed, false),
      _article_30_exception_reason, coalesce(_status, 'draft'), _actor
    );
    _revision := 1;
  ELSE
    UPDATE public.compliance_treatments
    SET reference = btrim(_reference),
        name = btrim(_name),
        description = _description,
        organisation_role = _organisation_role,
        purposes = coalesce(_purposes, '{}'),
        data_subject_categories = coalesce(_data_subject_categories, '{}'),
        personal_data_categories = coalesce(_personal_data_categories, '{}'),
        recipient_categories = coalesce(_recipient_categories, '{}'),
        third_country_transfers = coalesce(_third_country_transfers, false),
        transfer_destinations = coalesce(_transfer_destinations, '{}'),
        transfer_safeguards = _transfer_safeguards,
        retention_period = _retention_period,
        security_measures = _security_measures,
        article_30_exception_claimed = coalesce(_article_30_exception_claimed, false),
        article_30_exception_reason = _article_30_exception_reason,
        status = coalesce(_status, 'draft'),
        updated_at = clock_timestamp()
    WHERE id = _id AND workspace_id = _workspace_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Treatment not found in this workspace'
        USING ERRCODE = 'P0002';
    END IF;

    SELECT coalesce(max(r.revision_number), 0) + 1
      INTO _revision
    FROM public.compliance_treatment_revisions r
    WHERE r.treatment_id = _id AND r.workspace_id = _workspace_id;
  END IF;

  SELECT jsonb_build_object(
    'id', t.id,
    'workspace_id', t.workspace_id,
    'reference', t.reference,
    'name', t.name,
    'description', t.description,
    'organisation_role', t.organisation_role,
    'purposes', t.purposes,
    'data_subject_categories', t.data_subject_categories,
    'personal_data_categories', t.personal_data_categories,
    'recipient_categories', t.recipient_categories,
    'third_country_transfers', t.third_country_transfers,
    'transfer_destinations', t.transfer_destinations,
    'transfer_safeguards', t.transfer_safeguards,
    'retention_period', t.retention_period,
    'security_measures', t.security_measures,
    'article_30_exception_claimed', t.article_30_exception_claimed,
    'article_30_exception_reason', t.article_30_exception_reason,
    'status', t.status,
    'updated_at', t.updated_at
  ) INTO _snapshot
  FROM public.compliance_treatments t
  WHERE t.id = _id AND t.workspace_id = _workspace_id;

  INSERT INTO public.compliance_treatment_revisions (
    workspace_id, treatment_id, revision_number, snapshot,
    change_reason, created_by
  ) VALUES (
    _workspace_id, _id, _revision, _snapshot, btrim(_change_reason), _actor
  );

  RETURN _id;
END;
$function$;

REVOKE ALL ON FUNCTION private.compliance_save_treatment(
  uuid, uuid, text, text, text, text, text[], text[], text[], text[],
  boolean, text[], text, text, text, boolean, text, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.compliance_save_treatment(
  uuid, uuid, text, text, text, text, text[], text[], text[], text[],
  boolean, text[], text, text, text, boolean, text, text, text
) TO authenticated;

CREATE OR REPLACE FUNCTION public.compliance_save_treatment(
  _workspace_id uuid,
  _treatment_id uuid,
  _reference text,
  _name text,
  _description text,
  _organisation_role text,
  _purposes text[],
  _data_subject_categories text[],
  _personal_data_categories text[],
  _recipient_categories text[],
  _third_country_transfers boolean,
  _transfer_destinations text[],
  _transfer_safeguards text,
  _retention_period text,
  _security_measures text,
  _article_30_exception_claimed boolean,
  _article_30_exception_reason text,
  _status text,
  _change_reason text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.compliance_save_treatment(
    _workspace_id, _treatment_id, _reference, _name, _description,
    _organisation_role, _purposes, _data_subject_categories,
    _personal_data_categories, _recipient_categories,
    _third_country_transfers, _transfer_destinations, _transfer_safeguards,
    _retention_period, _security_measures, _article_30_exception_claimed,
    _article_30_exception_reason, _status, _change_reason
  );
$function$;

REVOKE ALL ON FUNCTION public.compliance_save_treatment(
  uuid, uuid, text, text, text, text, text[], text[], text[], text[],
  boolean, text[], text, text, text, boolean, text, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.compliance_save_treatment(
  uuid, uuid, text, text, text, text, text[], text[], text[], text[],
  boolean, text[], text, text, text, boolean, text, text, text
) TO authenticated;


CREATE OR REPLACE FUNCTION private.compliance_save_profile(
  _workspace_id uuid,
  _legal_name text,
  _trading_name text,
  _country_code text,
  _tax_id text,
  _registered_address text,
  _contact_email text,
  _contact_phone text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := auth.uid();
  _module_active boolean;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  IF NOT private.workspace_can_write(_workspace_id) THEN
    RAISE EXCEPTION 'Workspace write access denied' USING ERRCODE = '42501';
  END IF;

  SELECT coalesce(wm.is_active, false)
    INTO _module_active
  FROM public.workspace_modules wm
  WHERE wm.workspace_id = _workspace_id
    AND wm.module_slug = 'compliance';

  IF NOT coalesce(_module_active, false) THEN
    RAISE EXCEPTION 'FKT Compliance is not active in this workspace'
      USING ERRCODE = '42501';
  END IF;

  IF nullif(btrim(_legal_name), '') IS NULL OR char_length(_legal_name) > 200
     OR coalesce(_country_code, '') !~ '^[A-Z]{2}     OR (_trading_name IS NOT NULL AND char_length(_trading_name) > 200)
     OR (_tax_id IS NOT NULL AND char_length(_tax_id) > 40)
     OR (_registered_address IS NOT NULL AND char_length(_registered_address) > 500)
     OR (_contact_email IS NOT NULL AND char_length(_contact_email) > 254)
     OR (_contact_phone IS NOT NULL AND char_length(_contact_phone) > 40) THEN
    RAISE EXCEPTION 'Invalid organisation profile data' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.compliance_profiles (
    workspace_id, legal_name, trading_name, country_code, tax_id,
    registered_address, contact_email, contact_phone, created_by
  ) VALUES (
    _workspace_id, btrim(_legal_name), nullif(btrim(_trading_name), ''),
    _country_code, nullif(btrim(_tax_id), ''),
    nullif(btrim(_registered_address), ''),
    nullif(btrim(_contact_email), ''), nullif(btrim(_contact_phone), ''),
    _actor
  )
  ON CONFLICT (workspace_id) DO UPDATE SET
    legal_name = EXCLUDED.legal_name,
    trading_name = EXCLUDED.trading_name,
    country_code = EXCLUDED.country_code,
    tax_id = EXCLUDED.tax_id,
    registered_address = EXCLUDED.registered_address,
    contact_email = EXCLUDED.contact_email,
    contact_phone = EXCLUDED.contact_phone,
    updated_at = clock_timestamp();
END;
$function$;

REVOKE ALL ON FUNCTION private.compliance_save_profile(uuid, text, text, text, text, text, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.compliance_save_profile(uuid, text, text, text, text, text, text, text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.compliance_save_profile(
  _workspace_id uuid,
  _legal_name text,
  _trading_name text,
  _country_code text,
  _tax_id text,
  _registered_address text,
  _contact_email text,
  _contact_phone text
)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.compliance_save_profile(
    _workspace_id, _legal_name, _trading_name, _country_code, _tax_id,
    _registered_address, _contact_email, _contact_phone
  );
$function$;

REVOKE ALL ON FUNCTION public.compliance_save_profile(uuid, text, text, text, text, text, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.compliance_save_profile(uuid, text, text, text, text, text, text, text)
  TO authenticated;

COMMIT;

     OR (_trading_name IS NOT NULL AND char_length(_trading_name) > 200)
     OR (_tax_id IS NOT NULL AND char_length(_tax_id) > 40)
     OR (_registered_address IS NOT NULL AND char_length(_registered_address) > 500)
     OR (_contact_email IS NOT NULL AND char_length(_contact_email) > 254)
     OR (_contact_phone IS NOT NULL AND char_length(_contact_phone) > 40) THEN
    RAISE EXCEPTION 'Invalid organisation profile data' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.compliance_profiles (
    workspace_id, legal_name, trading_name, country_code, tax_id,
    registered_address, contact_email, contact_phone, created_by
  ) VALUES (
    _workspace_id, btrim(_legal_name), nullif(btrim(_trading_name), ''),
    _country_code, nullif(btrim(_tax_id), ''),
    nullif(btrim(_registered_address), ''),
    nullif(btrim(_contact_email), ''), nullif(btrim(_contact_phone), ''),
    _actor
  )
  ON CONFLICT (workspace_id) DO UPDATE SET
    legal_name = EXCLUDED.legal_name,
    trading_name = EXCLUDED.trading_name,
    country_code = EXCLUDED.country_code,
    tax_id = EXCLUDED.tax_id,
    registered_address = EXCLUDED.registered_address,
    contact_email = EXCLUDED.contact_email,
    contact_phone = EXCLUDED.contact_phone,
    updated_at = clock_timestamp();
END;
$function$;

REVOKE ALL ON FUNCTION private.compliance_save_profile(uuid, text, text, text, text, text, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.compliance_save_profile(uuid, text, text, text, text, text, text, text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.compliance_save_profile(
  _workspace_id uuid,
  _legal_name text,
  _trading_name text,
  _country_code text,
  _tax_id text,
  _registered_address text,
  _contact_email text,
  _contact_phone text
)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.compliance_save_profile(
    _workspace_id, _legal_name, _trading_name, _country_code, _tax_id,
    _registered_address, _contact_email, _contact_phone
  );
$function$;

REVOKE ALL ON FUNCTION public.compliance_save_profile(uuid, text, text, text, text, text, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.compliance_save_profile(uuid, text, text, text, text, text, text, text)
  TO authenticated;

COMMIT;
