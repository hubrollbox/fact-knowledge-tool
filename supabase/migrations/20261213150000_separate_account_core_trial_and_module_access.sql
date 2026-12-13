-- Separate account eligibility from Core trial access and module entitlements.
-- Pending is the normal post-signup state; only explicitly rejected accounts are blocked.
-- Existing workspace permissions remain necessary; module tables receive independent
-- restrictive gates so removing global approval cannot expose inactive modules.
BEGIN;

CREATE OR REPLACE FUNCTION private.fkt_account_is_approved()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND (
       private.is_fkt_global_admin()
       OR EXISTS (
         SELECT 1
         FROM public.fkt_account_approvals a
         WHERE a.user_id = auth.uid()
           AND a.status IN ('pending', 'approved')
       )
     );
$function$;

COMMENT ON FUNCTION private.fkt_account_is_approved() IS
  'Helper legado de elegibilidade da conta: pending e approved podem autenticar; rejected é bloqueado. Não concede módulos nem substitui Core trial, membership ou RLS.';

CREATE OR REPLACE FUNCTION private.workspace_module_access_allowed(
  _workspace_id uuid,
  _module_slug text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT auth.uid() IS NOT NULL
    AND (
      private.is_fkt_global_admin()
      OR EXISTS (
        SELECT 1
        FROM public.workspaces w
        WHERE w.id = _workspace_id
          AND EXISTS (
            SELECT 1
            FROM public.workspace_modules wm
            WHERE wm.workspace_id = w.id
              AND wm.module_slug = _module_slug
              AND wm.is_active IS TRUE
          )
      )
    );
$function$;

REVOKE ALL ON FUNCTION private.workspace_module_access_allowed(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_module_access_allowed(uuid, text) TO authenticated;

COMMENT ON FUNCTION private.workspace_module_access_allowed(uuid, text) IS
  'Gate restritivo de módulo por workspace. workspace_modules é a única fonte de verdade; a ausência de registo ou is_active=false nega acesso. Membership e permissões continuam a ser verificadas pelas policies permissivas.';

-- Security-definer entry points must enforce module entitlements themselves;
-- they do not inherit the caller's table RLS policies.
CREATE OR REPLACE FUNCTION private.obras_can_read(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.fkt_account_is_approved()
    AND private.workspace_module_access_allowed(_ws, 'obras')
    AND public.workspace_can_read(_ws, auth.uid());
$function$;

CREATE OR REPLACE FUNCTION private.obras_can_write(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.fkt_account_is_approved()
    AND private.workspace_module_access_allowed(_ws, 'obras')
    AND public.workspace_can_write(_ws, auth.uid());
$function$;

CREATE OR REPLACE FUNCTION public.obras_can_write(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.obras_can_write(_ws);
$function$;

CREATE OR REPLACE FUNCTION private.obras_taxas_iva_can_read()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT public.is_fkt_global_admin()
    OR EXISTS (
      SELECT 1
      FROM public.workspace_modules wm
      JOIN public.workspaces w ON w.id = wm.workspace_id
      WHERE wm.module_slug = 'obras'
        AND wm.is_active IS TRUE
        AND private.workspace_can_read(w.id)
    );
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

  IF NOT private.fkt_account_is_approved()
     OR NOT private.workspace_has_owner_access(v_workspace_id)
     OR NOT private.workspace_module_access_allowed(v_workspace_id, 'obras') THEN
    RAISE EXCEPTION 'Apenas o Owner de um workspace com Works activo pode remover uma fotografia'
      USING ERRCODE = '42501';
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
        AND private.inspect_is_audit_module_active(_audit_id)
    );
$function$;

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

CREATE OR REPLACE FUNCTION public.sincronizar_alertas_prazos_juridicos()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := (SELECT auth.uid());
  v_count integer := 0;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'É necessário iniciar sessão';
  END IF;

  UPDATE public.alertas a
  SET lido = true
  WHERE a.user_id = v_user
    AND a.modulo = 'juridico'
    AND a.referencia_tipo = 'juridico_processos'
    AND a.tipo IN ('prazo_proximo','prazo_atrasado')
    AND a.lido = false
    AND private.workspace_module_access_allowed(a.workspace_id, 'juridico')
    AND NOT EXISTS (
      SELECT 1
      FROM public.juridico_prazos p
      JOIN public.juridico_processos proc
        ON proc.id = p.processo_id AND proc.workspace_id = p.workspace_id
      WHERE p.workspace_id = a.workspace_id
        AND p.processo_id = a.referencia_id
        AND p.responsavel_id = v_user
        AND p.estado = 'pendente'
        AND p.data_limite <= CURRENT_DATE + GREATEST(p.antecedencia_alerta, 0)
        AND a.data_alerta = p.data_limite
        AND a.tipo = CASE WHEN p.data_limite < CURRENT_DATE THEN 'prazo_atrasado' ELSE 'prazo_proximo' END
        AND position(('[prazo:' || p.id::text || ']') in coalesce(a.descricao, '')) > 0
        AND position(p.descricao in coalesce(a.descricao, '')) > 0
    );

  INSERT INTO public.alertas (
    workspace_id, user_id, modulo, tipo, titulo, descricao,
    data_alerta, referencia_id, referencia_tipo
  )
  SELECT
    p.workspace_id,
    v_user,
    'juridico',
    CASE WHEN p.data_limite < CURRENT_DATE THEN 'prazo_atrasado' ELSE 'prazo_proximo' END,
    CASE WHEN p.data_limite < CURRENT_DATE THEN 'Prazo jurídico em atraso' ELSE 'Prazo jurídico próximo' END,
    p.descricao || E'\\nProcesso: ' || proc.titulo ||
      E'\\nData-limite: ' || to_char(p.data_limite, 'DD/MM/YYYY') ||
      E'\\n[prazo:' || p.id::text || ']',
    p.data_limite,
    p.processo_id,
    'juridico_processos'
  FROM public.juridico_prazos p
  JOIN public.juridico_processos proc
    ON proc.id = p.processo_id AND proc.workspace_id = p.workspace_id
  WHERE p.responsavel_id = v_user
    AND p.estado = 'pendente'
    AND p.data_limite <= CURRENT_DATE + GREATEST(p.antecedencia_alerta, 0)
    AND private.workspace_can_read(p.workspace_id)
    AND private.workspace_module_access_allowed(p.workspace_id, 'juridico')
  ON CONFLICT (workspace_id, user_id, referencia_id, referencia_tipo, tipo, data_alerta, (md5(coalesce(descricao, ''))))
    WHERE modulo = 'juridico'
      AND user_id IS NOT NULL
      AND referencia_id IS NOT NULL
      AND referencia_tipo = 'juridico_processos'
      AND tipo IN ('prazo_proximo','prazo_atrasado')
  DO NOTHING;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_enforce_account_approval()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.role() = 'authenticated'
     AND (
       auth.uid() IS NULL
       OR (
         NOT private.fkt_account_is_approved()
         AND COALESCE(current_setting('request.path', true), '') NOT IN (
           'rpc/fkt_account_access_status',
           '/rpc/fkt_account_access_status',
           '/rest/v1/rpc/fkt_account_access_status'
         )
       )
     )
  THEN
    RAISE EXCEPTION 'A conta não está autorizada a utilizar o FKT'
      USING ERRCODE = '42501';
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_is_organisation_module_active(_organisation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.inspect_organisations io
    JOIN public.workspaces w ON w.id = io.workspace_id
    WHERE io.id = _organisation_id
      AND io.status = 'active'
      AND EXISTS (
        SELECT 1
        FROM public.workspace_modules wm
        WHERE wm.workspace_id = w.id
          AND wm.module_slug = 'inspect'
          AND wm.is_active IS TRUE
      )
  );
$function$;

COMMENT ON FUNCTION private.inspect_is_organisation_module_active(uuid) IS
  'Confirma que a organização Inspect está activa e que o módulo Inspect está activo em workspace_modules; workspaces.modulo e preferências não concedem acesso.';

-- Replace the former global approval gate with an account-eligibility gate.
-- Every public RLS table keeps a restrictive account check: pending/approved
-- pass; rejected or missing account state fails closed.
DO $account_gate$
DECLARE
  _table record;
BEGIN
  FOR _table IN
    SELECT c.relname AS tablename
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
      AND c.relrowsecurity
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
      'fkt_account_approval_gate', _table.tablename);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
      'fkt_account_access_gate', _table.tablename);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (private.fkt_account_is_approved()) WITH CHECK (private.fkt_account_is_approved())',
      'fkt_account_access_gate',
      _table.tablename
    );
  END LOOP;
END;
$account_gate$;

-- Workspace-scoped module tables: module activation is checked independently
-- from account eligibility and workspace membership.
DO $workspace_module_gates$
DECLARE
  _table record;
BEGIN
  FOR _table IN
    SELECT DISTINCT
      c.table_name AS tablename,
      CASE
        WHEN c.table_name LIKE 'obras%' THEN 'obras'
        WHEN c.table_name LIKE 'juridico%' THEN 'juridico'
        WHEN c.table_name LIKE 'perito%' THEN 'perito'
        WHEN c.table_name LIKE 'canil%' THEN 'canil'
        WHEN c.table_name LIKE 'dev%' THEN 'dev'
      END AS module_slug
    FROM information_schema.columns c
    JOIN pg_class pc ON pc.relname = c.table_name
    JOIN pg_namespace pn ON pn.oid = pc.relnamespace AND pn.nspname = c.table_schema
    WHERE c.table_schema = 'public'
      AND c.column_name = 'workspace_id'
      AND pc.relkind IN ('r', 'p')
      AND pc.relrowsecurity
      AND (
        c.table_name LIKE 'obras%'
        OR c.table_name LIKE 'juridico%'
        OR c.table_name LIKE 'perito%'
        OR c.table_name LIKE 'canil%'
        OR c.table_name LIKE 'dev%'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
      'fkt_module_access_gate', _table.tablename);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (private.workspace_module_access_allowed(workspace_id, %L)) WITH CHECK (private.workspace_module_access_allowed(workspace_id, %L))',
      'fkt_module_access_gate',
      _table.tablename,
      _table.module_slug,
      _table.module_slug
    );
  END LOOP;
END;
$workspace_module_gates$;

-- Works photo uploads have a legacy permissive Storage policy that accepts
-- workspace writers as well as assigned field users. Add an independent module
-- gate so the writer branch cannot upload when Works is inactive.
DROP POLICY IF EXISTS obras_fotos_module_access_gate ON storage.objects;
CREATE POLICY obras_fotos_module_access_gate
ON storage.objects
AS RESTRICTIVE
FOR ALL
TO authenticated
USING (
  CASE
    WHEN bucket_id <> 'obras-fotos' THEN true
    WHEN split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
-- The helper validates organisation status and the owning workspace's active
-- Inspect entitlement. The organisation root itself is gated by workspace_id.
DO $inspect_module_gates$
DECLARE
  _table record;
BEGIN
  FOR _table IN
    SELECT DISTINCT c.table_name AS tablename
    FROM information_schema.columns c
    JOIN pg_class pc ON pc.relname = c.table_name
    JOIN pg_namespace pn ON pn.oid = pc.relnamespace AND pn.nspname = c.table_schema
    WHERE c.table_schema = 'public'
      AND c.column_name = 'inspect_organisation_id'
      AND c.table_name LIKE 'inspect\_%' ESCAPE '\'
      AND pc.relkind IN ('r', 'p')
      AND pc.relrowsecurity
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
      'fkt_module_access_gate', _table.tablename);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (private.is_fkt_global_admin() OR private.inspect_is_organisation_module_active(inspect_organisation_id)) WITH CHECK (private.is_fkt_global_admin() OR private.inspect_is_organisation_module_active(inspect_organisation_id))',
      'fkt_module_access_gate',
      _table.tablename
    );
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'inspect_organisations'
      AND c.relrowsecurity
  ) THEN
    EXECUTE 'DROP POLICY IF EXISTS fkt_module_access_gate ON public.inspect_organisations';
    EXECUTE 'CREATE POLICY fkt_module_access_gate ON public.inspect_organisations AS RESTRICTIVE FOR ALL TO authenticated USING (private.workspace_module_access_allowed(workspace_id, ''inspect'')) WITH CHECK (private.workspace_module_access_allowed(workspace_id, ''inspect''))';
  END IF;
END;
$inspect_module_gates$;

CREATE OR REPLACE FUNCTION public.fkt_account_access_status()
RETURNS TABLE (
  status text,
  review_note text,
  requested_at timestamptz,
  reviewed_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    CASE
      WHEN private.is_fkt_global_admin() THEN 'approved'
      ELSE COALESCE(a.status, 'rejected')
    END,
    a.review_note,
    a.requested_at,
    a.reviewed_at
  FROM (SELECT auth.uid() AS user_id) current_user_row
  LEFT JOIN public.fkt_account_approvals a ON a.user_id = current_user_row.user_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_account_access_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_account_access_status() TO authenticated;

COMMENT ON TABLE public.fkt_account_approvals IS
  'Estado legado de elegibilidade da conta. pending e approved permitem acesso autenticado; rejected bloqueia a conta. Não representa subscrição nem aprovação de módulos.';

COMMIT;

      THEN private.workspace_module_access_allowed(split_part(name, '/', 1)::uuid, 'obras')
    ELSE false
  END
)
WITH CHECK (
  CASE
    WHEN bucket_id <> 'obras-fotos' THEN true
    WHEN split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
-- The helper validates organisation status and the owning workspace's active
-- Inspect entitlement. The organisation root itself is gated by workspace_id.
DO $inspect_module_gates$
DECLARE
  _table record;
BEGIN
  FOR _table IN
    SELECT DISTINCT c.table_name AS tablename
    FROM information_schema.columns c
    JOIN pg_class pc ON pc.relname = c.table_name
    JOIN pg_namespace pn ON pn.oid = pc.relnamespace AND pn.nspname = c.table_schema
    WHERE c.table_schema = 'public'
      AND c.column_name = 'inspect_organisation_id'
      AND c.table_name LIKE 'inspect\_%' ESCAPE '\'
      AND pc.relkind IN ('r', 'p')
      AND pc.relrowsecurity
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
      'fkt_module_access_gate', _table.tablename);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (private.is_fkt_global_admin() OR private.inspect_is_organisation_module_active(inspect_organisation_id)) WITH CHECK (private.is_fkt_global_admin() OR private.inspect_is_organisation_module_active(inspect_organisation_id))',
      'fkt_module_access_gate',
      _table.tablename
    );
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'inspect_organisations'
      AND c.relrowsecurity
  ) THEN
    EXECUTE 'DROP POLICY IF EXISTS fkt_module_access_gate ON public.inspect_organisations';
    EXECUTE 'CREATE POLICY fkt_module_access_gate ON public.inspect_organisations AS RESTRICTIVE FOR ALL TO authenticated USING (private.workspace_module_access_allowed(workspace_id, ''inspect'')) WITH CHECK (private.workspace_module_access_allowed(workspace_id, ''inspect''))';
  END IF;
END;
$inspect_module_gates$;

CREATE OR REPLACE FUNCTION public.fkt_account_access_status()
RETURNS TABLE (
  status text,
  review_note text,
  requested_at timestamptz,
  reviewed_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    CASE
      WHEN private.is_fkt_global_admin() THEN 'approved'
      ELSE COALESCE(a.status, 'rejected')
    END,
    a.review_note,
    a.requested_at,
    a.reviewed_at
  FROM (SELECT auth.uid() AS user_id) current_user_row
  LEFT JOIN public.fkt_account_approvals a ON a.user_id = current_user_row.user_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_account_access_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_account_access_status() TO authenticated;

COMMENT ON TABLE public.fkt_account_approvals IS
  'Estado legado de elegibilidade da conta. pending e approved permitem acesso autenticado; rejected bloqueia a conta. Não representa subscrição nem aprovação de módulos.';

COMMIT;

      THEN private.workspace_module_access_allowed(split_part(name, '/', 1)::uuid, 'obras')
    ELSE false
  END
);

-- Inspect is organised by inspect_organisation_id rather than workspace_id.
-- The helper validates organisation status and the owning workspace's active
-- Inspect entitlement. The organisation root itself is gated by workspace_id.
DO $inspect_module_gates$
DECLARE
  _table record;
BEGIN
  FOR _table IN
    SELECT DISTINCT c.table_name AS tablename
    FROM information_schema.columns c
    JOIN pg_class pc ON pc.relname = c.table_name
    JOIN pg_namespace pn ON pn.oid = pc.relnamespace AND pn.nspname = c.table_schema
    WHERE c.table_schema = 'public'
      AND c.column_name = 'inspect_organisation_id'
      AND c.table_name LIKE 'inspect\_%' ESCAPE '\'
      AND pc.relkind IN ('r', 'p')
      AND pc.relrowsecurity
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
      'fkt_module_access_gate', _table.tablename);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (private.is_fkt_global_admin() OR private.inspect_is_organisation_module_active(inspect_organisation_id)) WITH CHECK (private.is_fkt_global_admin() OR private.inspect_is_organisation_module_active(inspect_organisation_id))',
      'fkt_module_access_gate',
      _table.tablename
    );
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'inspect_organisations'
      AND c.relrowsecurity
  ) THEN
    EXECUTE 'DROP POLICY IF EXISTS fkt_module_access_gate ON public.inspect_organisations';
    EXECUTE 'CREATE POLICY fkt_module_access_gate ON public.inspect_organisations AS RESTRICTIVE FOR ALL TO authenticated USING (private.workspace_module_access_allowed(workspace_id, ''inspect'')) WITH CHECK (private.workspace_module_access_allowed(workspace_id, ''inspect''))';
  END IF;
END;
$inspect_module_gates$;

CREATE OR REPLACE FUNCTION public.fkt_account_access_status()
RETURNS TABLE (
  status text,
  review_note text,
  requested_at timestamptz,
  reviewed_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    CASE
      WHEN private.is_fkt_global_admin() THEN 'approved'
      ELSE COALESCE(a.status, 'rejected')
    END,
    a.review_note,
    a.requested_at,
    a.reviewed_at
  FROM (SELECT auth.uid() AS user_id) current_user_row
  LEFT JOIN public.fkt_account_approvals a ON a.user_id = current_user_row.user_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_account_access_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_account_access_status() TO authenticated;

COMMENT ON TABLE public.fkt_account_approvals IS
  'Estado legado de elegibilidade da conta. pending e approved permitem acesso autenticado; rejected bloqueia a conta. Não representa subscrição nem aprovação de módulos.';

COMMIT;
