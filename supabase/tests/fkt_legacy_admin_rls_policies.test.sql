-- Active module RLS policies must not treat legacy Core admin as authority.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(3);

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
  ),
  'As policies de escrita Alertas/Vet/Dev delegam no resolvedor Core central'
);

SELECT * FROM finish();
ROLLBACK;
