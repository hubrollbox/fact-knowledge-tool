BEGIN;

-- Fleet grants are Owner-managed only; an Editor with manage_fleet cannot
-- delegate or revoke capabilities.
CREATE OR REPLACE FUNCTION public.fkt_fleet_grant_capability(
  _workspace_id uuid,_user_id uuid,_capability text,_note text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE _grant_id uuid;
BEGIN
  IF NOT private.workspace_is_owner(_workspace_id)
    OR NOT private.fleet_has_capability(_workspace_id,'manage_fleet') THEN
    RAISE EXCEPTION 'Apenas o Owner pode gerir permissões Fleet' USING ERRCODE='42501';
  END IF;
  IF _capability IS NULL OR _capability NOT IN
    ('view_fleet','manage_fleet','view_economics','approve_settlements','export_fleet_data') THEN
    RAISE EXCEPTION 'Capacidade Fleet inválida' USING ERRCODE='22023';
  END IF;
  IF _note IS NOT NULL AND char_length(_note)>1000 THEN
    RAISE EXCEPTION 'A nota não pode exceder 1000 caracteres' USING ERRCODE='22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id=_workspace_id AND wm.user_id=_user_id AND wm.role='editor'
  ) THEN
    RAISE EXCEPTION 'As permissões Fleet só podem ser atribuídas a um Editor do workspace' USING ERRCODE='23503';
  END IF;
  IF EXISTS (
    SELECT 1 FROM private.fleet_member_capability_grants g
    WHERE g.workspace_id=_workspace_id AND g.user_id=_user_id
      AND g.capability=_capability AND g.revoked_at IS NULL
  ) THEN
    RAISE EXCEPTION 'A capacidade Fleet já está concedida' USING ERRCODE='23505';
  END IF;
  INSERT INTO private.fleet_member_capability_grants
    (workspace_id,user_id,capability,granted_by,note)
  VALUES (_workspace_id,_user_id,_capability,(SELECT auth.uid()),NULLIF(btrim(_note),''))
  RETURNING id INTO _grant_id;
  RETURN _grant_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_fleet_revoke_capability(
  _workspace_id uuid,_user_id uuid,_capability text
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE _affected integer;
BEGIN
  IF NOT private.workspace_is_owner(_workspace_id)
    OR NOT private.fleet_has_capability(_workspace_id,'manage_fleet') THEN
    RAISE EXCEPTION 'Apenas o Owner pode gerir permissões Fleet' USING ERRCODE='42501';
  END IF;
  UPDATE private.fleet_member_capability_grants
  SET revoked_at=clock_timestamp(),revoked_by=(SELECT auth.uid())
  WHERE workspace_id=_workspace_id AND user_id=_user_id
    AND capability=_capability AND revoked_at IS NULL;
  GET DIAGNOSTICS _affected=ROW_COUNT;
  RETURN _affected=1;
END;
$function$;

-- Keep a real membership requirement for Owners too; Global Admin status by
-- itself never grants access to a customer's Fleet data.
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
      SELECT 1 FROM public.workspace_modules mod
      WHERE mod.workspace_id=_workspace_id AND mod.module_slug='fleet' AND mod.is_active
    )
    AND EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id=_workspace_id AND wm.user_id=(SELECT auth.uid())
    )
    AND (
      private.workspace_is_owner(_workspace_id)
      OR EXISTS (
        SELECT 1 FROM public.workspace_members wm
        JOIN private.fleet_member_capability_grants g
          ON g.workspace_id=wm.workspace_id AND g.user_id=wm.user_id
        WHERE wm.workspace_id=_workspace_id AND wm.user_id=(SELECT auth.uid())
          AND wm.role='editor' AND g.capability=_capability AND g.revoked_at IS NULL
      )
    );
$function$;

-- Prevent clients from changing immutable identity/ownership metadata or
-- supplying audit actors. Defaults provide created_by=auth.uid().
REVOKE ALL PRIVILEGES ON TABLE public.fleet_assets,public.fleet_assignments,public.fleet_contracts,public.fleet_contract_versions
  FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.fleet_assets,public.fleet_assignments,public.fleet_contracts,public.fleet_contract_versions
  TO authenticated;

GRANT INSERT (workspace_id,asset_type,display_name,internal_reference,registration_number,make,model,manufacture_year,status,notes)
  ON public.fleet_assets TO authenticated;
GRANT UPDATE (asset_type,display_name,internal_reference,registration_number,make,model,manufacture_year,status,notes)
  ON public.fleet_assets TO authenticated;

GRANT INSERT (workspace_id,asset_id,person_entity_id,assignment_type,starts_at,ends_at,status,notes)
  ON public.fleet_assignments TO authenticated;
GRANT UPDATE (asset_id,person_entity_id,assignment_type,starts_at,ends_at,status,notes)
  ON public.fleet_assignments TO authenticated;

GRANT INSERT (workspace_id,counterparty_entity_id,contract_type,reference,status)
  ON public.fleet_contracts TO authenticated;
GRANT UPDATE (counterparty_entity_id,contract_type,reference,status)
  ON public.fleet_contracts TO authenticated;

GRANT INSERT (workspace_id,contract_id,version_number,valid_from,valid_until,terms,notes)
  ON public.fleet_contract_versions TO authenticated;

COMMIT;
