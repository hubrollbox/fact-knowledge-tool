-- FKT Inspect — operational foundation: establishment team, areas and equipment.
-- Repository/CI migration only. Do not apply to the remote project without explicit approval.

-- btree_gist is installed in extensions by the Inspect portfolio migration.
SET search_path TO public, extensions;

CREATE TABLE public.inspect_establishment_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  role text NOT NULL CHECK (role IN ('manager', 'haccp_responsible', 'staff')),
  valid_from timestamptz NOT NULL DEFAULT clock_timestamp(),
  valid_until timestamptz NULL,
  granted_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_establishment_memberships_establishment_org_fk
    FOREIGN KEY (establishment_id, inspect_organisation_id)
    REFERENCES public.inspect_establishments (id, inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_establishment_memberships_valid_period_check
    CHECK (valid_until IS NULL OR valid_until > valid_from),
  CONSTRAINT inspect_establishment_memberships_no_overlap
    EXCLUDE USING gist (
      inspect_organisation_id WITH =,
      establishment_id WITH =,
      user_id WITH =,
      role WITH =,
      tstzrange(valid_from, valid_until, '[)') WITH &&
    )
);

CREATE INDEX inspect_establishment_memberships_user_active_idx
  ON public.inspect_establishment_memberships
    (inspect_organisation_id, user_id, establishment_id, role)
  WHERE valid_until IS NULL;

CREATE OR REPLACE FUNCTION private.inspect_guard_establishment_membership_period()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.valid_from := clock_timestamp();
    NEW.valid_until := NULL;
    NEW.granted_by := auth.uid();
    RETURN NEW;
  END IF;

  IF OLD.valid_until IS NOT NULL THEN
    RAISE EXCEPTION 'Uma atribuição terminada é imutável'
      USING ERRCODE = 'check_violation';
  END IF;

  IF (to_jsonb(NEW) - ARRAY['valid_until', 'updated_at', 'updated_by'])
     IS DISTINCT FROM
     (to_jsonb(OLD) - ARRAY['valid_until', 'updated_at', 'updated_by']) THEN
    RAISE EXCEPTION 'A identidade e o início da atribuição são imutáveis'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.valid_until IS NULL THEN
    RAISE EXCEPTION 'A única alteração permitida é terminar a atribuição'
      USING ERRCODE = 'check_violation';
  END IF;

  NEW.valid_until := clock_timestamp();
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_guard_establishment_membership_period()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER inspect_establishment_memberships_00_period_guard
  BEFORE INSERT OR UPDATE ON public.inspect_establishment_memberships
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_establishment_membership_period();

CREATE TRIGGER inspect_establishment_memberships_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_establishment_memberships
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();

CREATE TABLE public.inspect_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 40),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 120),
  description text NULL,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_areas_establishment_org_fk
    FOREIGN KEY (establishment_id, inspect_organisation_id)
    REFERENCES public.inspect_establishments (id, inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_areas_id_org_establishment_unique
    UNIQUE (id, inspect_organisation_id, establishment_id)
);

CREATE TRIGGER inspect_areas_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_areas
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();

CREATE UNIQUE INDEX inspect_areas_establishment_code_unique
  ON public.inspect_areas (establishment_id, lower(btrim(code)));

CREATE TABLE public.inspect_equipment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  area_id uuid NULL,
  equipment_type text NOT NULL CHECK (length(btrim(equipment_type)) BETWEEN 2 AND 80),
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 40),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 120),
  manufacturer text NULL,
  model text NULL,
  serial_number text NULL,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'retired')),
  installed_at date NULL,
  retired_at date NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_equipment_establishment_org_fk
    FOREIGN KEY (establishment_id, inspect_organisation_id)
    REFERENCES public.inspect_establishments (id, inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_equipment_area_scope_fk
    FOREIGN KEY (area_id, inspect_organisation_id, establishment_id)
    REFERENCES public.inspect_areas (id, inspect_organisation_id, establishment_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_equipment_lifecycle_check
    CHECK (retired_at IS NULL OR installed_at IS NULL OR retired_at >= installed_at)
);

CREATE TRIGGER inspect_equipment_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_equipment
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();

CREATE UNIQUE INDEX inspect_equipment_establishment_code_active_unique
  ON public.inspect_equipment (establishment_id, lower(btrim(code)))
  WHERE status = 'active';

CREATE INDEX inspect_equipment_area_idx
  ON public.inspect_equipment (inspect_organisation_id, establishment_id, area_id)
  WHERE area_id IS NOT NULL;

-- All three tables are deny-by-default for public/anonymous clients.
REVOKE ALL PRIVILEGES ON TABLE
  public.inspect_establishment_memberships,
  public.inspect_areas,
  public.inspect_equipment
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.inspect_establishment_memberships,
  public.inspect_areas,
  public.inspect_equipment
TO authenticated;

GRANT INSERT (inspect_organisation_id, establishment_id, user_id, role)
  ON public.inspect_establishment_memberships TO authenticated;
GRANT UPDATE (valid_until)
  ON public.inspect_establishment_memberships TO authenticated;

GRANT INSERT (inspect_organisation_id, establishment_id, code, name, description)
  ON public.inspect_areas TO authenticated;
GRANT UPDATE (code, name, description, status)
  ON public.inspect_areas TO authenticated;

GRANT INSERT (inspect_organisation_id, establishment_id, area_id, equipment_type, code, name, manufacturer, model, serial_number, installed_at)
  ON public.inspect_equipment TO authenticated;
GRANT UPDATE (area_id, equipment_type, code, name, manufacturer, model, serial_number, status, installed_at, retired_at)
  ON public.inspect_equipment TO authenticated;

-- Inspect authorization is separate from Core workspace roles.
-- Core owner/admin only bootstrap the first manager; the active manager then
-- manages responsible/staff assignments. No actor may grant or revoke themself.
CREATE OR REPLACE FUNCTION private.inspect_has_active_establishment_role(
  _organisation_id uuid,
  _establishment_id uuid,
  _roles text[]
)
RETURNS boolean
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_establishment_memberships m
      JOIN public.inspect_organisations io
        ON io.id = m.inspect_organisation_id
      JOIN public.workspaces w
        ON w.id = io.workspace_id
      WHERE m.inspect_organisation_id = _organisation_id
        AND m.establishment_id = _establishment_id
        AND m.user_id = (SELECT auth.uid())
        AND (
          w.user_id = m.user_id
          OR EXISTS (
            SELECT 1
            FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = m.user_id
          )
        )
        AND m.role = ANY (_roles)
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_manage_establishment_membership(
  _organisation_id uuid,
  _establishment_id uuid,
  _target_user_id uuid,
  _target_role text,
  _operation text
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, private
AS $function$
DECLARE
  _workspace_id uuid;
  _actor_id uuid := (SELECT auth.uid());
  _core_role text;
BEGIN
  IF _actor_id IS NULL
    OR _target_user_id IS NULL
    OR _target_user_id = _actor_id
    OR _operation IS NULL
    OR _operation NOT IN ('grant', 'revoke')
    OR _target_role IS NULL
    OR _target_role NOT IN ('manager', 'haccp_responsible', 'staff') THEN
    RETURN false;
  END IF;

  SELECT io.workspace_id
    INTO _workspace_id
  FROM public.inspect_organisations io
  JOIN public.inspect_establishments e
    ON e.inspect_organisation_id = io.id
  WHERE io.id = _organisation_id
    AND e.id = _establishment_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Serialize bootstrap/revocation decisions per establishment.
  PERFORM 1
  FROM public.inspect_establishments e
  WHERE e.id = _establishment_id
    AND e.inspect_organisation_id = _organisation_id
  FOR UPDATE;

  _core_role := private.workspace_role_for_current_user(_workspace_id);

  IF _operation = 'grant' THEN
    -- All Inspect users must already belong to this single Core workspace.
    IF NOT (
      EXISTS (
        SELECT 1 FROM public.workspaces w
        WHERE w.id = _workspace_id AND w.user_id = _target_user_id
      )
      OR EXISTS (
        SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = _workspace_id
          AND wm.user_id = _target_user_id
      )
    ) THEN
      RETURN false;
    END IF;

    IF _target_role = 'manager' THEN
      RETURN _core_role IN ('owner', 'admin')
        AND NOT EXISTS (
          SELECT 1
          FROM public.inspect_establishment_memberships m
          WHERE m.inspect_organisation_id = _organisation_id
            AND m.establishment_id = _establishment_id
            AND m.role = 'manager'
            AND m.valid_from <= clock_timestamp()
            AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
            AND EXISTS (
              SELECT 1
              FROM public.workspaces w
              WHERE w.id = _workspace_id
                AND (
                  w.user_id = m.user_id
                  OR EXISTS (
                    SELECT 1
                    FROM public.workspace_members wm
                    WHERE wm.workspace_id = w.id
                      AND wm.user_id = m.user_id
                  )
                )
            )
        );
    END IF;

    RETURN private.inspect_has_active_establishment_role(
      _organisation_id, _establishment_id, ARRAY['manager']::text[]
    );
  END IF;

  -- Revocation mirrors the authority to grant each role:
  -- Core owner/admin may revoke the manager; manager may revoke other roles.
  IF _target_role = 'manager' THEN
    RETURN _core_role IN ('owner', 'admin');
  END IF;

  RETURN private.inspect_has_active_establishment_role(
    _organisation_id, _establishment_id, ARRAY['manager']::text[]
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_has_active_establishment_role(uuid, uuid, text[])
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_can_manage_establishment_membership(uuid, uuid, uuid, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_has_active_establishment_role(uuid, uuid, text[])
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_manage_establishment_membership(uuid, uuid, uuid, text, text)
  TO authenticated;

-- Policies only protect rows when RLS is enabled. Keep all operational
-- establishment tables deny-by-default for API roles.
ALTER TABLE public.inspect_establishment_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_equipment ENABLE ROW LEVEL SECURITY;

CREATE POLICY inspect_establishment_memberships_select
  ON public.inspect_establishment_memberships
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND (
          private.workspace_role_for_current_user(io.workspace_id) IN ('owner', 'admin')
          OR private.inspect_has_active_establishment_role(
            inspect_organisation_id, establishment_id, ARRAY['manager']::text[]
          )
        )
    )
  );

CREATE POLICY inspect_establishment_memberships_insert
  ON public.inspect_establishment_memberships
  FOR INSERT TO authenticated
  WITH CHECK (
    private.inspect_can_manage_establishment_membership(
      inspect_organisation_id, establishment_id, user_id, role, 'grant'
    )
  );

CREATE POLICY inspect_establishment_memberships_update
  ON public.inspect_establishment_memberships
  FOR UPDATE TO authenticated
  USING (
    private.inspect_can_manage_establishment_membership(
      inspect_organisation_id, establishment_id, user_id, role, 'revoke'
    )
  )
  WITH CHECK (
    private.inspect_can_manage_establishment_membership(
      inspect_organisation_id, establishment_id, user_id, role, 'revoke'
    )
  );

CREATE POLICY inspect_areas_select
  ON public.inspect_areas
  FOR SELECT TO authenticated
  USING (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id,
      ARRAY['manager', 'haccp_responsible', 'staff']::text[]
    )
  );

CREATE POLICY inspect_areas_insert
  ON public.inspect_areas
  FOR INSERT TO authenticated
  WITH CHECK (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id, ARRAY['manager']::text[]
    )
  );

CREATE POLICY inspect_areas_update
  ON public.inspect_areas
  FOR UPDATE TO authenticated
  USING (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id, ARRAY['manager']::text[]
    )
  )
  WITH CHECK (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id, ARRAY['manager']::text[]
    )
  );

CREATE POLICY inspect_equipment_select
  ON public.inspect_equipment
  FOR SELECT TO authenticated
  USING (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id,
      ARRAY['manager', 'haccp_responsible', 'staff']::text[]
    )
  );

CREATE POLICY inspect_equipment_insert
  ON public.inspect_equipment
  FOR INSERT TO authenticated
  WITH CHECK (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id, ARRAY['manager']::text[]
    )
  );

CREATE POLICY inspect_equipment_update
  ON public.inspect_equipment
  FOR UPDATE TO authenticated
  USING (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id, ARRAY['manager']::text[]
    )
  )
  WITH CHECK (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id, ARRAY['manager']::text[]
    )
  );

COMMENT ON TABLE public.inspect_establishment_memberships IS
  'Atribuições funcionais por estabelecimento. Não cria workspace_members nem concede acesso externo.';
COMMENT ON TABLE public.inspect_areas IS
  'Áreas físicas de um estabelecimento Inspect; códigos únicos por estabelecimento.';
COMMENT ON TABLE public.inspect_equipment IS
  'Equipamentos de um estabelecimento Inspect, opcionalmente associados a uma área do mesmo estabelecimento.';

RESET search_path;
