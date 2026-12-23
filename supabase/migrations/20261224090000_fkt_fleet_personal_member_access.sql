BEGIN;

-- Owner-managed identity binding for a member's personal Fleet view.
CREATE TABLE private.fleet_member_person_links (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  person_entity_id uuid NOT NULL,
  granted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (workspace_id, user_id),
  UNIQUE (workspace_id, person_entity_id),
  CONSTRAINT fleet_member_person_links_membership_fk
    FOREIGN KEY (workspace_id, user_id)
    REFERENCES public.workspace_members(workspace_id, user_id) ON DELETE CASCADE,
  CONSTRAINT fleet_member_person_links_person_fk
    FOREIGN KEY (person_entity_id, workspace_id)
    REFERENCES public.core_entities(id, workspace_id) ON DELETE CASCADE
);

ALTER TABLE private.fleet_member_person_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fleet_member_person_links
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fkt_fleet_set_member_person(
  _workspace_id uuid,
  _user_id uuid,
  _person_entity_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.workspace_is_owner(_workspace_id) THEN
    RAISE EXCEPTION 'Apenas o Owner pode associar a identidade pessoal Fleet'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.workspace_modules wm
    WHERE wm.workspace_id = _workspace_id
      AND wm.module_slug = 'fleet' AND wm.is_active
  ) THEN
    RAISE EXCEPTION 'O módulo Fleet não está activo neste workspace'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = _workspace_id AND wm.user_id = _user_id
  ) THEN
    RAISE EXCEPTION 'O utilizador tem de ser membro do workspace'
      USING ERRCODE = '23503';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.core_entities ce
    WHERE ce.id = _person_entity_id
      AND ce.workspace_id = _workspace_id
      AND ce.entity_type = 'person'
  ) THEN
    RAISE EXCEPTION 'A entidade pessoal não pertence a este workspace'
      USING ERRCODE = '23503';
  END IF;

  INSERT INTO private.fleet_member_person_links (
    workspace_id, user_id, person_entity_id, granted_by, granted_at
  )
  VALUES (_workspace_id, _user_id, _person_entity_id, auth.uid(), clock_timestamp())
  ON CONFLICT (workspace_id, user_id) DO UPDATE
    SET person_entity_id = EXCLUDED.person_entity_id,
        granted_by = EXCLUDED.granted_by,
        granted_at = EXCLUDED.granted_at;

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_fleet_set_member_person(uuid, uuid, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_set_member_person(uuid, uuid, uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_fleet_my_assigned_vehicles(_workspace_id uuid)
RETURNS TABLE (
  assignment_id uuid,
  asset_id uuid,
  display_name text,
  registration_number text,
  make text,
  model text,
  asset_status text,
  assignment_starts_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM public.fkt_account_approvals aa
       WHERE aa.user_id = auth.uid() AND aa.status IN ('pending', 'approved')
     )
     OR NOT EXISTS (
       SELECT 1 FROM public.workspace_members wm
       WHERE wm.workspace_id = _workspace_id AND wm.user_id = auth.uid()
     )
     OR NOT EXISTS (
       SELECT 1 FROM public.workspace_modules mod
       WHERE mod.workspace_id = _workspace_id
         AND mod.module_slug = 'fleet' AND mod.is_active
     ) THEN
    RAISE EXCEPTION 'Acesso pessoal Fleet não autorizado'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT fa.id, a.id, a.display_name, a.registration_number,
         a.make, a.model, a.status, fa.starts_at
  FROM private.fleet_member_person_links link
  JOIN public.fleet_assignments fa
    ON fa.workspace_id = link.workspace_id
   AND fa.person_entity_id = link.person_entity_id
  JOIN public.fleet_assets a
    ON a.workspace_id = fa.workspace_id AND a.id = fa.asset_id
  WHERE link.workspace_id = _workspace_id
    AND link.user_id = auth.uid()
    AND fa.status = 'active'
    AND fa.starts_at <= clock_timestamp()
    AND (fa.ends_at IS NULL OR fa.ends_at > clock_timestamp())
    AND a.status <> 'archived'
  ORDER BY fa.starts_at DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_fleet_my_assigned_vehicles(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_my_assigned_vehicles(uuid)
  TO authenticated;

COMMENT ON TABLE private.fleet_member_person_links IS
  'Associação explícita e exclusiva, gerida pelo Owner, entre membro do workspace e entidade pessoal Core para leitura Fleet limitada.';
COMMENT ON FUNCTION public.fkt_fleet_my_assigned_vehicles(uuid) IS
  'Devolve apenas os campos básicos das viaturas com afectação activa à entidade pessoal associada ao utilizador autenticado; não concede leitura das tabelas Fleet.';

COMMIT;
