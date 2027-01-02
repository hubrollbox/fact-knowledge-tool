-- Active module RLS policies must not treat legacy Core admin as authority.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(7);

SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'alertas',
        'canil_animais', 'canil_cachorros', 'canil_ninhadas',
        'canil_registos_clinicos', 'canil_reservas',
        'dev_adrs', 'dev_issues', 'dev_projectos',
        'inspect_establishment_memberships', 'inspect_organisations'
      )
      AND policyname IN (
        'alertas_delete','alertas_insert','alertas_select_recipient','alertas_update',
        'canil_animais_delete','canil_animais_insert','canil_animais_update','canil_animais_select',
        'canil_cachorros_delete','canil_cachorros_insert','canil_cachorros_update','canil_cachorros_select',
        'canil_ninhadas_delete','canil_ninhadas_insert','canil_ninhadas_update','canil_ninhadas_select',
        'canil_clinico_delete','canil_clinico_insert','canil_clinico_update','canil_clinico_select',
        'canil_reservas_delete','canil_reservas_insert','canil_reservas_update','canil_reservas_select',
        'dev_adrs_delete','dev_adrs_insert','dev_adrs_update','Members can view adrs in their workspace',
        'dev_issues_delete','dev_issues_insert','dev_issues_update','Members can view issues in their workspace',
        'dev_projectos_delete','dev_projectos_insert','dev_projectos_update','Members can view projectos in their workspace',
        'inspect_establishment_memberships_select','inspect_organisations_update'
      )
  ),
  38,
  'As 38 policies de leitura/escrita/gestão esperadas estão definidas'
);
SELECT diag(
  'Policies com admin legado: ' || coalesce((
    SELECT string_agg(tablename || '.' || policyname || ': ' || coalesce(qual,'') || ' ' || coalesce(with_check,''), E'\\n')
    FROM pg_policies
    WHERE schemaname='public'
      AND tablename IN ('alertas','canil_animais','canil_cachorros','canil_ninhadas','canil_registos_clinicos','canil_reservas','dev_adrs','dev_issues','dev_projectos','inspect_establishment_memberships','inspect_organisations')
      AND (coalesce(qual,'') ILIKE '%admin%' OR coalesce(with_check,'') ILIKE '%admin%')
  ), 'none')
);

SELECT diag(
  'Write policies outside workspace_can_write: ' || coalesce((
    SELECT string_agg(tablename || '.' || policyname || ': ' || coalesce(qual,'') || ' ' || coalesce(with_check,''), E'\\n')
    FROM pg_policies
    WHERE schemaname='public'
      AND cmd IN ('INSERT','UPDATE','DELETE')
      AND tablename IN ('alertas','canil_animais','canil_cachorros','canil_ninhadas','canil_registos_clinicos','canil_reservas','dev_adrs','dev_issues','dev_projectos')
      AND NOT (coalesce(qual,'') ILIKE '%workspace_can_write%' OR coalesce(with_check,'') ILIKE '%workspace_can_write%')
  ), 'none')
);

SELECT diag(
  'Read policies outside workspace_can_read: ' || coalesce((
    SELECT string_agg(tablename || '.' || policyname || ': ' || coalesce(qual,''), E'\\n')
    FROM pg_policies
    WHERE schemaname='public'
      AND policyname IN ('alertas_select_recipient','canil_animais_select','canil_cachorros_select','canil_ninhadas_select','canil_clinico_select','canil_reservas_select','Members can view adrs in their workspace','Members can view issues in their workspace','Members can view projectos in their workspace')
      AND NOT coalesce(qual,'') ILIKE '%workspace_can_read%'
  ), 'none'));



SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'alertas',
        'canil_animais', 'canil_cachorros', 'canil_ninhadas',
        'canil_registos_clinicos', 'canil_reservas',
        'dev_adrs', 'dev_issues', 'dev_projectos',
        'inspect_establishment_memberships', 'inspect_organisations'
      )
AND policyname IN (
        'alertas_delete','alertas_insert','alertas_select_recipient','alertas_update',
        'canil_animais_delete','canil_animais_insert','canil_animais_update','canil_animais_select',
        'canil_cachorros_delete','canil_cachorros_insert','canil_cachorros_update','canil_cachorros_select',
        'canil_ninhadas_delete','canil_ninhadas_insert','canil_ninhadas_update','canil_ninhadas_select',
        'canil_clinico_delete','canil_clinico_insert','canil_clinico_update','canil_clinico_select',
        'canil_reservas_delete','canil_reservas_insert','canil_reservas_update','canil_reservas_select',
        'dev_adrs_delete','dev_adrs_insert','dev_adrs_update','Members can view adrs in their workspace',
        'dev_issues_delete','dev_issues_insert','dev_issues_update','Members can view issues in their workspace',
        'dev_projectos_delete','dev_projectos_insert','dev_projectos_update','Members can view projectos in their workspace',
        'inspect_establishment_memberships_select','inspect_organisations_update'
      )
      AND (
        coalesce(qual, '') ILIKE '%admin%'
        OR coalesce(with_check, '') ILIKE '%admin%'
      )
  ),
  'Nenhuma policy activa de Alertas, Vet, Dev ou Inspect confere autoridade ao papel admin'
);

SELECT ok(
  (
    SELECT count(*) = 27 AND bool_and(
      coalesce(qual, '') ILIKE '%workspace_can_write%'
      OR coalesce(with_check, '') ILIKE '%workspace_can_write%'
    )
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'alertas',
        'canil_animais', 'canil_cachorros', 'canil_ninhadas',
        'canil_registos_clinicos', 'canil_reservas',
        'dev_adrs', 'dev_issues', 'dev_projectos'
      )
      AND cmd IN ('INSERT','UPDATE','DELETE')
      AND policyname IN (
        'alertas_delete','alertas_insert','alertas_update',
        'canil_animais_delete','canil_animais_insert','canil_animais_update',
        'canil_cachorros_delete','canil_cachorros_insert','canil_cachorros_update',
        'canil_ninhadas_delete','canil_ninhadas_insert','canil_ninhadas_update',
        'canil_clinico_delete','canil_clinico_insert','canil_clinico_update',
        'canil_reservas_delete','canil_reservas_insert','canil_reservas_update',
        'dev_adrs_delete','dev_adrs_insert','dev_adrs_update',
        'dev_issues_delete','dev_issues_insert','dev_issues_update',
        'dev_projectos_delete','dev_projectos_insert','dev_projectos_update'
      )
  ),
  'As policies de escrita Alertas/Vet/Dev delegam no resolvedor Core central'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    WHERE p.prokind = 'f'
      AND p.oid::regprocedure::text IN (
        'private.notificar_comentario_obras_acao()',
        'private.validar_obras_actividade()',
        'private.validar_responsavel_obras_acao()',
        'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'
      )
      AND (
        pg_get_functiondef(p.oid) ILIKE '%wm.role IN (''admin'',''editor'')%'
        OR pg_get_functiondef(p.oid) ILIKE '%wm.role IN (''owner'', ''admin'', ''editor'')%'
      )
  ),
  'Os validadores e triggers Works não reconhecem memberships admin legadas'
);

SELECT ok(
  (
    SELECT count(*) = 9 AND bool_and(
      coalesce(qual, '') ILIKE '%workspace_can_read%'
    )
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        (tablename = 'alertas' AND policyname = 'alertas_select_recipient')
        OR (tablename IN ('canil_animais','canil_cachorros','canil_ninhadas','canil_registos_clinicos','canil_reservas')
            AND policyname IN ('canil_animais_select','canil_cachorros_select','canil_ninhadas_select','canil_clinico_select','canil_reservas_select'))
        OR (tablename IN ('dev_adrs','dev_issues','dev_projectos')
            AND policyname IN ('Members can view adrs in their workspace','Members can view issues in their workspace','Members can view projectos in their workspace'))
      )
  ),
  'As nove policies de leitura Alertas/Vet/Dev usam o resolvedor Core de leitura'
);

SELECT diag(
  'Privileged helper allowlist remnants: ' || coalesce((
    SELECT string_agg(p.oid::regprocedure::text || ': ' ||
      substring(pg_get_functiondef(p.oid) FROM greatest(position('admin' IN pg_get_functiondef(p.oid)) - 100, 1) FOR 260), E'\\n')
    FROM pg_proc p
    WHERE p.prokind='f'
      AND p.oid::regprocedure::text IN (
        'private.workspace_can_write(uuid)',
        'private.inspect_can_manage_audit_templates(uuid)',
        'private.inspect_is_audit_workspace_manager(uuid)',
        'private.inspect_has_active_audit_assignment(uuid,text[])',
        'private.inspect_validate_establishment_timezone()',
        'private.obras_remover_foto_privileged(uuid,text)',
        'private.inspect_assign_audit_role(uuid,uuid,text,timestamptz,timestamptz,text)',
        'private.inspect_can_manage_establishment_membership(uuid,uuid,uuid,text,text)'
      )
      AND pg_get_functiondef(p.oid) ILIKE '%admin%'
  ), 'none')
);

SELECT diag(
  'Helper diagnostic count=' || (
    SELECT count(*)::text
    FROM pg_proc p
    WHERE p.prokind = 'f'
      AND p.oid::regprocedure::text IN (
        'private.workspace_can_write(uuid)',
        'private.inspect_can_manage_audit_templates(uuid)',
        'private.inspect_is_audit_workspace_manager(uuid)',
        'private.inspect_has_active_audit_assignment(uuid,text[])',
        'private.inspect_validate_establishment_timezone()',
        'private.obras_remover_foto_privileged(uuid,text)',
        'private.inspect_assign_audit_role(uuid,uuid,text,timestamptz,timestamptz,text)',
        'private.inspect_can_manage_establishment_membership(uuid,uuid,uuid,text,text)'
      )
  ) || '; functions=' || coalesce((
    SELECT string_agg(p.oid::regprocedure::text, ', ' ORDER BY p.oid::regprocedure::text)
    FROM pg_proc p
    WHERE p.prokind = 'f'
      AND p.oid::regprocedure::text LIKE 'private.%'
      AND p.oid::regprocedure::text IN (
        'private.workspace_can_write(uuid)',
        'private.inspect_can_manage_audit_templates(uuid)',
        'private.inspect_is_audit_workspace_manager(uuid)',
        'private.inspect_has_active_audit_assignment(uuid,text[])',
        'private.inspect_validate_establishment_timezone()',
        'private.obras_remover_foto_privileged(uuid,text)',
        'private.inspect_assign_audit_role(uuid,uuid,text,timestamptz,timestamptz,text)',
        'private.inspect_can_manage_establishment_membership(uuid,uuid,uuid,text,text)'
      )
  ), 'none')
);

SELECT diag(
  'inspect_assign_audit_role signatures: ' || coalesce((
    SELECT string_agg(p.oid::regprocedure::text, ', ' ORDER BY p.oid::regprocedure::text)
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='private' AND p.proname='inspect_assign_audit_role'
  ), 'none')
);

SELECT ok(
  (
    SELECT count(*) = 8 AND bool_and(
      pg_get_functiondef(p.oid) NOT ILIKE '%IN (''owner'', ''admin''%'
      AND pg_get_functiondef(p.oid) NOT ILIKE '%IN (''owner'',''admin''%'
      AND pg_get_functiondef(p.oid) NOT ILIKE '%IN (''owner'', ''admin'', ''editor''%'
      AND pg_get_functiondef(p.oid) NOT ILIKE '%IN (''owner'',''admin'',''editor''%'
      AND pg_get_functiondef(p.oid) NOT ILIKE '%NOT IN (''owner'', ''admin''%'
      AND pg_get_functiondef(p.oid) NOT ILIKE '%NOT IN (''owner'',''admin'',''editor''%'
      AND pg_get_functiondef(p.oid) NOT ILIKE '%__legacy_admin_disabled__%'
    )
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE p.prokind = 'f'
      AND n.nspname = 'private'
      AND p.proname IN (
        'workspace_can_write',
        'inspect_can_manage_audit_templates',
        'inspect_is_audit_workspace_manager',
        'inspect_has_active_audit_assignment',
        'inspect_validate_establishment_timezone',
        'obras_remover_foto_privileged',
        'inspect_assign_audit_role',
        'inspect_can_manage_establishment_membership'
      )
  ),
  'Os helpers privilegiados Inspect/Works usam allow-lists Core sem admin legado'
);

SELECT diag(
  'alertas_insert WITH CHECK: ' || coalesce((
    SELECT with_check FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'alertas'
      AND policyname = 'alertas_insert' AND cmd = 'INSERT'
  ), 'policy not found')
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'alertas'
      AND policyname = 'alertas_insert'
      AND cmd = 'INSERT'
      AND coalesce(with_check, '') ILIKE '%user_id%'
      AND coalesce(with_check, '') ILIKE '%auth.uid%'
      AND coalesce(with_check, '') ILIKE '%workspace_can_write%'
  ),
  'A criação directa de alertas só permite destinatário igual ao utilizador autenticado e exige permissão de escrita no workspace'
);

SELECT * FROM finish();
ROLLBACK;
