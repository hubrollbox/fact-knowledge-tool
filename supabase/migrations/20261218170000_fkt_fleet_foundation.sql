BEGIN;

-- FKT Fleet is a workspace module. Access requires an active entitlement,
-- an eligible account, a real workspace membership and an explicit capability.
CREATE TABLE private.fleet_member_capability_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL,
  capability text NOT NULL CHECK (capability IN (
    'view_fleet','manage_fleet','view_economics','approve_settlements','export_fleet_data'
  )),
  granted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoked_at timestamptz,
  note text,
  CONSTRAINT fleet_grants_membership_fk
    FOREIGN KEY (workspace_id,user_id)
    REFERENCES public.workspace_members(workspace_id,user_id) ON DELETE CASCADE,
  CONSTRAINT fleet_grants_revocation_pair
    CHECK ((revoked_at IS NULL AND revoked_by IS NULL) OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL)),
  CONSTRAINT fleet_grants_note_length CHECK (note IS NULL OR char_length(note) <= 1000)
);
CREATE UNIQUE INDEX fleet_member_capability_grants_active_unique
  ON private.fleet_member_capability_grants(workspace_id,user_id,capability)
  WHERE revoked_at IS NULL;
CREATE INDEX fleet_member_capability_grants_member_idx
  ON private.fleet_member_capability_grants(workspace_id,user_id);
ALTER TABLE private.fleet_member_capability_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fleet_member_capability_grants FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.fleet_has_capability(_workspace_id uuid,_capability text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND _workspace_id IS NOT NULL
    AND _capability IN ('view_fleet','manage_fleet','view_economics','approve_settlements','export_fleet_data')
    AND EXISTS (
      SELECT 1 FROM public.fkt_account_approvals aa
      WHERE aa.user_id=(SELECT auth.uid()) AND aa.status IN ('pending','approved')
    )
    AND EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id=_workspace_id AND wm.user_id=(SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM public.workspace_modules mod
      WHERE mod.workspace_id=_workspace_id AND mod.module_slug='fleet' AND mod.is_active
    )
    AND (
      private.workspace_is_owner(_workspace_id)
      OR EXISTS (
        SELECT 1 FROM private.fleet_member_capability_grants g
        WHERE g.workspace_id=_workspace_id AND g.user_id=(SELECT auth.uid())
          AND g.capability=_capability AND g.revoked_at IS NULL
      )
    );
$function$;
REVOKE ALL ON FUNCTION private.fleet_has_capability(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.fleet_has_capability(uuid,text) TO authenticated;

CREATE TABLE public.fleet_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  asset_type text NOT NULL CHECK (asset_type IN ('vehicle','equipment','other')),
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 180),
  internal_reference text,
  registration_number text,
  make text,
  model text,
  manufacture_year smallint CHECK (manufacture_year IS NULL OR manufacture_year BETWEEN 1886 AND 2200),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive','maintenance','archived')),
  notes text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_assets_id_workspace_unique UNIQUE(id,workspace_id),
  CONSTRAINT fleet_assets_internal_reference_unique UNIQUE(workspace_id,internal_reference),
  CONSTRAINT fleet_assets_registration_unique UNIQUE(workspace_id,registration_number)
);
CREATE INDEX fleet_assets_workspace_status_idx ON public.fleet_assets(workspace_id,status,asset_type);
CREATE INDEX fleet_assets_workspace_name_idx ON public.fleet_assets(workspace_id,lower(display_name));

CREATE TABLE public.fleet_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  asset_id uuid NOT NULL,
  person_entity_id uuid NOT NULL,
  assignment_type text NOT NULL DEFAULT 'operator' CHECK (assignment_type IN ('operator','keeper','other')),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('planned','active','ended','cancelled')),
  notes text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_assignments_id_workspace_unique UNIQUE(id,workspace_id),
  CONSTRAINT fleet_assignments_asset_workspace_fk
    FOREIGN KEY(asset_id,workspace_id) REFERENCES public.fleet_assets(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_assignments_person_workspace_fk
    FOREIGN KEY(person_entity_id,workspace_id) REFERENCES public.core_entities(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_assignments_dates_check CHECK (ends_at IS NULL OR ends_at > starts_at)
);
CREATE INDEX fleet_assignments_asset_period_idx ON public.fleet_assignments(workspace_id,asset_id,starts_at DESC);
CREATE INDEX fleet_assignments_person_period_idx ON public.fleet_assignments(workspace_id,person_entity_id,starts_at DESC);
CREATE INDEX fleet_assignments_status_idx ON public.fleet_assignments(workspace_id,status,starts_at);

CREATE TABLE public.fleet_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  counterparty_entity_id uuid NOT NULL,
  contract_type text NOT NULL CHECK (char_length(btrim(contract_type)) BETWEEN 1 AND 80),
  reference text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','expired','terminated','archived')),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_contracts_id_workspace_unique UNIQUE(id,workspace_id),
  CONSTRAINT fleet_contracts_counterparty_workspace_fk
    FOREIGN KEY(counterparty_entity_id,workspace_id) REFERENCES public.core_entities(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_contracts_reference_unique UNIQUE(workspace_id,reference)
);
CREATE INDEX fleet_contracts_workspace_status_idx ON public.fleet_contracts(workspace_id,status);

CREATE TABLE public.fleet_contract_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  contract_id uuid NOT NULL,
  version_number integer NOT NULL CHECK (version_number > 0),
  valid_from date NOT NULL,
  valid_until date,
  terms jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(terms)='object'),
  notes text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_contract_versions_contract_workspace_fk
    FOREIGN KEY(contract_id,workspace_id) REFERENCES public.fleet_contracts(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_contract_versions_number_unique UNIQUE(contract_id,version_number),
  CONSTRAINT fleet_contract_versions_dates_check CHECK (valid_until IS NULL OR valid_until >= valid_from)
);
CREATE INDEX fleet_contract_versions_workspace_dates_idx
  ON public.fleet_contract_versions(workspace_id,contract_id,valid_from DESC);

CREATE OR REPLACE FUNCTION private.fleet_set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path=''
AS $function$
BEGIN
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.fleet_set_updated_at() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER fleet_assets_set_updated_at BEFORE UPDATE ON public.fleet_assets
  FOR EACH ROW EXECUTE FUNCTION private.fleet_set_updated_at();
CREATE TRIGGER fleet_assignments_set_updated_at BEFORE UPDATE ON public.fleet_assignments
  FOR EACH ROW EXECUTE FUNCTION private.fleet_set_updated_at();
CREATE TRIGGER fleet_contracts_set_updated_at BEFORE UPDATE ON public.fleet_contracts
  FOR EACH ROW EXECUTE FUNCTION private.fleet_set_updated_at();

ALTER TABLE public.fleet_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fleet_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fleet_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fleet_contract_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.fleet_assets,public.fleet_assignments,public.fleet_contracts,public.fleet_contract_versions
  FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.fleet_assets,public.fleet_assignments,public.fleet_contracts TO authenticated;
GRANT SELECT,INSERT ON public.fleet_contract_versions TO authenticated;

CREATE POLICY fleet_assets_select ON public.fleet_assets FOR SELECT TO authenticated
  USING (private.fleet_has_capability(workspace_id,'view_fleet')
    OR private.fleet_has_capability(workspace_id,'manage_fleet'));
CREATE POLICY fleet_assets_insert ON public.fleet_assets FOR INSERT TO authenticated
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet') AND created_by=(SELECT auth.uid()));
CREATE POLICY fleet_assets_update ON public.fleet_assets FOR UPDATE TO authenticated
  USING (private.fleet_has_capability(workspace_id,'manage_fleet'))
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet'));

CREATE POLICY fleet_assignments_select ON public.fleet_assignments FOR SELECT TO authenticated
  USING (private.fleet_has_capability(workspace_id,'view_fleet')
    OR private.fleet_has_capability(workspace_id,'manage_fleet'));
CREATE POLICY fleet_assignments_insert ON public.fleet_assignments FOR INSERT TO authenticated
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet') AND created_by=(SELECT auth.uid()));
CREATE POLICY fleet_assignments_update ON public.fleet_assignments FOR UPDATE TO authenticated
  USING (private.fleet_has_capability(workspace_id,'manage_fleet'))
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet'));

CREATE POLICY fleet_contracts_select ON public.fleet_contracts FOR SELECT TO authenticated
  USING (private.fleet_has_capability(workspace_id,'view_fleet')
    OR private.fleet_has_capability(workspace_id,'manage_fleet'));
CREATE POLICY fleet_contracts_insert ON public.fleet_contracts FOR INSERT TO authenticated
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet') AND created_by=(SELECT auth.uid()));
CREATE POLICY fleet_contracts_update ON public.fleet_contracts FOR UPDATE TO authenticated
  USING (private.fleet_has_capability(workspace_id,'manage_fleet'))
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet'));

CREATE POLICY fleet_contract_versions_select ON public.fleet_contract_versions FOR SELECT TO authenticated
  USING (private.fleet_has_capability(workspace_id,'view_fleet')
    OR private.fleet_has_capability(workspace_id,'manage_fleet'));
CREATE POLICY fleet_contract_versions_insert ON public.fleet_contract_versions FOR INSERT TO authenticated
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet') AND created_by=(SELECT auth.uid()));

COMMENT ON TABLE public.fleet_assets IS 'Activos operacionais geridos pelo módulo FKT Fleet, isolados por workspace.';
COMMENT ON TABLE public.fleet_assignments IS 'Afectações temporais de pessoas Core a activos Fleet; sem exclusividade temporal presumida.';
COMMENT ON TABLE public.fleet_contracts IS 'Contratos Fleet ligados a contrapartes Core, com versões separadas.';
COMMENT ON TABLE public.fleet_contract_versions IS 'Versões contratuais imutáveis por convenção; novas condições criam nova versão.';

COMMIT;
