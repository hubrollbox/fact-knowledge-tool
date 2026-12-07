-- Active module RLS policies must not treat legacy Core admin as authority.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(4);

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
        'alertas_delete','alertas_insert',
        'canil_animais_delete','canil_animais_insert','canil_animais_update',
        'canil_cachorros_delete','canil_cachorros_insert','canil_cachorros_update',
        'canil_ninhadas_delete','canil_ninhadas_insert','canil_ninhadas_update',
        'canil_clinico_delete','canil_clinico_insert','canil_clinico_update',
        'canil_reservas_delete','canil_reservas_insert','canil_reservas_update',
        'dev_adrs_delete','dev_adrs_insert','dev_adrs_update',
        'dev_issues_delete','dev_issues_insert','dev_issues_update',
        'dev_projectos_delete','dev_projectos_insert','dev_projectos_update',
        'inspect_establishment_memberships_select','inspect_organisations_update'
      )
  ),
  28,
  'As 28 policies de escrita/gestão esperadas estão definidas'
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
        'alertas_delete','alertas_insert',
        'canil_animais_delete','canil_animais_insert','canil_animais_update',
        'canil_cachorros_delete','canil_cachorros_insert','canil_cachorros_update',
        'canil_ninhadas_delete','canil_ninhadas_insert','canil_ninhadas_update',
        'canil_clinico_delete','canil_clinico_insert','canil_clinico_update',
        'canil_reservas_delete','canil_reservas_insert','canil_reservas_update',
        'dev_adrs_delete','dev_adrs_insert','dev_adrs_update',
        'dev_issues_delete','dev_issues_insert','dev_issues_update',
        'dev_projectos_delete','dev_projectos_insert','dev_projectos_update',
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
    SELECT count(*) = 26 AND bool_and(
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
        'alertas_delete','alertas_insert',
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

SELECT * FROM finish();
ROLLBACK;
