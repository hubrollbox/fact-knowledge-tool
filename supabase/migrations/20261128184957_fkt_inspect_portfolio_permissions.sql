-- FKT Inspect Phase 3: least-privilege access to the client portfolio.
-- This migration opens only the portfolio foundation. HACCP operational data
-- will receive separate role and policy design in later migrations.

-- Start from an explicit deny for API-facing roles.
REVOKE ALL PRIVILEGES ON TABLE
  public.inspect_organisations,
  public.inspect_parties,
  public.inspect_clients,
  public.inspect_establishments,
  public.inspect_client_establishments
FROM PUBLIC, anon, authenticated;

-- Read access is available to authenticated workspace members, subject to RLS.
GRANT SELECT ON TABLE
  public.inspect_organisations,
  public.inspect_parties,
  public.inspect_clients,
  public.inspect_establishments,
  public.inspect_client_establishments
TO authenticated;

-- Organisation creation is reserved to the owner of an Inspect workspace.
GRANT INSERT (id, workspace_id, organisation_type, display_name)
  ON public.inspect_organisations TO authenticated;
GRANT UPDATE (display_name)
  ON public.inspect_organisations TO authenticated;

-- Grant only fields currently used by the portfolio interface.
-- Parties remain read-only until their dedicated management flow is built.
GRANT INSERT (id, inspect_organisation_id, display_name, external_reference)
  ON public.inspect_clients TO authenticated;
GRANT UPDATE (display_name)
  ON public.inspect_clients TO authenticated;

GRANT INSERT (id, inspect_organisation_id, display_name, activity_description, address_line, locality)
  ON public.inspect_establishments TO authenticated;
GRANT UPDATE (display_name)
  ON public.inspect_establishments TO authenticated;

GRANT INSERT (inspect_organisation_id, client_id, establishment_id)
  ON public.inspect_client_establishments TO authenticated;
GRANT UPDATE (valid_until)
  ON public.inspect_client_establishments TO authenticated;

-- Organisation: members can read; only the workspace owner creates it;
-- owner/admin may rename it. Workspace identity and status remain protected.
CREATE POLICY inspect_organisations_select
  ON public.inspect_organisations
  FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));

CREATE POLICY inspect_organisations_insert
  ON public.inspect_organisations
  FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_is_owner(workspace_id)
    AND EXISTS (
      SELECT 1
      FROM public.workspaces w
      WHERE w.id = workspace_id
        AND w.modulo = 'inspect'
    )
  );

CREATE POLICY inspect_organisations_update
  ON public.inspect_organisations
  FOR UPDATE TO authenticated
  USING (
    private.workspace_role_for_current_user(workspace_id) IN ('owner', 'admin')
  )
  WITH CHECK (
    private.workspace_role_for_current_user(workspace_id) IN ('owner', 'admin')
  );

-- All child rows resolve their tenant through the parent organisation.
-- The parent SELECT policy composes with these checks without recursion.
CREATE POLICY inspect_parties_select
  ON public.inspect_parties
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND private.workspace_can_read(io.workspace_id)
    )
  );

CREATE POLICY inspect_clients_select
  ON public.inspect_clients
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND private.workspace_can_read(io.workspace_id)
    )
  );

CREATE POLICY inspect_clients_insert
  ON public.inspect_clients
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND private.workspace_can_write(io.workspace_id)
    )
  );

CREATE POLICY inspect_clients_update
  ON public.inspect_clients
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND private.workspace_can_write(io.workspace_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND private.workspace_can_write(io.workspace_id)
    )
  );

CREATE POLICY inspect_establishments_select
  ON public.inspect_establishments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND private.workspace_can_read(io.workspace_id)
    )
  );

CREATE POLICY inspect_establishments_insert
  ON public.inspect_establishments
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND private.workspace_can_write(io.workspace_id)
    )
  );

CREATE POLICY inspect_establishments_update
  ON public.inspect_establishments
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND private.workspace_can_write(io.workspace_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND private.workspace_can_write(io.workspace_id)
    )
  );

CREATE POLICY inspect_client_establishments_select
  ON public.inspect_client_establishments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND private.workspace_can_read(io.workspace_id)
    )
  );

CREATE POLICY inspect_client_establishments_insert
  ON public.inspect_client_establishments
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND private.workspace_can_write(io.workspace_id)
    )
  );

CREATE POLICY inspect_client_establishments_update
  ON public.inspect_client_establishments
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND private.workspace_can_write(io.workspace_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND private.workspace_can_write(io.workspace_id)
    )
  );

COMMENT ON POLICY inspect_organisations_insert ON public.inspect_organisations IS
  'Only the owner may create the single Inspect organisation for an Inspect workspace.';
COMMENT ON POLICY inspect_client_establishments_update ON public.inspect_client_establishments IS
  'Workspace writers may only terminate a current relationship through the granted valid_until column; temporal trigger preserves history.';
