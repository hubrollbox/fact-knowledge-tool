-- FKT Inspect Phase 2: temporal client / establishment relations.
-- Run with: supabase test db --local

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(18);

SELECT ok(to_regclass('public.inspect_client_establishments') IS NOT NULL, 'Tabela temporal existe');
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_client_establishments'::regclass AND conname='inspect_client_establishments_no_overlap' AND contype='x'),
  'Exclusion constraint GiST impede sobreposição'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_client_establishments'::regclass AND conname='inspect_client_establishments_client_org_fk')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_client_establishments'::regclass AND conname='inspect_client_establishments_establishment_org_fk'),
  'FKs compostas prendem cliente e estabelecimento à mesma organização'
);
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_client_establishments'::regclass), 'RLS activa na tabela temporal');
SELECT ok(
  NOT (has_table_privilege('anon','public.inspect_client_establishments','SELECT') OR has_table_privilege('anon','public.inspect_client_establishments','INSERT') OR has_table_privilege('anon','public.inspect_client_establishments','UPDATE') OR has_table_privilege('anon','public.inspect_client_establishments','DELETE')),
  'anon sem privilégios na tabela temporal'
);
SELECT ok(
  has_table_privilege('authenticated','public.inspect_client_establishments','SELECT')
  AND NOT has_table_privilege('authenticated','public.inspect_client_establishments','DELETE'),
  'authenticated tem SELECT sujeito a RLS e não tem DELETE na tabela temporal'
);
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='inspect_client_establishments'), 'Policy RLS instalada na tabela temporal');
SELECT ok(EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_client_establishments'::regclass AND tgname='inspect_client_establishments_00_temporal_guard' AND NOT tgisinternal), 'Trigger temporal instalado');
SELECT ok(EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_client_establishments'::regclass AND tgname='inspect_client_establishments_actor_fields' AND NOT tgisinternal), 'Trigger de autoria reutilizado');

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a6200000-0000-4000-8000-000000000001','authenticated','authenticated','inspect-phase2-a@example.test','{}'::jsonb,now(),now()),
 ('a6200000-0000-4000-8000-000000000002','authenticated','authenticated','inspect-phase2-b@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

SELECT set_config('request.jwt.claim.sub','a6200000-0000-4000-8000-000000000001',true);
INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b6200000-0000-4000-8000-000000000001','a6200000-0000-4000-8000-000000000001','inspect','Inspect fase 2 A'),
 ('b6200000-0000-4000-8000-000000000002','a6200000-0000-4000-8000-000000000002','inspect','Inspect fase 2 B');
INSERT INTO public.inspect_organisations (id,workspace_id,organisation_type,display_name)
VALUES
 ('c6200000-0000-4000-8000-000000000001','b6200000-0000-4000-8000-000000000001','consultant','Organização fase 2 A'),
 ('c6200000-0000-4000-8000-000000000002','b6200000-0000-4000-8000-000000000002','operator','Organização fase 2 B');
INSERT INTO public.inspect_clients (id,inspect_organisation_id,display_name)
VALUES
 ('e6200000-0000-4000-8000-000000000001','c6200000-0000-4000-8000-000000000001','Cliente fase 2 A'),
 ('e6200000-0000-4000-8000-000000000002','c6200000-0000-4000-8000-000000000002','Cliente fase 2 B');
INSERT INTO public.inspect_establishments (id,inspect_organisation_id,display_name)
VALUES
 ('f6200000-0000-4000-8000-000000000001','c6200000-0000-4000-8000-000000000001','Estabelecimento fase 2 A'),
 ('f6200000-0000-4000-8000-000000000002','c6200000-0000-4000-8000-000000000002','Estabelecimento fase 2 B');

INSERT INTO public.inspect_client_establishments (id,inspect_organisation_id,client_id,establishment_id)
VALUES ('16200000-0000-4000-8000-000000000001','c6200000-0000-4000-8000-000000000001','e6200000-0000-4000-8000-000000000001','f6200000-0000-4000-8000-000000000001');

SELECT ok(
 (SELECT valid_from < clock_timestamp() AND valid_until IS NULL AND created_by='a6200000-0000-4000-8000-000000000001'::uuid
  FROM public.inspect_client_establishments WHERE id='16200000-0000-4000-8000-000000000001'),
 'Início e autoria são gerados no servidor'
);

SELECT throws_ok(
 $test$INSERT INTO public.inspect_client_establishments (inspect_organisation_id,client_id,establishment_id)
 VALUES ('c6200000-0000-4000-8000-000000000001','e6200000-0000-4000-8000-000000000001','f6200000-0000-4000-8000-000000000001')$test$,
 '23P01', NULL, 'Uma relação sobreposta é rejeitada'
);

SELECT throws_ok(
 $test$INSERT INTO public.inspect_client_establishments (inspect_organisation_id,client_id,establishment_id)
 VALUES ('c6200000-0000-4000-8000-000000000002','e6200000-0000-4000-8000-000000000001','f6200000-0000-4000-8000-000000000002')$test$,
 '23503', NULL, 'Não se pode associar cliente de outra organização'
);

SELECT throws_ok(
 $test$UPDATE public.inspect_client_establishments SET valid_from='2001-01-01T00:00:00Z'
 WHERE id='16200000-0000-4000-8000-000000000001'$test$,
 '23514', NULL, 'O início da relação é imutável'
);

UPDATE public.inspect_client_establishments
SET valid_until=clock_timestamp()
WHERE id='16200000-0000-4000-8000-000000000001';

SELECT ok(
 (SELECT valid_until > valid_from AND updated_by='a6200000-0000-4000-8000-000000000001'::uuid
  FROM public.inspect_client_establishments WHERE id='16200000-0000-4000-8000-000000000001'),
 'Terminação e updated_by são definidos no servidor'
);

SELECT lives_ok(
 $test$INSERT INTO public.inspect_client_establishments (inspect_organisation_id,client_id,establishment_id)
 VALUES ('c6200000-0000-4000-8000-000000000001','e6200000-0000-4000-8000-000000000001','f6200000-0000-4000-8000-000000000001')$test$,
 'É possível criar uma nova relação após terminar a anterior'
);

SELECT ok(
 (SELECT next.valid_from >= previous.valid_until
  FROM public.inspect_client_establishments previous
  JOIN public.inspect_client_establishments next
    ON next.inspect_organisation_id=previous.inspect_organisation_id
   AND next.client_id=previous.client_id
   AND next.establishment_id=previous.establishment_id
  WHERE previous.id='16200000-0000-4000-8000-000000000001'
    AND next.id<>'16200000-0000-4000-8000-000000000001'),
 'A nova vigência não se sobrepõe à vigência terminada'
);

SELECT ok(
 NOT (tstzrange('2026-01-01T00:00:00Z','2026-01-02T00:00:00Z','[)')
      && tstzrange('2026-01-02T00:00:00Z','2026-01-03T00:00:00Z','[)')),
 'A semântica [) considera intervalos adjacentes não sobrepostos'
);

SELECT throws_ok(
 $test$UPDATE public.inspect_client_establishments SET valid_until=clock_timestamp()
 WHERE id='16200000-0000-4000-8000-000000000001'$test$,
 '23514', NULL, 'Uma relação terminada não pode voltar a ser alterada'
);

SELECT * FROM finish();
ROLLBACK;
