-- FKT Perito: assignment is the authorization boundary for Field users.
-- Workspace members retain existing Office access. A non-member assigned to an
-- inspection can read only that inspection and its directly related records.
BEGIN;

CREATE OR REPLACE FUNCTION private.perito_user_can_read_inspection(
  _inspection_id uuid,
  _workspace_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.workspace_module_is_active(_workspace_id, 'perito')
    AND EXISTS (
      SELECT 1
      FROM public.perito_inspections i
      WHERE i.id = _inspection_id
        AND i.workspace_id = _workspace_id
        AND i.lead_technician_id = (SELECT auth.uid())
    );
$function$;

CREATE OR REPLACE FUNCTION private.perito_user_can_read_case(
  _case_id uuid,
  _workspace_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.workspace_module_is_active(_workspace_id, 'perito')
    AND EXISTS (
      SELECT 1
      FROM public.perito_inspections i
      WHERE i.case_id = _case_id
        AND i.workspace_id = _workspace_id
        AND i.lead_technician_id = (SELECT auth.uid())
    );
$function$;

CREATE OR REPLACE FUNCTION private.perito_user_can_read_observation(
  _observation_id uuid,
  _workspace_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.workspace_module_is_active(_workspace_id, 'perito')
    AND EXISTS (
      SELECT 1
      FROM public.perito_observations o
      JOIN public.perito_inspections i
        ON i.id = o.inspection_id AND i.workspace_id = o.workspace_id
      WHERE o.id = _observation_id
        AND o.workspace_id = _workspace_id
        AND i.lead_technician_id = (SELECT auth.uid())
    );
$function$;

CREATE OR REPLACE FUNCTION private.perito_user_can_read_property(
  _property_id uuid,
  _workspace_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.workspace_module_is_active(_workspace_id, 'perito')
    AND EXISTS (
      SELECT 1
      FROM public.perito_case_properties cp
      JOIN public.perito_inspections i
        ON i.case_id = cp.case_id AND i.workspace_id = cp.workspace_id
      WHERE cp.property_id = _property_id
        AND cp.workspace_id = _workspace_id
        AND i.lead_technician_id = (SELECT auth.uid())
    );
$function$;

CREATE OR REPLACE FUNCTION private.perito_user_can_read_amendment(
  _amendment_id uuid,
  _workspace_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.workspace_module_is_active(_workspace_id, 'perito')
    AND EXISTS (
      SELECT 1
      FROM public.perito_record_amendments a
      WHERE a.id = _amendment_id
        AND a.workspace_id = _workspace_id
        AND (
          (a.observation_id IS NOT NULL AND private.perito_user_can_read_observation(a.observation_id, _workspace_id))
          OR (a.measurement_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.perito_measurements m
            WHERE m.id = a.measurement_id AND m.workspace_id = _workspace_id
              AND private.perito_user_can_read_observation(m.observation_id, _workspace_id)
          ))
          OR (a.analysis_entry_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.perito_analysis_entries x
            WHERE x.id = a.analysis_entry_id AND x.workspace_id = _workspace_id
              AND private.perito_user_can_read_observation(x.observation_id, _workspace_id)
          ))
        )
    );
$function$;

REVOKE ALL ON FUNCTION private.perito_user_can_read_inspection(uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.perito_user_can_read_case(uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.perito_user_can_read_observation(uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.perito_user_can_read_property(uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.perito_user_can_read_amendment(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.perito_user_can_read_inspection(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_user_can_read_case(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_user_can_read_observation(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_user_can_read_property(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_user_can_read_amendment(uuid,uuid) TO authenticated;

DROP POLICY IF EXISTS perito_cases_workspace_select ON public.perito_cases;
CREATE POLICY perito_cases_workspace_select ON public.perito_cases
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  OR private.perito_user_can_read_case(id, workspace_id)
);

DROP POLICY IF EXISTS perito_properties_workspace_select ON public.perito_properties;
CREATE POLICY perito_properties_workspace_select ON public.perito_properties
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  OR private.perito_user_can_read_property(id, workspace_id)
);

DROP POLICY IF EXISTS perito_case_properties_workspace_select ON public.perito_case_properties;
CREATE POLICY perito_case_properties_workspace_select ON public.perito_case_properties
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  OR private.perito_user_can_read_case(case_id, workspace_id)
);

DROP POLICY IF EXISTS perito_inspections_workspace_select ON public.perito_inspections;
CREATE POLICY perito_inspections_workspace_select ON public.perito_inspections
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  OR private.perito_user_can_read_inspection(id, workspace_id)
);

DROP POLICY IF EXISTS perito_inspection_areas_workspace_select ON public.perito_inspection_areas;
CREATE POLICY perito_inspection_areas_workspace_select ON public.perito_inspection_areas
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  OR private.perito_user_can_read_inspection(inspection_id, workspace_id)
);

DROP POLICY IF EXISTS perito_observations_workspace_select ON public.perito_observations;
CREATE POLICY perito_observations_workspace_select ON public.perito_observations
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  OR private.perito_user_can_read_inspection(inspection_id, workspace_id)
);

DROP POLICY IF EXISTS perito_evidence_workspace_select ON public.perito_evidence;
CREATE POLICY perito_evidence_workspace_select ON public.perito_evidence
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  OR (
    private.perito_user_can_read_observation(observation_id, workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'perito')
  )
);

DROP POLICY IF EXISTS perito_measurements_workspace_select ON public.perito_measurements;
CREATE POLICY perito_measurements_workspace_select ON public.perito_measurements
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  OR private.perito_user_can_read_observation(observation_id, workspace_id)
);

DROP POLICY IF EXISTS perito_analysis_entries_workspace_select ON public.perito_analysis_entries;
CREATE POLICY perito_analysis_entries_workspace_select ON public.perito_analysis_entries
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  OR private.perito_user_can_read_observation(observation_id, workspace_id)
);

DROP POLICY IF EXISTS perito_record_amendments_workspace_select ON public.perito_record_amendments;
CREATE POLICY perito_record_amendments_workspace_select ON public.perito_record_amendments
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  OR private.perito_user_can_read_amendment(id, workspace_id)
);

-- Field users are authenticated users, not workspace members. Assignment grants
-- scoped read access; it does not grant write access or any Core/module role.
CREATE OR REPLACE FUNCTION private.perito_assign_inspection(
  _workspace_id uuid,
  _inspection_id uuid,
  _technician_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _assigned_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF NOT EXISTS (
    SELECT 1 FROM public.perito_inspections i
    WHERE i.id = _inspection_id AND i.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Vistoria inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  IF _technician_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM auth.users u WHERE u.id = _technician_id
  ) THEN
    RAISE EXCEPTION 'O técnico tem de possuir uma conta autenticada existente'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.perito_inspections
  SET lead_technician_id = _technician_id,
      updated_at = clock_timestamp()
  WHERE id = _inspection_id
    AND workspace_id = _workspace_id
  RETURNING lead_technician_id INTO _assigned_id;

  RETURN _assigned_id;
END;
$function$;

COMMENT ON FUNCTION public.perito_assign_inspection(uuid,uuid,uuid) IS
  'Atribui uma vistoria a uma conta autenticada existente. A atribuição concede leitura apenas da vistoria e dos registos directamente associados; não concede membership nem escrita.';

COMMENT ON FUNCTION private.perito_user_can_read_inspection(uuid,uuid) IS
  'Autoriza leitura Campo apenas quando a vistoria está atribuída ao utilizador autenticado e o módulo Perito está activo.';
COMMENT ON FUNCTION private.perito_user_can_read_case(uuid,uuid) IS
  'Autoriza leitura Campo de um processo apenas quando existe uma vistoria atribuída ao utilizador autenticado.';
COMMENT ON FUNCTION private.perito_user_can_read_observation(uuid,uuid) IS
  'Autoriza leitura Campo de uma observação apenas quando pertence a uma vistoria atribuída ao utilizador autenticado.';
COMMENT ON FUNCTION private.perito_user_can_read_property(uuid,uuid) IS
  'Autoriza leitura Campo de um imóvel apenas quando está associado a um processo com vistoria atribuída ao utilizador autenticado.';

DROP POLICY IF EXISTS "FKT Perito evidence read" ON storage.objects;
CREATE POLICY "FKT Perito evidence read"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'fkt-perito-evidence'
  AND CASE
    WHEN split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND split_part(name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND split_part(name, '/', 3) ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$'
      AND split_part(name, '/', 4) = ''
    THEN private.workspace_module_is_active(split_part(name, '/', 1)::uuid, 'perito')
      AND EXISTS (
        SELECT 1 FROM public.perito_evidence e
        WHERE e.workspace_id = split_part(name, '/', 1)::uuid
          AND e.observation_id = split_part(name, '/', 2)::uuid
          AND e.storage_bucket = bucket_id
          AND e.storage_path = name
          AND (
            private.workspace_can_read(e.workspace_id)
            OR private.perito_user_can_read_observation(e.observation_id, e.workspace_id)
          )
      )
    ELSE false
  END
);

COMMIT;
