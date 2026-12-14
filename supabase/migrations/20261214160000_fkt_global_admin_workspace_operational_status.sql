-- Extend the read-only Global Admin workspace detail with real module and Core trial state.
-- No ownership, membership, activation or trial data is changed by this RPC.
BEGIN;

CREATE OR REPLACE FUNCTION private.fkt_global_admin_entity_detail(
  _user_id uuid DEFAULT NULL,
  _workspace_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global' USING ERRCODE = '42501';
  END IF;

  IF (_user_id IS NULL) = (_workspace_id IS NULL) THEN
    RAISE EXCEPTION 'Indique exactamente um utilizador ou workspace' USING ERRCODE = '22023';
  END IF;

  IF _user_id IS NOT NULL THEN
    SELECT jsonb_build_object(
      'type', 'user',
      'user', jsonb_build_object(
        'user_id', u.id,
        'email', u.email,
        'created_at', u.created_at,
        'last_sign_in_at', u.last_sign_in_at,
        'is_global_admin', EXISTS (
          SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = u.id
        )
      ),
      'workspaces', COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'workspace_id', membership.workspace_id,
            'name', membership.name,
            'module', membership.modulo,
            'role', membership.role,
            'created_at', membership.created_at
          ) ORDER BY membership.created_at DESC, membership.workspace_id
        )
        FROM (
          SELECT w.id AS workspace_id, w.name, w.modulo, 'Owner'::text AS role, w.created_at
          FROM public.workspaces w
          WHERE w.user_id = u.id
          UNION
          SELECT w.id, w.name, w.modulo, wm.role, w.created_at
          FROM public.workspace_members wm
          JOIN public.workspaces w ON w.id = wm.workspace_id
          WHERE wm.user_id = u.id AND w.user_id <> u.id
        ) membership
      ), '[]'::jsonb)
    ) INTO result
    FROM auth.users u
    WHERE u.id = _user_id;

    IF result IS NULL THEN
      RAISE EXCEPTION 'Utilizador não encontrado' USING ERRCODE = 'P0002';
    END IF;
    RETURN result;
  END IF;

  SELECT jsonb_build_object(
    'type', 'workspace',
    'workspace', jsonb_build_object(
      'workspace_id', w.id,
      'name', w.name,
      'module', w.modulo,
      'owner_user_id', w.user_id,
      'owner_email', owner.email,
      'created_at', w.created_at,
      'updated_at', w.updated_at
    ),
    'members', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'user_id', member.user_id,
          'email', member.email,
          'role', member.role,
          'created_at', member.created_at
        ) ORDER BY member.created_at, member.user_id
      )
      FROM (
        SELECT w.user_id, owner.email, 'Owner'::text AS role, w.created_at
        UNION
        SELECT wm.user_id, u.email, wm.role, wm.created_at
        FROM public.workspace_members wm
        LEFT JOIN auth.users u ON u.id = wm.user_id
        WHERE wm.workspace_id = w.id AND wm.user_id <> w.user_id
      ) member
    ), '[]'::jsonb),
    'member_count', (
      SELECT count(DISTINCT member_ids.user_id)
      FROM (
        SELECT w.user_id AS user_id
        UNION
        SELECT wm.user_id FROM public.workspace_members wm WHERE wm.workspace_id = w.id
      ) member_ids
    ),
    'active_modules', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'module_slug', wm.module_slug,
          'activated_at', wm.activated_at,
          'activated_by_email', activator.email
        ) ORDER BY wm.module_slug
      )
      FROM public.workspace_modules wm
      LEFT JOIN auth.users activator ON activator.id = wm.activated_by
      WHERE wm.workspace_id = w.id AND wm.is_active = true
    ), '[]'::jsonb),
    'core_trial', (
      SELECT CASE
        WHEN rp.workspace_id IS NULL THEN jsonb_build_object('status', 'legacy')
        WHEN EXISTS (
          SELECT 1 FROM public.workspace_modules active_module
          WHERE active_module.workspace_id = w.id
            AND active_module.is_active = true
            AND active_module.module_slug <> 'core'
        ) THEN jsonb_build_object(
          'status', 'module_active',
          'started_at', rp.trial_started_at,
          'expires_at', rp.trial_expires_at
        )
        WHEN rp.trial_expires_at > clock_timestamp() THEN jsonb_build_object(
          'status', 'trial_active',
          'started_at', rp.trial_started_at,
          'expires_at', rp.trial_expires_at
        )
        ELSE jsonb_build_object(
          'status', 'expired',
          'started_at', rp.trial_started_at,
          'expires_at', rp.trial_expires_at
        )
      END
      FROM (SELECT w.id AS workspace_id) requested
      LEFT JOIN public.workspace_registration_profiles rp
        ON rp.workspace_id = requested.workspace_id
    )
  ) INTO result
  FROM public.workspaces w
  LEFT JOIN auth.users owner ON owner.id = w.user_id
  WHERE w.id = _workspace_id;

  IF result IS NULL THEN
    RAISE EXCEPTION 'Workspace não encontrado' USING ERRCODE = 'P0002';
  END IF;
  RETURN result;
END;
$function$;

REVOKE ALL ON FUNCTION private.fkt_global_admin_entity_detail(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.fkt_global_admin_entity_detail(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_entity_detail(
  _user_id uuid DEFAULT NULL,
  _workspace_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.fkt_global_admin_entity_detail(_user_id, _workspace_id);
$function$;

REVOKE ALL ON FUNCTION public.fkt_global_admin_entity_detail(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_entity_detail(uuid, uuid) TO authenticated;

COMMIT;
