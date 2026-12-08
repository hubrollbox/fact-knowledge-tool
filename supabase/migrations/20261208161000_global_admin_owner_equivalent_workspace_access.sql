-- Global Admin receives Owner-equivalent operational access without becoming
-- a workspace member or changing the customer's ownership.
BEGIN;

CREATE OR REPLACE FUNCTION private.workspace_has_owner_access(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT _ws IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.workspaces w WHERE w.id = _ws
    )
    AND (
      private.workspace_is_owner(_ws)
      OR private.is_fkt_global_admin()
    );
$function$;

REVOKE ALL ON FUNCTION private.workspace_has_owner_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_has_owner_access(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.workspace_can_read(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.workspace_has_owner_access(_ws)
    OR private.workspace_role_for_current_user(_ws) IS NOT NULL;
$function$;

CREATE OR REPLACE FUNCTION private.workspace_can_write(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.workspace_has_owner_access(_ws)
    OR COALESCE(
      private.workspace_role_for_current_user(_ws) = 'editor',
      false
    );
$function$;

CREATE OR REPLACE FUNCTION private.workspace_can_manage_members(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.workspace_has_owner_access(_ws);
$function$;

CREATE OR REPLACE FUNCTION private.workspace_owner_id(_ws uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT w.user_id
  FROM public.workspaces w
  WHERE w.id = _ws
    AND private.workspace_can_read(_ws);
$function$;

CREATE OR REPLACE FUNCTION private.can_manage_workspace_module(_workspace_id uuid, _module_slug text)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $function$
  SELECT COALESCE(
    private.workspace_has_owner_access(_workspace_id)
    AND (
      private.is_fkt_global_admin()
      OR _module_slug = 'core'
      OR (
        _module_slug IN ('juridico', 'canil', 'dev', 'inspect')
        AND COALESCE(auth.jwt() -> 'app_metadata' ->> 'fkt_demo', 'false') = 'true'
        AND auth.jwt() -> 'app_metadata' ->> 'fkt_demo_workspace_id' = _workspace_id::text
      )
    ),
    false
  );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_manage_audit_templates(_organisation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      JOIN public.workspaces w ON w.id = io.workspace_id
      WHERE io.id = _organisation_id
        AND io.status = 'active'
        AND private.workspace_has_owner_access(w.id)
        AND private.inspect_is_organisation_module_active(_organisation_id)
        AND (
          EXISTS (
            SELECT 1 FROM public.workspace_modules wm
            WHERE wm.workspace_id = w.id
              AND wm.module_slug = 'inspect'
              AND wm.is_active = true
          )
          OR (
            w.modulo = 'inspect'
            AND NOT EXISTS (
              SELECT 1 FROM public.workspace_modules wm
              WHERE wm.workspace_id = w.id
                AND wm.module_slug = 'inspect'
            )
          )
        )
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
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _workspace_id uuid;
  _actor_id uuid := (SELECT auth.uid());
  _core_role text;
  _is_global_admin boolean := private.is_fkt_global_admin();
BEGIN
  IF _actor_id IS NULL
    OR _target_user_id IS NULL
    OR _target_user_id = _actor_id
    OR _operation IS NULL
    OR _operation NOT IN ('grant', 'revoke')
    OR _target_role IS NULL
    OR _target_role NOT IN ('manager', 'haccp_responsible', 'staff', 'viewer') THEN
    RETURN false;
  END IF;

  SELECT io.workspace_id
    INTO _workspace_id
  FROM public.inspect_organisations io
  JOIN public.inspect_establishments e
    ON e.inspect_organisation_id = io.id
  WHERE io.id = _organisation_id
    AND e.id = _establishment_id
    AND (
      _operation = 'revoke'
      OR (io.status = 'active' AND e.status = 'active')
    );

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  PERFORM 1
  FROM public.inspect_establishments e
  WHERE e.id = _establishment_id
    AND e.inspect_organisation_id = _organisation_id
  FOR UPDATE;

  _core_role := private.workspace_role_for_current_user(_workspace_id);

  IF _operation = 'grant' THEN
    IF private.workspace_role_for_user(_workspace_id, _target_user_id) IS NULL THEN
      RETURN false;
    END IF;

    IF _target_role = 'manager' THEN
      RETURN (_core_role = 'owner' OR _is_global_admin)
        AND NOT EXISTS (
          SELECT 1
          FROM public.inspect_establishment_memberships m
          WHERE m.inspect_organisation_id = _organisation_id
            AND m.establishment_id = _establishment_id
            AND m.role = 'manager'
            AND m.valid_from <= clock_timestamp()
            AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
            AND private.workspace_role_for_user(_workspace_id, m.user_id) IS NOT NULL
        );
    END IF;

    RETURN private.inspect_has_active_establishment_role(
      _organisation_id, _establishment_id, ARRAY['manager']::text[]
    );
  END IF;

  IF _target_role = 'manager' THEN
    RETURN _core_role = 'owner' OR _is_global_admin;
  END IF;

  -- Lower establishment roles remain governed by the Inspect Manager role;
  -- this is a domain assignment, not a Core workspace permission.
  RETURN EXISTS (
    SELECT 1
    FROM public.inspect_establishment_memberships m
    JOIN public.inspect_organisations io ON io.id = m.inspect_organisation_id
    JOIN public.workspaces w ON w.id = io.workspace_id
    WHERE m.inspect_organisation_id = _organisation_id
      AND m.establishment_id = _establishment_id
      AND m.user_id = _actor_id
      AND m.role = 'manager'
      AND m.valid_from <= clock_timestamp()
      AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
      AND private.workspace_role_for_user(w.id, _actor_id) IS NOT NULL
  );
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_is_audit_workspace_manager(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audits a
      JOIN public.inspect_organisations io ON io.id = a.inspect_organisation_id
      WHERE a.id = _audit_id
        AND private.workspace_has_owner_access(io.workspace_id)
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_is_audit_workspace_member(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audits a
      JOIN public.inspect_organisations io ON io.id = a.inspect_organisation_id
      WHERE a.id = _audit_id
        AND private.workspace_can_read(io.workspace_id)
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_has_active_audit_assignment(
  _audit_id uuid,
  _roles text[] DEFAULT NULL::text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.inspect_is_audit_workspace_member(_audit_id)
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audit_assignments aa
      JOIN public.inspect_audits a ON a.id = aa.audit_id
      JOIN public.inspect_organisations io ON io.id = a.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id = a.establishment_id
       AND e.inspect_organisation_id = a.inspect_organisation_id
      WHERE aa.audit_id = _audit_id
        AND aa.user_id = (SELECT auth.uid())
        AND aa.status = 'active'
        AND aa.valid_from <= now()
        AND (aa.valid_until IS NULL OR aa.valid_until > now())
        AND io.status = 'active'
        AND e.status = 'active'
        AND private.inspect_is_organisation_module_active(io.id)
        AND (
          aa.assignment_role = 'observer'
          OR private.workspace_has_owner_access(io.workspace_id)
          OR private.workspace_role_for_current_user(io.workspace_id) = 'editor'
        )
        AND (_roles IS NULL OR aa.assignment_role = ANY(_roles))
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_validate_establishment_timezone()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_workspace_id uuid;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.time_zone IS NULL THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    SELECT io.workspace_id
      INTO v_workspace_id
    FROM public.inspect_organisations io
    WHERE io.id = NEW.inspect_organisation_id;

    IF v_workspace_id IS NULL
       OR (
         NOT private.workspace_has_owner_access(v_workspace_id)
         AND NOT private.inspect_has_active_establishment_role(
           NEW.inspect_organisation_id,
           NEW.id,
           ARRAY['manager']::text[]
         )
       ) THEN
      RAISE EXCEPTION 'Só o proprietário ou gerente pode definir o fuso horário'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NEW.time_zone IS NULL THEN
    RETURN NEW;
  END IF;

  IF length(btrim(NEW.time_zone)) = 0
     OR NOT EXISTS (
       SELECT 1
       FROM pg_catalog.pg_timezone_names z
       WHERE z.name = NEW.time_zone
     ) THEN
    RAISE EXCEPTION 'Indique um fuso horário IANA válido (por exemplo Europe/Lisbon)'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.obras_remover_foto_privileged(p_foto_id uuid, p_motivo text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_workspace_id uuid;
  v_removed_at timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'É necessário iniciar sessão';
  END IF;

  IF p_motivo IS NULL OR length(btrim(p_motivo)) = 0 THEN
    RAISE EXCEPTION 'O motivo da remoção é obrigatório';
  END IF;
  IF length(btrim(p_motivo)) > 1000 THEN
    RAISE EXCEPTION 'O motivo da remoção não pode exceder 1000 caracteres';
  END IF;

  SELECT f.workspace_id, f.removed_at
    INTO v_workspace_id, v_removed_at
  FROM public.obras_fotos AS f
  WHERE f.id = p_foto_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fotografia não encontrada';
  END IF;

  IF NOT private.workspace_has_owner_access(v_workspace_id) THEN
    RAISE EXCEPTION 'Apenas o Owner pode remover uma fotografia';
  END IF;

  IF v_removed_at IS NOT NULL THEN
    RAISE EXCEPTION 'A fotografia já foi marcada como removida';
  END IF;

  UPDATE public.obras_fotos
  SET removed_at = clock_timestamp(),
      removed_by = auth.uid(),
      removal_reason = btrim(p_motivo)
  WHERE id = p_foto_id;

  RETURN p_foto_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_obras_acao_anexo(
  _acao_id uuid,
  _documento_id uuid,
  _versao_id uuid,
  _storage_path text,
  _nome_ficheiro text,
  _mime_type text,
  _tamanho_bytes bigint,
  _actor_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
  v_workspace_id uuid;
  v_obra_id uuid;
  v_anexo_id uuid;
  v_folders text[];
BEGIN
  IF _actor_id IS NULL OR _acao_id IS NULL OR _documento_id IS NULL OR _versao_id IS NULL THEN
    RAISE EXCEPTION 'Identificadores do anexo inválidos';
  END IF;

  IF _nome_ficheiro IS NULL OR length(btrim(_nome_ficheiro)) NOT BETWEEN 1 AND 255 THEN
    RAISE EXCEPTION 'Nome de ficheiro inválido';
  END IF;

  IF _mime_type IS NULL OR _mime_type NOT IN (
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'image/jpeg',
    'image/png'
  ) THEN
    RAISE EXCEPTION 'Formato de ficheiro não permitido';
  END IF;

  IF _tamanho_bytes IS NULL OR _tamanho_bytes NOT BETWEEN 1 AND 26214400 THEN
    RAISE EXCEPTION 'O ficheiro excede o limite permitido ou está vazio';
  END IF;

  SELECT a.workspace_id, a.obra_id
    INTO v_workspace_id, v_obra_id
  FROM public.obras_acoes AS a
  WHERE a.id = _acao_id
  FOR KEY SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Acção não encontrada';
  END IF;

  -- The Edge Function passes only the ID obtained from auth.getUser().
  -- Repeat the workspace-write check here; this RPC is executable only by service_role.
  IF NOT (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = v_workspace_id AND w.user_id = _actor_id
    )
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = v_workspace_id
        AND wm.user_id = _actor_id
        AND wm.role IN ('owner', '__legacy_admin_disabled__', 'editor')
    )
    OR EXISTS (
      SELECT 1
      FROM public.fkt_global_admins ga
      JOIN public.workspaces w ON w.id = v_workspace_id
      WHERE ga.user_id = _actor_id
    )
  ) THEN
    RAISE EXCEPTION 'Sem permissões para anexar ficheiros a esta acção';
  END IF;

  -- Preserve the authenticated actor in append-only history triggers even
  -- though this RPC runs with the server's service_role credentials.
  PERFORM set_config('request.jwt.claim.sub', _actor_id::text, true);

  IF _storage_path IS NULL OR length(_storage_path) > 1024 THEN
    RAISE EXCEPTION 'Caminho do ficheiro inválido';
  END IF;

  v_folders := storage.foldername(_storage_path);
  IF cardinality(v_folders) <> 4
     OR v_folders[1] IS DISTINCT FROM v_workspace_id::text
     OR v_folders[2] IS DISTINCT FROM v_obra_id::text
     OR v_folders[3] IS DISTINCT FROM _documento_id::text
     OR v_folders[4] IS DISTINCT FROM _versao_id::text THEN
    RAISE EXCEPTION 'O ficheiro não pertence à obra e à acção indicadas';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM storage.objects AS o
    WHERE o.bucket_id = 'obras-acoes-anexos'
      AND o.name = _storage_path
      AND o.metadata->>'mimetype' = _mime_type
      AND (o.metadata->>'size')::bigint = _tamanho_bytes
  ) THEN
    RAISE EXCEPTION 'O ficheiro validado não existe no arquivo de anexos';
  END IF;

  INSERT INTO public.obras_documentos (
    id, workspace_id, obra_id, titulo, categoria,
    entidade_origem, identificador, notas, created_by
  ) VALUES (
    _documento_id, v_workspace_id, v_obra_id,
    'Anexo: ' || _nome_ficheiro, 'outro',
    'FKT Works', _acao_id::text,
    'Ficheiro anexado a uma acção.', _actor_id
  );

  INSERT INTO public.obras_documento_versoes (
    id, documento_id, workspace_id, obra_id, numero_versao,
    storage_path, nome_ficheiro, mime_type, tamanho_bytes, uploaded_by
  ) VALUES (
    _versao_id, _documento_id, v_workspace_id, v_obra_id, 1,
    _storage_path, _nome_ficheiro, _mime_type, _tamanho_bytes, _actor_id
  );

  INSERT INTO public.obras_acoes_anexos (
    acao_id, documento_versao_id, workspace_id, obra_id, criado_por
  ) VALUES (
    _acao_id, _versao_id, v_workspace_id, v_obra_id, _actor_id
  )
  RETURNING id INTO v_anexo_id;

  RETURN v_anexo_id;
END;
$function$;

-- Owner-equivalent workspace configuration. The strict workspace_is_owner()
-- helper remains unchanged and continues to represent the real customer owner.
DROP POLICY IF EXISTS inspect_establishment_memberships_select ON public.inspect_establishment_memberships;
CREATE POLICY inspect_establishment_memberships_select
ON public.inspect_establishment_memberships
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.inspect_organisations io
    WHERE io.id = inspect_establishment_memberships.inspect_organisation_id
      AND (
        private.workspace_has_owner_access(io.workspace_id)
        OR private.inspect_can_read_establishment_history(
          inspect_establishment_memberships.inspect_organisation_id,
          inspect_establishment_memberships.establishment_id
        )
      )
  )
);

DROP POLICY IF EXISTS inspect_organisations_insert ON public.inspect_organisations;
CREATE POLICY inspect_organisations_insert
ON public.inspect_organisations
FOR INSERT TO authenticated
WITH CHECK (
  private.workspace_has_owner_access(workspace_id)
  AND EXISTS (
    SELECT 1
    FROM public.workspaces w
    WHERE w.id = inspect_organisations.workspace_id
      AND (
        EXISTS (
          SELECT 1 FROM public.workspace_modules wm
          WHERE wm.workspace_id = w.id
            AND wm.module_slug = 'inspect'
            AND wm.is_active = true
        )
        OR (
          w.modulo = 'inspect'
          AND NOT EXISTS (
            SELECT 1 FROM public.workspace_modules wm
            WHERE wm.workspace_id = w.id
              AND wm.module_slug = 'inspect'
          )
        )
      )
  )
);

DROP POLICY IF EXISTS inspect_organisations_update ON public.inspect_organisations;
CREATE POLICY inspect_organisations_update
ON public.inspect_organisations
FOR UPDATE TO authenticated
USING (private.workspace_has_owner_access(workspace_id))
WITH CHECK (private.workspace_has_owner_access(workspace_id));

DROP POLICY IF EXISTS workspace_module_onboarding_delete_owner ON public.workspace_module_onboarding;
CREATE POLICY workspace_module_onboarding_delete_owner
ON public.workspace_module_onboarding
FOR DELETE TO authenticated
USING (private.workspace_has_owner_access(workspace_id));

DROP POLICY IF EXISTS workspace_modules_delete_owner ON public.workspace_modules;
CREATE POLICY workspace_modules_delete_owner
ON public.workspace_modules
FOR DELETE TO authenticated
USING (
  private.workspace_has_owner_access(workspace_id)
  AND private.can_manage_workspace_module(workspace_id, module_slug)
);

DROP POLICY IF EXISTS workspace_modules_insert_owner ON public.workspace_modules;
CREATE POLICY workspace_modules_insert_owner
ON public.workspace_modules
FOR INSERT TO authenticated
WITH CHECK (
  private.workspace_has_owner_access(workspace_id)
  AND private.can_manage_workspace_module(workspace_id, module_slug)
);

DROP POLICY IF EXISTS workspace_modules_update_owner ON public.workspace_modules;
CREATE POLICY workspace_modules_update_owner
ON public.workspace_modules
FOR UPDATE TO authenticated
USING (
  private.workspace_has_owner_access(workspace_id)
  AND private.can_manage_workspace_module(workspace_id, module_slug)
)
WITH CHECK (
  private.workspace_has_owner_access(workspace_id)
  AND private.can_manage_workspace_module(workspace_id, module_slug)
);

DROP POLICY IF EXISTS workspaces_delete_owner ON public.workspaces;
CREATE POLICY workspaces_delete_owner
ON public.workspaces
FOR DELETE TO authenticated
USING (private.workspace_has_owner_access(id));

DROP POLICY IF EXISTS workspaces_update_owner ON public.workspaces;
CREATE POLICY workspaces_update_owner
ON public.workspaces
FOR UPDATE TO authenticated
USING (private.workspace_has_owner_access(id))
WITH CHECK (
  private.workspace_has_owner_access(id)
  AND user_id = private.workspace_owner_id(id)
);

-- Private, append-only evidence for sensitive Global Admin workspace operations.
CREATE TABLE IF NOT EXISTS private.fkt_global_admin_workspace_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid NOT NULL,
  workspace_id uuid,
  table_name text NOT NULL,
  record_key text,
  operation text NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE')),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

REVOKE ALL ON TABLE private.fkt_global_admin_workspace_audit FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.audit_global_admin_workspace_operation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_row jsonb;
  v_workspace_id uuid;
  v_record_key text;
  v_old_data jsonb;
  v_new_data jsonb;
BEGIN
  IF v_actor IS NULL OR NOT private.is_fkt_global_admin() THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  v_row := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;

  IF TG_TABLE_NAME = 'workspaces' THEN
    v_workspace_id := NULLIF(v_row ->> 'id', '')::uuid;
  ELSIF TG_TABLE_NAME = 'inspect_establishment_memberships' THEN
    SELECT io.workspace_id
      INTO v_workspace_id
    FROM public.inspect_organisations io
    WHERE io.id = NULLIF(v_row ->> 'inspect_organisation_id', '')::uuid;
  ELSE
    v_workspace_id := NULLIF(v_row ->> 'workspace_id', '')::uuid;
  END IF;

  v_record_key := COALESCE(
    NULLIF(v_row ->> 'id', ''),
    concat_ws(':', NULLIF(v_row ->> 'workspace_id', ''), NULLIF(v_row ->> 'user_id', '')),
    NULLIF(v_row ->> 'inspect_organisation_id', '')
  );

  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    v_old_data := to_jsonb(OLD);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    v_new_data := to_jsonb(NEW);
  END IF;

  INSERT INTO private.fkt_global_admin_workspace_audit (
    actor_user_id, workspace_id, table_name, record_key, operation, old_data, new_data
  ) VALUES (
    v_actor,
    v_workspace_id,
    TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME,
    v_record_key,
    TG_OP,
    v_old_data,
    v_new_data
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.audit_global_admin_workspace_operation() FROM PUBLIC, anon, authenticated;

DO $audit_triggers$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'workspaces',
    'workspace_members',
    'workspace_modules',
    'workspace_module_onboarding',
    'inspect_organisations',
    'inspect_establishment_memberships',
    'obras_fotos',
    'obras_documentos',
    'obras_documento_versoes',
    'obras_acoes_anexos'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS audit_global_admin_workspace_operation ON public.%I', v_table);
    EXECUTE format(
      'CREATE TRIGGER audit_global_admin_workspace_operation AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.audit_global_admin_workspace_operation()',
      v_table
    );
  END LOOP;
END;
$audit_triggers$;

COMMIT;
