-- DRAFT ONLY — FKT Finance permission foundation.
-- This file is deliberately outside supabase/migrations until created through
-- `supabase migration new` in the local repository and validated with pgTAP.
-- DO NOT APPLY TO THE ACTIVE PROJECT.
BEGIN;

CREATE TABLE private.finance_member_capabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL,
  capability text NOT NULL CHECK (capability IN (
    'view_finance',
    'manage_items',
    'manage_transactions',
    'reconcile_transactions',
    'manage_accounts',
    'manage_imports'
  )),
  granted_by uuid NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_by uuid,
  revoked_at timestamptz,
  note text,
  CONSTRAINT finance_member_capabilities_membership_fkey
    FOREIGN KEY (workspace_id, user_id)
    REFERENCES public.workspace_members (workspace_id, user_id)
    ON DELETE CASCADE,
  CONSTRAINT finance_member_capabilities_revocation_pair_check
    CHECK ((revoked_at IS NULL AND revoked_by IS NULL)
        OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL)),
  CONSTRAINT finance_member_capabilities_note_length_check
    CHECK (note IS NULL OR char_length(note) <= 1000)
);

CREATE UNIQUE INDEX finance_member_capabilities_active_unique
  ON private.finance_member_capabilities (workspace_id, user_id, capability)
  WHERE revoked_at IS NULL;

CREATE INDEX finance_member_capabilities_workspace_user_idx
  ON private.finance_member_capabilities (workspace_id, user_id);

ALTER TABLE private.finance_member_capabilities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.finance_member_capabilities FROM PUBLIC, anon, authenticated;

-- Owner access is resolved directly from workspaces.user_id. Global Admin status
-- is intentionally irrelevant: an Admin must also be a workspace member and
-- receive an explicit, active capability grant from that workspace's Owner.
CREATE OR REPLACE FUNCTION private.finance_has_capability(
  _workspace_id uuid,
  _capability text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.fkt_account_approvals aa
      WHERE aa.user_id = (SELECT auth.uid())
        AND aa.status = 'approved'
    )
    AND _workspace_id IS NOT NULL
    AND _capability IN (
      'view_finance',
      'manage_items',
      'manage_transactions',
      'reconcile_transactions',
      'manage_accounts',
      'manage_imports',
      'manage_settings'
    )
    AND (
      private.workspace_is_owner(_workspace_id)
      OR (
        _capability <> 'manage_settings'
        AND EXISTS (
          SELECT 1
          FROM public.workspace_members wm
          JOIN private.finance_member_capabilities fc
            ON fc.workspace_id = wm.workspace_id
           AND fc.user_id = wm.user_id
          WHERE wm.workspace_id = _workspace_id
            AND wm.user_id = (SELECT auth.uid())
            AND fc.capability = _capability
            AND fc.revoked_at IS NULL
        )
      )
    );
$function$;

REVOKE ALL ON FUNCTION private.finance_has_capability(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.finance_has_capability(uuid, text) TO authenticated;

-- Only the workspace Owner may issue or revoke grants. A Global Admin who is
-- not the Owner cannot administer another workspace's Finance permissions.
CREATE OR REPLACE FUNCTION public.fkt_finance_grant_capability(
  _workspace_id uuid,
  _user_id uuid,
  _capability text,
  _note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _grant_id uuid;
BEGIN
  IF (SELECT auth.uid()) IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM public.fkt_account_approvals aa
       WHERE aa.user_id = (SELECT auth.uid()) AND aa.status = 'approved'
     )
     OR NOT private.workspace_is_owner(_workspace_id) THEN
    RAISE EXCEPTION 'Apenas o Owner pode conceder permissões Finance'
      USING ERRCODE = '42501';
  END IF;

  IF _capability IS NULL OR _capability NOT IN (
    'view_finance',
    'manage_items',
    'manage_transactions',
    'reconcile_transactions',
    'manage_accounts',
    'manage_imports'
  ) THEN
    RAISE EXCEPTION 'Capacidade Finance inválida ou reservada ao Owner'
      USING ERRCODE = '22023';
  END IF;

  IF _note IS NOT NULL AND char_length(_note) > 1000 THEN
    RAISE EXCEPTION 'A nota não pode exceder 1000 caracteres'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = _workspace_id AND wm.user_id = _user_id
  ) THEN
    RAISE EXCEPTION 'O utilizador tem de ser membro do workspace'
      USING ERRCODE = '23503';
  END IF;

  IF EXISTS (
    SELECT 1 FROM private.finance_member_capabilities fc
    WHERE fc.workspace_id = _workspace_id
      AND fc.user_id = _user_id
      AND fc.capability = _capability
      AND fc.revoked_at IS NULL
  ) THEN
    RAISE EXCEPTION 'A capacidade já está concedida'
      USING ERRCODE = '23505';
  END IF;

  INSERT INTO private.finance_member_capabilities
    (workspace_id, user_id, capability, granted_by, note)
  VALUES
    (_workspace_id, _user_id, _capability, (SELECT auth.uid()), NULLIF(btrim(_note), ''))
  RETURNING id INTO _grant_id;

  RETURN _grant_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_finance_revoke_capability(
  _workspace_id uuid,
  _user_id uuid,
  _capability text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _affected integer;
BEGIN
  IF (SELECT auth.uid()) IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM public.fkt_account_approvals aa
       WHERE aa.user_id = (SELECT auth.uid()) AND aa.status = 'approved'
     )
     OR NOT private.workspace_is_owner(_workspace_id) THEN
    RAISE EXCEPTION 'Apenas o Owner pode revogar permissões Finance'
      USING ERRCODE = '42501';
  END IF;

  UPDATE private.finance_member_capabilities
  SET revoked_at = clock_timestamp(),
      revoked_by = (SELECT auth.uid())
  WHERE workspace_id = _workspace_id
    AND user_id = _user_id
    AND capability = _capability
    AND revoked_at IS NULL;

  GET DIAGNOSTICS _affected = ROW_COUNT;
  RETURN _affected = 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_finance_grant_capability(uuid, uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fkt_finance_revoke_capability(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_finance_grant_capability(uuid, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_finance_revoke_capability(uuid, uuid, text) TO authenticated;

COMMENT ON TABLE private.finance_member_capabilities IS
  'Concessões explícitas de capacidades Finance por membro e workspace; histórico preservado após revogação.';

COMMIT;
