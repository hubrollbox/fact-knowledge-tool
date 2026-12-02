-- FKT Perito phase 5: controlled creation RPCs.
-- These operations remain dormant until an authorised administrator activates
-- the Perito module for the target workspace.
BEGIN;

CREATE OR REPLACE FUNCTION private.perito_assert_workspace_write(_workspace_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Sessão autenticada obrigatória'
      USING ERRCODE = '42501';
  END IF;

  IF NOT private.workspace_can_write(_workspace_id) THEN
    RAISE EXCEPTION 'Sem permissão de escrita neste workspace'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.workspace_modules wm
    WHERE wm.workspace_id = _workspace_id
      AND wm.module_slug = 'perito'
      AND wm.is_active = true
  ) THEN
    RAISE EXCEPTION 'O módulo FKT Perito não está activo neste workspace'
      USING ERRCODE = '55000';
  END IF;

  RETURN _actor;
END;
$function$;

CREATE OR REPLACE FUNCTION private.perito_create_case(
  _workspace_id uuid,
  _reference text,
  _title text,
  _scope text DEFAULT NULL,
  _received_at timestamptz DEFAULT NULL,
  _due_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _case_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF length(btrim(coalesce(_reference, ''))) NOT BETWEEN 1 AND 64
    OR length(btrim(coalesce(_title, ''))) NOT BETWEEN 2 AND 240 THEN
    RAISE EXCEPTION 'Referência ou título do processo inválido'
      USING ERRCODE = '22023';
  END IF;

  IF _due_at IS NOT NULL AND _received_at IS NOT NULL AND _due_at < _received_at THEN
    RAISE EXCEPTION 'A data limite não pode anteceder a recepção do processo'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.perito_cases (
    workspace_id, reference, title, status, scope,
    received_at, due_at, created_by, created_at, updated_at
  ) VALUES (
    _workspace_id, btrim(_reference), btrim(_title), 'draft', _scope,
    _received_at, _due_at, _actor, clock_timestamp(), clock_timestamp()
  )
  RETURNING id INTO _case_id;

  RETURN _case_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.perito_create_property(
  _workspace_id uuid,
  _address text,
  _postal_code text DEFAULT NULL,
  _locality text DEFAULT NULL,
  _property_type text DEFAULT 'unknown',
  _description text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _property_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF length(btrim(coalesce(_address, ''))) NOT BETWEEN 3 AND 300 THEN
    RAISE EXCEPTION 'A morada do imóvel é obrigatória e deve ser válida'
      USING ERRCODE = '22023';
  END IF;

  IF coalesce(_property_type, 'unknown') NOT IN
    ('residential', 'commercial', 'industrial', 'mixed', 'land', 'other', 'unknown') THEN
    RAISE EXCEPTION 'Tipo de imóvel inválido'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.perito_properties (
    workspace_id, address, postal_code, locality, property_type,
    description, created_by, created_at, updated_at
  ) VALUES (
    _workspace_id, btrim(_address), nullif(btrim(_postal_code), ''),
    nullif(btrim(_locality), ''), coalesce(_property_type, 'unknown'),
    _description, _actor, clock_timestamp(), clock_timestamp()
  )
  RETURNING id INTO _property_id;

  RETURN _property_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.perito_link_case_property(
  _workspace_id uuid,
  _case_id uuid,
  _property_id uuid,
  _is_primary boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _link_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF NOT EXISTS (
    SELECT 1 FROM public.perito_cases c
    WHERE c.id = _case_id AND c.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Processo inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.perito_properties p
    WHERE p.id = _property_id AND p.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Imóvel inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  INSERT INTO public.perito_case_properties (
    workspace_id, case_id, property_id, is_primary, created_at
  ) VALUES (
    _workspace_id, _case_id, _property_id, coalesce(_is_primary, false),
    clock_timestamp()
  )
  RETURNING id INTO _link_id;

  RETURN _link_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_assert_workspace_write(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.perito_create_case(uuid,text,text,text,timestamptz,timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.perito_create_property(uuid,text,text,text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.perito_link_case_property(uuid,uuid,uuid,boolean) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.perito_assert_workspace_write(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_create_case(uuid,text,text,text,timestamptz,timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_create_property(uuid,text,text,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_link_case_property(uuid,uuid,uuid,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.perito_create_case(
  _workspace_id uuid,
  _reference text,
  _title text,
  _scope text DEFAULT NULL,
  _received_at timestamptz DEFAULT NULL,
  _due_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_create_case(
    _workspace_id, _reference, _title, _scope, _received_at, _due_at
  );
$function$;

CREATE OR REPLACE FUNCTION public.perito_create_property(
  _workspace_id uuid,
  _address text,
  _postal_code text DEFAULT NULL,
  _locality text DEFAULT NULL,
  _property_type text DEFAULT 'unknown',
  _description text DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_create_property(
    _workspace_id, _address, _postal_code, _locality, _property_type, _description
  );
$function$;

CREATE OR REPLACE FUNCTION public.perito_link_case_property(
  _workspace_id uuid,
  _case_id uuid,
  _property_id uuid,
  _is_primary boolean DEFAULT false
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_link_case_property(
    _workspace_id, _case_id, _property_id, _is_primary
  );
$function$;

REVOKE ALL ON FUNCTION public.perito_create_case(uuid,text,text,text,timestamptz,timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.perito_create_property(uuid,text,text,text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.perito_link_case_property(uuid,uuid,uuid,boolean) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.perito_create_case(uuid,text,text,text,timestamptz,timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.perito_create_property(uuid,text,text,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.perito_link_case_property(uuid,uuid,uuid,boolean) TO authenticated;

COMMENT ON FUNCTION public.perito_create_case(uuid,text,text,text,timestamptz,timestamptz) IS
  'Cria um processo Perito; exige escrita no workspace e módulo Perito activo.';
COMMENT ON FUNCTION public.perito_create_property(uuid,text,text,text,text,text) IS
  'Cria um imóvel Perito; exige escrita no workspace e módulo Perito activo.';
COMMENT ON FUNCTION public.perito_link_case_property(uuid,uuid,uuid,boolean) IS
  'Associa imóvel a processo Perito no mesmo workspace; exige módulo activo e escrita.';

COMMIT;
