CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at) VALUES
 ('a2910000-0000-4000-8000-000000000001','authenticated','authenticated','lex-deadline-owner@example.test',now(),now()),
 ('a2910000-0000-4000-8000-000000000002','authenticated','authenticated','lex-deadline-editor@example.test',now(),now()),
 ('a2910000-0000-4000-8000-000000000003','authenticated','authenticated','lex-deadline-viewer@example.test',now(),now()),
 ('a2910000-0000-4000-8000-000000000004','authenticated','authenticated','lex-deadline-outsider@example.test',now(),now());

UPDATE public.fkt_account_approvals
   SET status='approved',reviewed_at=clock_timestamp(),reviewed_by=user_id,
       review_note='Aprovação da fixture de teste'
 WHERE status='pending' AND user_id IN (
   'a2910000-0000-4000-8000-000000000001',
   'a2910000-0000-4000-8000-000000000002',
   'a2910000-0000-4000-8000-000000000003',
   'a2910000-0000-4000-8000-000000000004'
 );

INSERT INTO public.workspaces (id,user_id,modulo,name) VALUES
 ('b2910000-0000-4000-8000-000000000001','a2910000-0000-4000-8000-000000000001','juridico','Lex deadline assignee test');

INSERT INTO public.workspace_members (workspace_id,user_id,role) VALUES
 ('b2910000-0000-4000-8000-000000000001','a2910000-0000-4000-8000-000000000001','owner'),
 ('b2910000-0000-4000-8000-000000000001','a2910000-0000-4000-8000-000000000002','editor'),
 ('b2910000-0000-4000-8000-000000000001','a2910000-0000-4000-8000-000000000003','viewer');

INSERT INTO public.workspace_modules
  (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b2910000-0000-4000-8000-000000000001','juridico',true,'a2910000-0000-4000-8000-000000000001');

INSERT INTO public.fkt_global_admin_module_audit
  (workspace_id,module_slug,action,actor_user_id,note)
VALUES
 ('b2910000-0000-4000-8000-000000000001','juridico','activated',
  'a2910000-0000-4000-8000-000000000001','FKT Lex deadline assignee CI fixture');

SELECT plan(6);

SELECT ok(
  to_regprocedure('private.fkt_lex_validate_deadline_assignee()') IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid='public.juridico_prazos'::regclass
      AND tgname='juridico_prazos_validate_assignee'
      AND NOT tgisinternal
  ),
  'Lex deadline assignee server-side validation trigger exists'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2910000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a2910000-0000-4000-8000-000000000001","role":"authenticated"}',true);

INSERT INTO public.juridico_conflito_pesquisas
  (workspace_id,termo_pesquisa,resultados,decisao,nota_revisao)
VALUES
 ('b2910000-0000-4000-8000-000000000001','Prazo de teste','[]'::jsonb,
  'sem_correspondencia','Revisão humana da fixture');

INSERT INTO public.juridico_processos
  (workspace_id,titulo,verificacao_conflito_id)
SELECT 'Processo para teste de responsável', id
  FROM public.juridico_conflito_pesquisas
 WHERE workspace_id='b2910000-0000-4000-8000-000000000001'
   AND termo_pesquisa='Prazo de teste'
RETURNING id;

SELECT extensions.lives_ok($test$
  INSERT INTO public.juridico_prazos (processo_id,workspace_id,descricao,data_limite,responsavel_id)
  SELECT id,'b2910000-0000-4000-8000-000000000001','Prazo atribuído ao Editor',current_date + 5,
         'a2910000-0000-4000-8000-000000000002'
    FROM public.juridico_processos
   WHERE workspace_id='b2910000-0000-4000-8000-000000000001'
$test$, 'Owner can assign a deadline to an Editor in the same workspace');

SELECT extensions.throws_ok($test$
  UPDATE public.juridico_prazos
     SET responsavel_id='a2910000-0000-4000-8000-000000000003'
   WHERE descricao='Prazo atribuído ao Editor'
$test$, '23514', NULL, 'A Viewer cannot be assigned as the responsible member');

SELECT extensions.throws_ok($test$
  UPDATE public.juridico_prazos
     SET responsavel_id='a2910000-0000-4000-8000-000000000004'
   WHERE descricao='Prazo atribuído ao Editor'
$test$, '23514', NULL, 'A user outside the workspace cannot be assigned');

SELECT extensions.lives_ok($test$
  UPDATE public.juridico_prazos
     SET responsavel_id=NULL
   WHERE descricao='Prazo atribuído ao Editor'
$test$, 'A deadline can be left without an assigned responsible member');

SELECT ok(
  (SELECT responsavel_id IS NULL FROM public.juridico_prazos
    WHERE descricao='Prazo atribuído ao Editor'),
  'Rejected assignments leave the valid deadline assignment unchanged'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
