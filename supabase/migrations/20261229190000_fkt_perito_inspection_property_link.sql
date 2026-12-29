-- FKT Vistoria: bind each inspection to the property it actually concerns.
-- Existing inspections are backfilled only when their case has exactly one property.
BEGIN;

ALTER TABLE public.perito_case_properties
  ADD CONSTRAINT perito_case_properties_workspace_case_property_unique
  UNIQUE (workspace_id, case_id, property_id);

ALTER TABLE public.perito_inspections
  ADD COLUMN property_id uuid;

UPDATE public.perito_inspections i
SET property_id = (
  SELECT cp.property_id
  FROM public.perito_case_properties cp
  WHERE cp.workspace_id = i.workspace_id
    AND cp.case_id = i.case_id
  GROUP BY cp.property_id
  HAVING count(*) = 1
)
WHERE (
  SELECT count(*)
  FROM public.perito_case_properties cp
  WHERE cp.workspace_id = i.workspace_id
    AND cp.case_id = i.case_id
) = 1;

ALTER TABLE public.perito_inspections
  ADD CONSTRAINT perito_inspections_property_in_case_fk
  FOREIGN KEY (workspace_id, case_id, property_id)
  REFERENCES public.perito_case_properties (workspace_id, case_id, property_id)
  ON DELETE RESTRICT;

CREATE INDEX perito_inspections_workspace_property_time_idx
  ON public.perito_inspections (workspace_id, property_id, performed_at DESC)
  WHERE property_id IS NOT NULL;

CREATE OR REPLACE FUNCTION private.perito_create_inspection(
  _workspace_id uuid,
  _case_id uuid,
  _scheduled_at timestamptz,
  _methodology text,
  _limitations text,
  _property_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _inspection_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF NOT EXISTS (
    SELECT 1 FROM public.perito_cases c
    WHERE c.id = _case_id AND c.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Processo inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  IF _property_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.perito_case_properties cp
    WHERE cp.workspace_id = _workspace_id
      AND cp.case_id = _case_id
      AND cp.property_id = _property_id
  ) THEN
    RAISE EXCEPTION 'O imóvel seleccionado não está associado a este processo'
      USING ERRCODE = '23503';
  END IF;

  INSERT INTO public.perito_inspections (
    workspace_id, case_id, property_id, status, scheduled_at, methodology,
    limitations, created_by, created_at, updated_at
  ) VALUES (
    _workspace_id, _case_id, _property_id, 'planned', _scheduled_at,
    nullif(btrim(_methodology), ''), nullif(btrim(_limitations), ''),
    _actor, clock_timestamp(), clock_timestamp()
  )
  RETURNING id INTO _inspection_id;

  RETURN _inspection_id;
END;
$function$;


CREATE OR REPLACE FUNCTION private.perito_create_inspection(
  _workspace_id uuid,
  _case_id uuid,
  _scheduled_at timestamptz DEFAULT NULL,
  _methodology text DEFAULT NULL,
  _limitations text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _property_id uuid;
BEGIN
  SELECT CASE WHEN count(*) = 1 THEN min(cp.property_id::text)::uuid ELSE NULL END
  INTO _property_id
  FROM public.perito_case_properties cp
  WHERE cp.workspace_id = _workspace_id
    AND cp.case_id = _case_id;

  RETURN private.perito_create_inspection(
    _workspace_id, _case_id, _scheduled_at, _methodology, _limitations, _property_id
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_create_inspection(uuid,uuid,timestamptz,text,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.perito_create_inspection(uuid,uuid,timestamptz,text,text,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.perito_create_inspection(
  _workspace_id uuid,
  _case_id uuid,
  _scheduled_at timestamptz,
  _methodology text,
  _limitations text,
  _property_id uuid
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_create_inspection(
    _workspace_id, _case_id, _scheduled_at, _methodology, _limitations, _property_id
  );
$function$;

REVOKE ALL ON FUNCTION public.perito_create_inspection(uuid,uuid,timestamptz,text,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_create_inspection(uuid,uuid,timestamptz,text,text,uuid) TO authenticated;


CREATE OR REPLACE FUNCTION private.perito_assign_inspection_property(
  _workspace_id uuid,
  _inspection_id uuid,
  _property_id uuid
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

  SELECT i.case_id INTO _case_id
  FROM public.perito_inspections i
  WHERE i.id = _inspection_id AND i.workspace_id = _workspace_id
  FOR UPDATE;

  IF _case_id IS NULL THEN
    RAISE EXCEPTION 'Vistoria inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.perito_case_properties cp
    WHERE cp.workspace_id = _workspace_id
      AND cp.case_id = _case_id
      AND cp.property_id = _property_id
  ) THEN
    RAISE EXCEPTION 'O imóvel seleccionado não está associado ao processo da vistoria'
      USING ERRCODE = '23503';
  END IF;

  UPDATE public.perito_inspections
  SET property_id = _property_id, updated_at = clock_timestamp()
  WHERE id = _inspection_id
    AND workspace_id = _workspace_id
    AND property_id IS NULL;

  IF FOUND OR EXISTS (
    SELECT 1 FROM public.perito_inspections i
    WHERE i.id = _inspection_id
      AND i.workspace_id = _workspace_id
      AND i.property_id = _property_id
  ) THEN
    RETURN _inspection_id;
  END IF;

  RAISE EXCEPTION 'Esta vistoria já está associada a outro imóvel; a associação não pode ser substituída.'
    USING ERRCODE = '23514';
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_assign_inspection_property(uuid,uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.perito_assign_inspection_property(uuid,uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.perito_assign_inspection_property(
  _workspace_id uuid,
  _inspection_id uuid,
  _property_id uuid
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_assign_inspection_property(
    _workspace_id, _inspection_id, _property_id
  );
$function$;

REVOKE ALL ON FUNCTION public.perito_assign_inspection_property(uuid,uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_assign_inspection_property(uuid,uuid,uuid) TO authenticated;

COMMENT ON COLUMN public.perito_inspections.property_id IS
  'Imóvel explicitamente abrangido pela vistoria; tem de estar associado ao mesmo processo e workspace.';

COMMIT;
