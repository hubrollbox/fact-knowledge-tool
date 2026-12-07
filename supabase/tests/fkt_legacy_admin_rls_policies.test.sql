-- Active module RLS policies must not treat legacy Core admin as authority.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(5);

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

SELECT * FROM finish();
ROLLBACK;
