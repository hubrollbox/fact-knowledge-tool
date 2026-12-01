-- FKT Inspect: establishment-local dates for package openings.
-- Existing establishments remain unset until an authorised manager confirms
-- their IANA time zone. Package openings are blocked until that is configured.

ALTER TABLE public.inspect_establishments
  ADD COLUMN IF NOT EXISTS time_zone text NULL;

COMMENT ON COLUMN public.inspect_establishments.time_zone IS
  'IANA time zone used to interpret establishment-local calendar dates (for example Europe/Lisbon). NULL means not configured; date-sensitive operations must be blocked.';

GRANT UPDATE (time_zone) ON public.inspect_establishments TO authenticated;

CREATE OR REPLACE FUNCTION private.inspect_validate_establishment_timezone()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_workspace_id uuid;
BEGIN
  -- Ordinary portfolio creation may omit the optional time zone. Clearing an
  -- already configured value remains a privileged configuration operation.
  IF TG_OP = 'INSERT' AND NEW.time_zone IS NULL THEN
    RETURN NEW;
  END IF;

  -- Workspace owners/admins and active establishment managers may configure
  -- or clear the time zone. Trusted service-role operations remain possible.
  IF auth.uid() IS NOT NULL THEN
    SELECT io.workspace_id
      INTO v_workspace_id
    FROM public.inspect_organisations io
    WHERE io.id = NEW.inspect_organisation_id;

    IF v_workspace_id IS NULL
       OR (
         private.workspace_role_for_current_user(v_workspace_id)
           NOT IN ('owner', 'admin')
         AND NOT private.inspect_has_active_establishment_role(
           NEW.inspect_organisation_id,
           NEW.id,
           ARRAY['manager']::text[]
         )
       ) THEN
      RAISE EXCEPTION 'Só o proprietário, administrador ou gerente pode definir o fuso horário'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NEW.time_zone IS NULL THEN
    RETURN NEW;
  END IF;

  IF length(btrim(NEW.time_zone)) = 0
     OR NOT EXISTS (
       SELECT 1
       FROM pg_catalog.pg_timezone_names z
       WHERE z.name = NEW.time_zone
     ) THEN
    RAISE EXCEPTION 'Indique um fuso horário IANA válido (por exemplo Europe/Lisbon)'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_validate_establishment_timezone()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER inspect_establishments_timezone_validate
  BEFORE INSERT OR UPDATE OF time_zone
  ON public.inspect_establishments
  FOR EACH ROW
  EXECUTE FUNCTION private.inspect_validate_establishment_timezone();

-- Existing portfolio policy only allowed workspace writers. Extend it to
-- active Inspect establishment managers for this single configuration field.
DROP POLICY IF EXISTS inspect_establishments_update
  ON public.inspect_establishments;

CREATE POLICY inspect_establishments_update
  ON public.inspect_establishments
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_establishments.inspect_organisation_id
        AND (
          private.workspace_can_write(io.workspace_id)
          OR private.inspect_has_active_establishment_role(
            inspect_establishments.inspect_organisation_id,
            inspect_establishments.id,
            ARRAY['manager']::text[]
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_establishments.inspect_organisation_id
        AND (
          private.workspace_can_write(io.workspace_id)
          OR private.inspect_has_active_establishment_role(
            inspect_establishments.inspect_organisation_id,
            inspect_establishments.id,
            ARRAY['manager']::text[]
          )
        )
    )
  );

-- Remove the session-time-zone-dependent CHECK from the earlier foundation.
DO $migration$
DECLARE
  v_constraint record;
BEGIN
  FOR v_constraint IN
    SELECT conname
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.inspect_lot_openings'::regclass
      AND contype = 'c'
      AND pg_catalog.pg_get_constraintdef(oid) ILIKE '%use_by_date%'
      AND pg_catalog.pg_get_constraintdef(oid) ILIKE '%opened_at%'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.inspect_lot_openings DROP CONSTRAINT %I',
      v_constraint.conname
    );
  END LOOP;
END;
$migration$;

CREATE OR REPLACE FUNCTION private.inspect_validate_lot_opening_date()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_time_zone text;
  v_opened_local_date date;
BEGIN
  SELECT e.time_zone
    INTO v_time_zone
  FROM public.inspect_establishments e
  WHERE e.id = NEW.establishment_id
    AND e.inspect_organisation_id = NEW.inspect_organisation_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Estabelecimento da abertura não encontrado'
      USING ERRCODE = '23503';
  END IF;

  IF v_time_zone IS NULL THEN
    RAISE EXCEPTION 'Configure primeiro o fuso horário IANA do estabelecimento'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_timezone_names z
    WHERE z.name = v_time_zone
  ) THEN
    RAISE EXCEPTION 'O fuso horário do estabelecimento deixou de ser válido'
      USING ERRCODE = '22023';
  END IF;

  v_opened_local_date := (NEW.opened_at AT TIME ZONE v_time_zone)::date;

  IF NEW.use_by_date < v_opened_local_date THEN
    RAISE EXCEPTION 'A data de utilização não pode ser anterior à data local de abertura (%).',
      v_opened_local_date
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_validate_lot_opening_date()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER inspect_lot_openings_timezone_validate
  BEFORE INSERT ON public.inspect_lot_openings
  FOR EACH ROW
  EXECUTE FUNCTION private.inspect_validate_lot_opening_date();

COMMENT ON FUNCTION private.inspect_validate_lot_opening_date() IS
  'Valida a data de utilização contra a data civil local do estabelecimento; exige timezone IANA configurado e não calcula prazo de conservação.';

-- The trigger is the authoritative integrity boundary for both the RPC and
-- trusted writes. Remove the duplicate session-dependent cast from the RPC.
CREATE OR REPLACE FUNCTION public.inspect_record_package_opening(
 _lot_id uuid,_opened_at timestamptz,_opened_quantity numeric,_unit_code text,
 _use_by_date date,_basis_type text,_basis_reference text,_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
 v_actor uuid := auth.uid();
 v_lot public.inspect_lots%ROWTYPE;
 v_opening_id uuid;
BEGIN
 IF v_actor IS NULL THEN
   RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501';
 END IF;

 SELECT *
   INTO v_lot
 FROM public.inspect_lots
 WHERE id = _lot_id
 FOR UPDATE;

 IF NOT FOUND THEN
   RAISE EXCEPTION 'Lote não encontrado' USING ERRCODE = 'P0002';
 END IF;

 IF v_lot.status <> 'active' THEN
   RAISE EXCEPTION 'Só é possível abrir um lote activo' USING ERRCODE = 'check_violation';
 END IF;

 IF NOT private.inspect_has_active_establishment_role(
   v_lot.inspect_organisation_id,
   v_lot.establishment_id,
   ARRAY['manager','haccp_responsible','staff']::text[]
 ) THEN
   RAISE EXCEPTION 'Sem competência para registar abertura' USING ERRCODE = '42501';
 END IF;

 IF _opened_at IS NULL
    OR _opened_quantity IS NULL
    OR _opened_quantity <= 0
    OR _unit_code IS NULL
    OR length(btrim(_unit_code)) = 0
    OR _use_by_date IS NULL
    OR _basis_type NOT IN ('manufacturer_label','validated_procedure','other_document')
    OR _basis_reference IS NULL
    OR length(btrim(_basis_reference)) < 2 THEN
   RAISE EXCEPTION 'Abertura exige quantidade, unidade, data de utilização e origem documentada válidas'
     USING ERRCODE = 'check_violation';
 END IF;

 IF v_lot.expiry_date IS NOT NULL AND _use_by_date > v_lot.expiry_date THEN
   RAISE EXCEPTION 'A data após abertura não pode ultrapassar a validade original registada no lote'
     USING ERRCODE = 'check_violation';
 END IF;

 INSERT INTO public.inspect_lot_openings(
   inspect_organisation_id,establishment_id,lot_id,opened_at,
   opened_quantity,unit_code,use_by_date,basis_type,basis_reference,notes,recorded_by
 )
 VALUES(
   v_lot.inspect_organisation_id,v_lot.establishment_id,v_lot.id,_opened_at,
   _opened_quantity,_unit_code,_use_by_date,_basis_type,_basis_reference,_notes,v_actor
 )
 RETURNING id INTO v_opening_id;

 RETURN v_opening_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.inspect_record_package_opening(uuid,timestamptz,numeric,text,date,text,text,text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inspect_record_package_opening(uuid,timestamptz,numeric,text,date,text,text,text)
  TO authenticated;

COMMENT ON FUNCTION public.inspect_record_package_opening(uuid,timestamptz,numeric,text,date,text,text,text)
  IS 'Regista abertura de embalagem e a data de utilização indicada pela fonte documentada; valida-a na data local do estabelecimento e não calcula prazos de conservação.';
