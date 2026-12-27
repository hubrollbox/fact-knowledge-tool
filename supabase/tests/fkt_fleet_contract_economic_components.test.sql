-- Structural and permission checks for versioned Fleet contract economics.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(14);

SELECT has_table('public','fleet_contract_economic_components',
  'Existe a tabela de componentes económicos contratuais');
SELECT ok(
  (SELECT relrowsecurity FROM pg_class
   WHERE oid='public.fleet_contract_economic_components'::regclass),
  'A tabela de componentes económicos tem RLS activa'
);
SELECT ok(
  has_table_privilege('authenticated','public.fleet_contract_economic_components','SELECT')
  AND has_column_privilege('authenticated','public.fleet_contract_economic_components','workspace_id','INSERT')
  AND NOT has_table_privilege('authenticated','public.fleet_contract_economic_components','UPDATE')
  AND NOT has_table_privilege('authenticated','public.fleet_contract_economic_components','DELETE'),
  'Clientes autenticados só podem consultar e acrescentar componentes'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_policy
    WHERE polrelid='public.fleet_contract_economic_components'::regclass
      AND polname='fleet_contract_economic_components_select')
  AND EXISTS (SELECT 1 FROM pg_policy
    WHERE polrelid='public.fleet_contract_economic_components'::regclass
      AND polname='fleet_contract_economic_components_insert'),
  'Existem políticas explícitas de leitura e inserção'
);
SELECT ok((
  SELECT position('view_economics' in pg_get_expr(polqual,polrelid)) > 0
    AND position('view_fleet' in pg_get_expr(polqual,polrelid)) > 0
  FROM pg_policy
  WHERE polrelid='public.fleet_contract_economic_components'::regclass
    AND polname='fleet_contract_economic_components_select'
), 'A leitura exige visibilidade Fleet e económica');
SELECT ok((
  SELECT position('manage_fleet' in pg_get_expr(polwithcheck,polrelid)) > 0
    AND position('view_economics' in pg_get_expr(polwithcheck,polrelid)) > 0
  FROM pg_policy
  WHERE polrelid='public.fleet_contract_economic_components'::regclass
    AND polname='fleet_contract_economic_components_insert'
), 'A criação exige gestão Fleet e visibilidade económica');
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fleet_contract_economic_components'::regclass
      AND conname='fleet_contract_economic_components_contract_fk')
  AND EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fleet_contract_economic_components'::regclass
      AND conname='fleet_contract_economic_components_version_fk')
  AND EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fleet_contract_economic_components'::regclass
      AND conname='fleet_contract_economic_components_version_contract_fk'),
  'Cada componente fica ligado ao contrato, versão e workspace correspondentes'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fleet_contract_versions'::regclass
      AND conname='fleet_contract_versions_id_contract_unique'),
  'A versão tem chave única composta para impedir associação ao contrato errado'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fleet_contract_economic_components'::regclass
      AND conname='fleet_contract_economic_components_value_check'),
  'A base fixa exige montante e as bases variáveis exigem taxa'
);
SELECT ok((
  SELECT position('IS NOT NULL' in pg_get_constraintdef(oid)) > 0
  FROM pg_constraint
  WHERE conrelid='public.fleet_contract_economic_components'::regclass
    AND conname='fleet_contract_economic_components_value_check'
), 'Os campos de montante e taxa não aceitam valores nulos');
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fleet_contract_economic_components'::regclass
      AND conname='fleet_contract_economic_components_percentage_check'),
  'Percentagens e partilhas ficam limitadas a 0–100%'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fleet_contract_economic_components'::regclass
      AND conname='fleet_contract_economic_components_fixed_kind_check'),
  'Rendas e remunerações fixas exigem base de montante fixo'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fleet_contract_economic_components'::regclass
      AND conname='fleet_contract_economic_components_dates_check'),
  'O período do componente tem datas coerentes'
);
SELECT ok(
  NOT EXISTS (SELECT 1 FROM pg_trigger
    WHERE tgrelid='public.fleet_contract_economic_components'::regclass
      AND NOT tgisinternal),
  'Registar condições não cria automaticamente movimentos ou liquidações'
);

SELECT * FROM finish();
