BEGIN;

ALTER TABLE public.fleet_contract_versions
  ADD CONSTRAINT fleet_contract_versions_id_contract_unique UNIQUE(id,contract_id);

-- Structured economic components belong to an immutable contract version.
-- This records agreed rules only; it does not calculate settlements or create
-- Finance items. Those require sourced activity and a reviewed calculation.
CREATE TABLE public.fleet_contract_economic_components (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  contract_id uuid NOT NULL,
  contract_version_id uuid NOT NULL,
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 240),
  component_kind text NOT NULL CHECK (component_kind IN (
    'fixed_fee','percentage','revenue_share','fixed_remuneration','custom'
  )),
  settlement_direction text NOT NULL CHECK (settlement_direction IN ('receivable','payable')),
  calculation_basis text NOT NULL CHECK (calculation_basis IN (
    'fixed_amount','gross_revenue','net_revenue','units','hours','distance','custom'
  )),
  fixed_amount numeric(38,8),
  rate numeric(18,8),
  asset_code text NOT NULL REFERENCES public.finance_assets(code) ON DELETE RESTRICT,
  periodicity text NOT NULL CHECK (periodicity IN (
    'once','daily','weekly','monthly','quarterly','yearly','per_activity','custom'
  )),
  valid_from date NOT NULL,
  valid_until date,
  calculation_notes text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_contract_economic_components_contract_fk
    FOREIGN KEY(contract_id,workspace_id)
    REFERENCES public.fleet_contracts(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_contract_economic_components_version_fk
    FOREIGN KEY(contract_version_id,workspace_id)
    REFERENCES public.fleet_contract_versions(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_contract_economic_components_version_contract_fk
    FOREIGN KEY(contract_version_id,contract_id)
    REFERENCES public.fleet_contract_versions(id,contract_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_contract_economic_components_value_check CHECK (
    (calculation_basis='fixed_amount' AND fixed_amount IS NOT NULL AND fixed_amount > 0 AND rate IS NULL)
    OR
    (calculation_basis<>'fixed_amount' AND fixed_amount IS NULL AND rate IS NOT NULL AND rate > 0)
  ),
  CONSTRAINT fleet_contract_economic_components_percentage_check CHECK (
    component_kind NOT IN ('percentage','revenue_share')
    OR (calculation_basis IN ('gross_revenue','net_revenue') AND rate > 0 AND rate <= 100)
  ),
  CONSTRAINT fleet_contract_economic_components_fixed_kind_check CHECK (
    component_kind NOT IN ('fixed_fee','fixed_remuneration')
    OR calculation_basis='fixed_amount'
  ),
  CONSTRAINT fleet_contract_economic_components_dates_check CHECK (
    valid_until IS NULL OR valid_until >= valid_from
  ),
  CONSTRAINT fleet_contract_economic_components_notes_check CHECK (
    calculation_notes IS NULL OR char_length(calculation_notes) <= 4000
  ),
  CONSTRAINT fleet_contract_economic_components_id_workspace_unique UNIQUE(id,workspace_id)
);

CREATE INDEX fleet_contract_economic_components_version_idx
  ON public.fleet_contract_economic_components(workspace_id,contract_version_id,created_at);

ALTER TABLE public.fleet_contract_economic_components ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fleet_contract_economic_components FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.fleet_contract_economic_components TO authenticated;
GRANT INSERT (
  workspace_id,contract_id,contract_version_id,description,component_kind,
  settlement_direction,calculation_basis,fixed_amount,rate,asset_code,
  periodicity,valid_from,valid_until,calculation_notes
) ON public.fleet_contract_economic_components TO authenticated;

CREATE POLICY fleet_contract_economic_components_select
  ON public.fleet_contract_economic_components FOR SELECT TO authenticated
  USING (
    private.fleet_has_capability(workspace_id,'view_fleet')
    AND private.fleet_has_capability(workspace_id,'view_economics')
  );

CREATE POLICY fleet_contract_economic_components_insert
  ON public.fleet_contract_economic_components FOR INSERT TO authenticated
  WITH CHECK (
    private.fleet_has_capability(workspace_id,'manage_fleet')
    AND private.fleet_has_capability(workspace_id,'view_economics')
    AND created_by=(SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.fleet_contracts c
      WHERE c.id=fleet_contract_economic_components.contract_id
        AND c.workspace_id=fleet_contract_economic_components.workspace_id
        AND c.status IN ('draft','active')
    )
    AND EXISTS (
      SELECT 1 FROM public.fleet_contract_versions v
      WHERE v.id=fleet_contract_economic_components.contract_version_id
        AND v.contract_id=fleet_contract_economic_components.contract_id
        AND v.workspace_id=fleet_contract_economic_components.workspace_id
        AND v.valid_from <= fleet_contract_economic_components.valid_from
        AND (v.valid_until IS NULL OR (
          fleet_contract_economic_components.valid_from <= v.valid_until
          AND fleet_contract_economic_components.valid_until IS NOT NULL
          AND fleet_contract_economic_components.valid_until <= v.valid_until
        ))
    )
  );

COMMENT ON TABLE public.fleet_contract_economic_components IS
  'Componentes económicos estructurados por versión contractual. No calcula importes ni crea movimientos financieros.';

COMMIT;
