-- Enable controlled FKT Jurídico activation by the Global Administrator.
-- This does not make the module publicly available or enable self-service activation.
BEGIN;

CREATE OR REPLACE FUNCTION private.workspace_module_is_active(
  _workspace_id uuid,
  _module_slug text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT CASE
    WHEN _module_slug = 'juridico' THEN EXISTS (
      SELECT 1
      FROM public.workspace_modules wm
      WHERE wm.workspace_id = _workspace_id
        AND wm.module_slug = _module_slug
        AND wm.is_active IS TRUE
        AND EXISTS (
          SELECT 1
          FROM public.fkt_global_admin_module_audit a
          WHERE a.workspace_id = wm.workspace_id
            AND a.module_slug = 'juridico'
            AND a.action = 'activated'
            AND a.note LIKE 'FKT Lex controlled test activation v1%'
        )
    )
    ELSE EXISTS (
      SELECT 1
      FROM public.workspace_modules wm
      WHERE wm.workspace_id = _workspace_id
        AND wm.module_slug = _module_slug
        AND wm.is_active IS TRUE
    )
  END;
$function$;

REVOKE ALL ON FUNCTION private.workspace_module_is_active(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_module_is_active(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_workspace_active_modules(_workspace_id uuid)
RETURNS TABLE(module_slug text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT wm.module_slug
  FROM public.workspace_modules wm
  WHERE wm.workspace_id = _workspace_id
    AND wm.is_active IS TRUE
    AND public.workspace_can_read(_workspace_id, auth.uid())
    AND private.workspace_module_access_allowed(_workspace_id, wm.module_slug)
  ORDER BY wm.module_slug;
$function$;

REVOKE ALL ON FUNCTION public.fkt_workspace_active_modules(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_workspace_active_modules(uuid) TO authenticated;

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

  IF _module_slug IS NULL OR _module_slug NOT IN
    ('obras', 'inspect', 'perito', 'juridico', 'canil', 'fleet') THEN
    RAISE EXCEPTION 'Módulo não disponível para activação de piloto'
      USING ERRCODE = '22023';
  END IF;

  PERFORM 1 FROM public.workspaces w WHERE w.id = _workspace_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace inexistente' USING ERRCODE = 'P0002';
  END IF;

  PERFORM 1
  FROM public.workspace_modules wm
  WHERE wm.workspace_id = _workspace_id
    AND wm.module_slug = _module_slug
  FOR UPDATE;

  SELECT private.workspace_module_is_active(_workspace_id, _module_slug)
    INTO _was_active;

  IF COALESCE(_was_active, false) THEN
    RAISE EXCEPTION 'O módulo já está activo neste workspace'
      USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.workspace_modules
    (workspace_id, module_slug, is_active, activated_at, activated_by)
  VALUES (_workspace_id, _module_slug, true, clock_timestamp(), _actor)
  ON CONFLICT (workspace_id, module_slug) DO UPDATE SET
    is_active = true,
    activated_at = clock_timestamp(),
    activated_by = EXCLUDED.activated_by,
    updated_at = clock_timestamp();

  INSERT INTO public.workspace_module_onboarding
    (workspace_id, module_slug, status, current_step, started_at, updated_at)
  VALUES (_workspace_id, _module_slug, 'in_progress', 'first_record',
          clock_timestamp(), clock_timestamp())
  ON CONFLICT (workspace_id, module_slug) DO NOTHING;

  INSERT INTO public.fkt_global_admin_module_audit
    (workspace_id, module_slug, action, actor_user_id, note)
  VALUES (
    _workspace_id,
    _module_slug,
    'activated',
    _actor,
    CASE
      WHEN _module_slug = 'juridico' THEN
        concat_ws(' — ', 'FKT Lex controlled test activation v1', NULLIF(btrim(_note), ''))
      ELSE NULLIF(btrim(_note), '')
    END
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.fkt_global_admin_activate_module(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.fkt_global_admin_activate_module(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION private.fkt_global_admin_module_workspaces(_module_slug text)
RETURNS TABLE(
  workspace_id uuid,
  workspace_name text,
  owner_email text,
  module_active boolean,
  activated_at timestamptz,
  activated_by_email text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global'
      USING ERRCODE = '42501';
  END IF;
  IF _module_slug IS NULL OR _module_slug NOT IN
    ('obras','inspect','perito','juridico','canil','fleet') THEN
    RAISE EXCEPTION 'Módulo não disponível para activação de piloto'
      USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT w.id,w.name::text,owner.email::text,
    private.workspace_module_is_active(w.id,_module_slug),
    wm.activated_at,activator.email::text
  FROM public.workspaces w
  LEFT JOIN public.workspace_modules wm
    ON wm.workspace_id=w.id AND wm.module_slug=_module_slug
  LEFT JOIN auth.users owner ON owner.id=w.user_id
  LEFT JOIN auth.users activator ON activator.id=wm.activated_by
  ORDER BY w.created_at DESC;
END;
$function$;

-- Restore the normal, audited conclusion lifecycle. Module activation and
-- workspace write permission remain mandatory; no global bypass is introduced.
CREATE OR REPLACE FUNCTION public.transition_juridico_conclusao(
  _conclusao_id uuid,
  _novo_estado text,
  _notas text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _processo_id uuid;
  _workspace_id uuid;
  _estado_actual text;
  _evento text;
  _event_id uuid;
  _actor uuid := auth.uid();
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária' USING ERRCODE = '42501';
  END IF;

  SELECT c.processo_id, c.workspace_id
    INTO _processo_id, _workspace_id
    FROM public.juridico_conclusoes c
   WHERE c.id = _conclusao_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conclusão não encontrada' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.workspace_can_write(_workspace_id, _actor)
     OR NOT private.workspace_module_access_allowed(_workspace_id, 'juridico') THEN
    RAISE EXCEPTION 'Sem permissões para rever esta conclusão' USING ERRCODE = '42501';
  END IF;

  SELECT e.estado_novo
    INTO _estado_actual
    FROM public.juridico_conclusoes_eventos e
   WHERE e.conclusao_id = _conclusao_id
   ORDER BY e.created_at DESC, e.id DESC
   LIMIT 1;

  IF _estado_actual IS NULL THEN
    RAISE EXCEPTION 'Histórico da conclusão indisponível' USING ERRCODE = '55000';
  END IF;

  IF _estado_actual = 'rascunho' AND _novo_estado = 'em_revisao' THEN
    _evento := 'submetida_revisao';
  ELSIF _estado_actual = 'em_revisao' AND _novo_estado = 'rascunho' THEN
    _evento := 'devolvida';
  ELSIF _estado_actual = 'em_revisao' AND _novo_estado = 'final' THEN
    _evento := 'aprovada';
  ELSIF _estado_actual = 'final' AND _novo_estado = 'rascunho' THEN
    _evento := 'reaberta';
  ELSE
    RAISE EXCEPTION 'Transição de estado não permitida: % -> %', _estado_actual, _novo_estado
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.juridico_conclusoes_eventos (
    conclusao_id, processo_id, workspace_id, evento,
    estado_anterior, estado_novo, actor_id, notas
  )
  VALUES (
    _conclusao_id, _processo_id, _workspace_id, _evento,
    _estado_actual, _novo_estado, _actor, NULLIF(btrim(_notas), '')
  )
  RETURNING id INTO _event_id;

  RETURN _event_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.transition_juridico_conclusao(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transition_juridico_conclusao(uuid, text, text) TO authenticated;

COMMENT ON FUNCTION public.fkt_workspace_active_modules(uuid) IS
  'Lista módulos efectivamente activos no workspace do actor, combinando membership/leitura e o gate central de entitlement.';
COMMENT ON FUNCTION private.workspace_module_is_active(uuid, text) IS
  'A activação é específica por workspace e registada em workspace_modules. Lex exige também um evento explícito de activação controlada, pelo que os registos históricos não concedem acesso. O acesso continua sujeito a membership, permissões e RLS.';
COMMENT ON FUNCTION private.workspace_module_access_allowed(uuid, text) IS
  'Restrictive module gate. Non-admin access requires the central workspace entitlement predicate; Lex requires a specific controlled-test activation audit marker. Global Admin retains the privileged access exception.';
COMMENT ON FUNCTION private.fkt_global_admin_activate_module(uuid, text, text) IS
  'Activação manual por workspace, exclusiva do Administrador Global e registada em auditoria. Lex pode ser activado apenas para workspaces seleccionados; não implica disponibilidade pública.';
COMMIT;
