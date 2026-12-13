-- Behavioral RLS and trigger tests for Works professional-profile assignment.
-- All fixtures are isolated in this transaction and rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at) VALUES
 ('a7080000-0000-4000-8000-000000000001','authenticated','authenticated','works-profile-owner@example.test','{}'::jsonb,now(),now()),
 ('a7080000-0000-4000-8000-000000000002','authenticated','authenticated','works-profile-editor@example.test','{}'::jsonb,now(),now()),
 ('a7080000-0000-4000-8000-000000000003','authenticated','authenticated','works-profile-editor-two@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name) VALUES
 ('b7080000-0000-4000-8000-000000000001','a7080000-0000-4000-8000-000000000001','obras','Works profile management test');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b7080000-0000-4000-8000-000000000001','obras',true);

INSERT INTO public.workspace_members (workspace_id,user_id,role) VALUES
 ('b7080000-0000-4000-8000-000000000001','a7080000-0000-4000-8000-000000000002','editor'),
 ('b7080000-0000-4000-8000-000000000001','a7080000-0000-4000-8000-000000000003','editor');

INSERT INTO public.obras (id,workspace_id,nome) VALUES
 ('c7080000-0000-4000-8000-000000000001','b7080000-0000-4000-8000-000000000001','Obra de teste');

SELECT plan(8);

-- Owner assigns a profile to a different workspace member. The trigger stamps
-- assigned_by from auth.uid(), rather than trusting a client-supplied value.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7080000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a7080000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
  $$ INSERT INTO public.obras_perfis_profissionais
       (workspace_id,obra_id,user_id,perfil,assigned_by)
     VALUES
       ('b7080000-0000-4000-8000-000000000001',
        'c7080000-0000-4000-8000-000000000001',
        'a7080000-0000-4000-8000-000000000002',
        'empreiteiro',
        'a7080000-0000-4000-8000-000000000003') $$,
  'Workspace owner can assign a professional profile to another member'
);
RESET ROLE;

SELECT is(
  (SELECT assigned_by FROM public.obras_perfis_profissionais
   WHERE workspace_id='b7080000-0000-4000-8000-000000000001'
     AND obra_id='c7080000-0000-4000-8000-000000000001'
     AND user_id='a7080000-0000-4000-8000-000000000002'),
  'a7080000-0000-4000-8000-000000000001'::uuid,
  'Database trigger records the authenticated owner, not the supplied assigned_by'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7080000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a7080000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT throws_ok(
  $$ INSERT INTO public.obras_perfis_profissionais
       (workspace_id,obra_id,user_id,perfil)
     VALUES
       ('b7080000-0000-4000-8000-000000000001',
        'c7080000-0000-4000-8000-000000000001',
        'a7080000-0000-4000-8000-000000000003',
        'fiscal') $$,
  '42501',
  NULL,
  'Workspace editor cannot assign a professional profile to another member'
);
UPDATE public.obras_perfis_profissionais
SET perfil='fiscal'
WHERE workspace_id='b7080000-0000-4000-8000-000000000001'
  AND obra_id='c7080000-0000-4000-8000-000000000001'
  AND user_id='a7080000-0000-4000-8000-000000000002';
SELECT is(
  (SELECT perfil::text FROM public.obras_perfis_profissionais
   WHERE workspace_id='b7080000-0000-4000-8000-000000000001'
     AND obra_id='c7080000-0000-4000-8000-000000000001'
     AND user_id='a7080000-0000-4000-8000-000000000002'),
  'empreiteiro',
  'Workspace editor cannot change an existing professional profile'
);
DELETE FROM public.obras_perfis_profissionais
WHERE workspace_id='b7080000-0000-4000-8000-000000000001'
  AND obra_id='c7080000-0000-4000-8000-000000000001'
  AND user_id='a7080000-0000-4000-8000-000000000002';
SELECT ok(
  EXISTS (SELECT 1 FROM public.obras_perfis_profissionais
          WHERE workspace_id='b7080000-0000-4000-8000-000000000001'
            AND obra_id='c7080000-0000-4000-8000-000000000001'
            AND user_id='a7080000-0000-4000-8000-000000000002'),
  'Workspace editor cannot remove a professional profile'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7080000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a7080000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT throws_ok(
  $$ INSERT INTO public.obras_perfis_profissionais
       (workspace_id,obra_id,user_id,perfil)
     VALUES
       ('b7080000-0000-4000-8000-000000000001',
        'c7080000-0000-4000-8000-000000000001',
        'a7080000-0000-4000-8000-000000000001',
        'fiscal') $$,
  '42501',
  'Não pode atribuir um perfil profissional a si próprio',
  'Workspace owner cannot assign a professional profile to themselves'
);
SELECT lives_ok(
  $$ UPDATE public.obras_perfis_profissionais
     SET perfil='fiscal'
     WHERE workspace_id='b7080000-0000-4000-8000-000000000001'
       AND obra_id='c7080000-0000-4000-8000-000000000001'
       AND user_id='a7080000-0000-4000-8000-000000000002' $$,
  'Workspace owner can update a member professional profile'
);
SELECT lives_ok(
  $$ DELETE FROM public.obras_perfis_profissionais
     WHERE workspace_id='b7080000-0000-4000-8000-000000000001'
       AND obra_id='c7080000-0000-4000-8000-000000000001'
       AND user_id='a7080000-0000-4000-8000-000000000002' $$,
  'Workspace owner can remove a member professional profile'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
