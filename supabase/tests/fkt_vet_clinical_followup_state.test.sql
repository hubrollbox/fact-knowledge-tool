-- FKT Vet: follow-up status constraints and behaviour.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(7);

SELECT ok(
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='canil_registos_clinicos' AND column_name='estado_acompanhamento')
  AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='canil_registos_clinicos' AND column_name='data_conclusao'),
  'Clinical follow-up state and completion date columns exist'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='idx_canil_clinico_followup_pending'),
  'Pending follow-ups have a workspace/date index'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.canil_registos_clinicos'::regclass AND conname='canil_registos_clinicos_estado_acompanhamento_check')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.canil_registos_clinicos'::regclass AND conname='canil_registos_clinicos_data_conclusao_check'),
  'Follow-up states and completion metadata are constrained'
);

INSERT INTO auth.users (id, aud, role, email, created_at, updated_at)
VALUES ('a7100000-0000-4000-8000-000000000001','authenticated','authenticated','fkt-vet-followup@example.test',now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');
INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES ('b7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000001','canil','Vet follow-up test');
INSERT INTO public.canil_animais (id, workspace_id, nome, sexo)
VALUES ('c7100000-0000-4000-8000-000000000001','b7100000-0000-4000-8000-000000000001','Animal de teste','femea');
INSERT INTO public.canil_registos_clinicos
  (id, workspace_id, animal_id, tipo, data_registo, data_proxima)
VALUES
  ('e7100000-0000-4000-8000-000000000001','b7100000-0000-4000-8000-000000000001','c7100000-0000-4000-8000-000000000001','vacina',current_date - 5,current_date - 2);

SELECT is(
  (SELECT estado_acompanhamento FROM public.canil_registos_clinicos WHERE id='e7100000-0000-4000-8000-000000000001'),
  'pending',
  'Existing and newly created follow-ups default to pending'
);

SELECT lives_ok(
  $$UPDATE public.canil_registos_clinicos
    SET estado_acompanhamento='completed', data_conclusao=current_date
    WHERE id='e7100000-0000-4000-8000-000000000001'$$,
  'A follow-up can be marked completed with a completion date'
);
SELECT is(
  (SELECT data_proxima FROM public.canil_registos_clinicos WHERE id='e7100000-0000-4000-8000-000000000001'),
  (current_date - 2)::date,
  'Completing follow-up preserves the original planned date'
);

SELECT throws_ok(
  $$UPDATE public.canil_registos_clinicos
    SET estado_acompanhamento='pending', data_conclusao=current_date
    WHERE id='e7100000-0000-4000-8000-000000000001'$$,
  '23514',
  'new row for relation "canil_registos_clinicos" violates check constraint "canil_registos_clinicos_data_conclusao_check"',
  'A pending follow-up cannot carry a completion date'
);

SELECT * FROM finish();
ROLLBACK;
