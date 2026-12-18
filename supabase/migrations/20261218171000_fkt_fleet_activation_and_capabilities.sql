BEGIN;

-- Fleet activation follows the same Global Admin-only activation workflow as
-- the other pilot modules. No workspace receives Fleet automatically.
CREATE OR REPLACE FUNCTION private.fkt_global_admin_activate_module(
  _workspace_id uuid,
  _module_slug text,
  _note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := auth.uid();
  _was_active boolean := false;
BEGIN
  IF _actor IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global'
      USING ERRCODE = '42501';
  END IF;
  IF _module_slug IS NULL OR _module_slug NOT IN ('obras','inspect','perito','juridico','canil','compliance','fleet') THEN
    RAISE EXCEPTION 'Módulo não disponível para activação de piloto'
      USING ERRCODE = '22023';
  END IF;
  PERFORM 1 FROM public.workspaces w WHERE w.id = _workspace_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace inexistente' USING ERRCODE = 'P0002';
  END IF;
  SELECT wm.is_active INTO _was_active
  FROM public.workspace_modules wm
  WHERE wm.workspace_id = _workspace_id AND wm.module_slug = _module_slug
  FOR UPDATE;
  IF COALESCE(_was_active, false) THEN
    RAISE EXCEPTION 'O módulo já está activo neste workspace' USING ERRCODE = '23505';
  END IF;
  INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_at,activated_by)
  VALUES (_workspace_id,_module_slug,true,clock_timestamp(),_actor)
  ON CONFLICT (workspace_id,module_slug) DO UPDATE SET
    is_active=true,activated_at=clock_timestamp(),
    activated_by=EXCLUDED.activated_by,updated_at=clock_timestamp();
  INSERT INTO public.workspace_module_onboarding
    (workspace_id,module_slug,status,current_step,started_at,updated_at)
  VALUES (_workspace_id,_module_slug,'in_progress','first_record',clock_timestamp(),clock_timestamp())
  ON CONFLICT (workspace_id,module_slug) DO NOTHING;
  INSERT INTO public.fkt_global_admin_module_audit
    (workspace_id,module_slug,action,actor_user_id,note)
  VALUES (_workspace_id,_module_slug,'activated',_actor,NULLIF(btrim(_note),''));
END;
$function$;

-- Delegated capabilities are effective only while the recipient remains an
-- Editor. Role changes revoke grants permanently; promotion back to Editor
-- therefore requires an explicit new grant from the Owner.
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

CREATE OR REPLACE FUNCTION public.fkt_fleet_grant_capability(
  _workspace_id uuid,_user_id uuid,_capability text,_note text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE _grant_id uuid;
BEGIN
  IF NOT private.fleet_has_capability(_workspace_id,'manage_fleet') THEN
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
  IF NOT private.fleet_has_capability(_workspace_id,'manage_fleet') THEN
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

REVOKE ALL ON FUNCTION public.fkt_fleet_grant_capability(uuid,uuid,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fkt_fleet_revoke_capability(uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_grant_capability(uuid,uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_revoke_capability(uuid,uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION private.fleet_revoke_grants_on_role_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
BEGIN
  IF TG_OP='DELETE' OR OLD.role IS DISTINCT FROM NEW.role THEN
    UPDATE private.fleet_member_capability_grants
    SET revoked_at=clock_timestamp(),revoked_by=(SELECT auth.uid())
    WHERE workspace_id=OLD.workspace_id AND user_id=OLD.user_id AND revoked_at IS NULL;
  END IF;
  RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END;
$function$;
REVOKE ALL ON FUNCTION private.fleet_revoke_grants_on_role_change() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER workspace_members_revoke_fleet_grants
AFTER UPDATE OF role OR DELETE ON public.workspace_members
FOR EACH ROW EXECUTE FUNCTION private.fleet_revoke_grants_on_role_change();

-- Contract terms can contain economic information and require both domains.
DROP POLICY IF EXISTS fleet_contract_versions_select ON public.fleet_contract_versions;
CREATE POLICY fleet_contract_versions_select ON public.fleet_contract_versions FOR SELECT TO authenticated
  USING (private.fleet_has_capability(workspace_id,'view_fleet')
    AND private.fleet_has_capability(workspace_id,'view_economics'));

COMMIT;
