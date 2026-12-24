-- Fleet costs flow automatically into the same workspace Finance ledger.
-- This test proves the integration works for a Fleet editor without Finance grants.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('f9700000-0000-4000-8000-000000000001','authenticated','authenticated','fleet-finance-owner@example.test','{}'::jsonb,now(),now()),
 ('f9700000-0000-4000-8000-000000000002','authenticated','authenticated','fleet-finance-editor@example.test','{}'::jsonb,now(),now());

INSERT INTO public.fkt_account_approvals (user_id,status,reviewed_at,reviewed_by,review_note)
VALUES
 ('f9700000-0000-4000-8000-000000000001','approved',now(),'f9700000-0000-4000-8000-000000000001','Fleet Finance integration test'),
 ('f9700000-0000-4000-8000-000000000002','approved',now(),'f9700000-0000-4000-8000-000000000001','Fleet Finance integration test')
ON CONFLICT (user_id) DO UPDATE SET status='approved',reviewed_at=now(),
  reviewed_by='f9700000-0000-4000-8000-000000000001',review_note='Fleet Finance integration test';

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('f9710000-0000-4000-8000-000000000001',
 'f9700000-0000-4000-8000-000000000001','obras','Fleet Finance integration test');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES ('f9710000-0000-4000-8000-000000000001',
 'f9700000-0000-4000-8000-000000000002','editor');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_at,activated_by)
VALUES ('f9710000-0000-4000-8000-000000000001','fleet',true,now(),
 'f9700000-0000-4000-8000-000000000001');

INSERT INTO public.fleet_assets (id,workspace_id,asset_type,display_name,created_by)
VALUES ('f9720000-0000-4000-8000-000000000001',
 'f9710000-0000-4000-8000-000000000001','vehicle','Viatura de teste',
 'f9700000-0000-4000-8000-000000000001');

SELECT plan(15);

SELECT has_column('public','finance_items','source_module',
  'Finance items keep the originating module');
SELECT has_column('public','finance_items','source_record_id',
  'Finance items keep the originating record');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='finance_items_source_unique'
), 'A unique source index prevents duplicate Finance items');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger WHERE tgrelid='public.fleet_events'::regclass
    AND tgname='fleet_events_create_finance_item' AND NOT tgisinternal
), 'Fleet event insertion triggers automatic Finance creation');
SELECT ok(NOT has_column_privilege('authenticated','public.finance_items','source_module','INSERT'),
  'Authenticated clients cannot forge automatic Finance source links');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','f9700000-0000-4000-8000-000000000001',true);
SELECT lives_ok($sql$
  SELECT public.fkt_fleet_grant_capability(
    'f9710000-0000-4000-8000-000000000001',
    'f9700000-0000-4000-8000-000000000002',
    'manage_fleet','Integration test'
  )
$sql$, 'Owner grants Fleet management to the editor');
SELECT lives_ok($sql$
  SELECT public.fkt_fleet_grant_capability(
    'f9710000-0000-4000-8000-000000000001',
    'f9700000-0000-4000-8000-000000000002',
    'view_economics','Integration test'
  )
$sql$, 'Owner grants Fleet economics visibility to the editor');

SELECT set_config('request.jwt.claim.sub','f9700000-0000-4000-8000-000000000002',true);
SELECT is(private.finance_has_capability(
  'f9710000-0000-4000-8000-000000000001','manage_items'),false,
  'Fleet editor does not have Finance manage_items capability');

SELECT lives_ok($sql$
  INSERT INTO public.fleet_events (
    id,workspace_id,asset_id,event_type,title,occurred_at,amount,currency
  ) VALUES
    ('f9730000-0000-4000-8000-000000000001',
     'f9710000-0000-4000-8000-000000000001',
     'f9720000-0000-4000-8000-000000000001',
     'maintenance','Reparação de teste','2026-12-24T10:00:00Z',125.50,'EUR'),
    ('f9730000-0000-4000-8000-000000000002',
     'f9710000-0000-4000-8000-000000000001',
     'f9720000-0000-4000-8000-000000000001',
     'inspection','Inspecção sem custo','2026-12-24T11:00:00Z',NULL,'EUR')
$sql$, 'Fleet editor inserts a cost event and a non-financial event');

RESET ROLE;

SELECT is((SELECT count(*)::integer FROM public.finance_items
  WHERE workspace_id='f9710000-0000-4000-8000-000000000001'
    AND source_module='fleet'
    AND source_record_id='f9730000-0000-4000-8000-000000000001'),1,
  'A positive Fleet cost creates exactly one Finance item');
SELECT is((SELECT item_type FROM public.finance_items
  WHERE source_module='fleet'
    AND source_record_id='f9730000-0000-4000-8000-000000000001'),'payable',
  'A Fleet cost creates a payable, not a cash movement');
SELECT is((SELECT amount FROM public.finance_items
  WHERE source_module='fleet'
    AND source_record_id='f9730000-0000-4000-8000-000000000001'),125.50::numeric,
  'The payable preserves the original cost amount');
SELECT is((SELECT created_by FROM public.finance_items
  WHERE source_module='fleet'
    AND source_record_id='f9730000-0000-4000-8000-000000000001'),
  'f9700000-0000-4000-8000-000000000002'::uuid,
  'The automatic payable retains the user who created the Fleet event');
SELECT is((SELECT count(*)::integer FROM public.finance_transactions
  WHERE item_id=(SELECT id FROM public.finance_items
    WHERE source_module='fleet'
      AND source_record_id='f9730000-0000-4000-8000-000000000001')),0,
  'Creating the payable does not create a cash/bank transaction');
SELECT is((SELECT count(*)::integer FROM public.finance_items
  WHERE source_module='fleet'
    AND source_record_id='f9730000-0000-4000-8000-000000000002'),0,
  'An event without a cost does not create a Finance item');

SELECT * FROM finish();
ROLLBACK;
