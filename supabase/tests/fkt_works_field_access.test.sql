-- Works Campo foundation: owner-managed grant, assigned-action-only read and revocation.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a8200000-0000-4000-8000-000000000001','authenticated','authenticated','campo-owner@example.test','{}'::jsonb,now(),now()),
 ('a8200000-0000-4000-8000-000000000002','authenticated','authenticated','campo-editor@example.test','{}'::jsonb,now(),now()),
 ('a8200000-0000-4000-8000-000000000003','authenticated','authenticated','campo-worker@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b8200000-0000-4000-8000-000000000001','a8200000-0000-4000-8000-000000000001','obras','Works Campo test');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b8200000-0000-4000-8000-000000000001','obras',true,'a8200000-0000-4000-8000-000000000001');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES ('b8200000-0000-4000-8000-000000000001','a8200000-0000-4000-8000-000000000002','editor');

INSERT INTO public.obras (id,workspace_id,nome)
VALUES ('c8200000-0000-4000-8000-000000000001','b8200000-0000-4000-8000-000000000001','Obra Campo atribuída');

SELECT plan(14);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a8200000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
  $$SELECT public.obras_campo_conceder_acesso(
    'b8200000-0000-4000-8000-000000000001',
    'a8200000-0000-4000-8000-000000000003'
  )$$,
  'Owner pode conceder acesso Works Campo'
);

SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id='b8200000-0000-4000-8000-000000000001'
     AND user_id='a8200000-0000-4000-8000-000000000003'),
  0,
  'Conceder Campo não cria membership geral'
);

SELECT is(
  (SELECT count(*)::integer FROM public.obras_historico_eventos
   WHERE entidade='obras_acessos_campo'),
  1,
  'Concessão Campo fica registada no histórico Works'
);

SELECT lives_ok(
  $$INSERT INTO public.obras_acoes(id,workspace_id,obra_id,descricao,responsavel_user_id)
    VALUES ('d8200000-0000-4000-8000-000000000001',
            'b8200000-0000-4000-8000-000000000001',
            'c8200000-0000-4000-8000-000000000001',
            'Inspecionar a zona norte',
            'a8200000-0000-4000-8000-000000000003')$$,
  'Owner pode atribuir uma acção a utilizador Campo activo'
);

SELECT set_config('request.jwt.claim.sub','a8200000-0000-4000-8000-000000000002',true);
SELECT throws_ok(
  $$SELECT public.obras_campo_conceder_acesso(
    'b8200000-0000-4000-8000-000000000001',
    'a8200000-0000-4000-8000-000000000003'
  )$$,
  '42501',
  'Apenas o Owner pode conceder acesso Campo',
  'Editor não pode conceder acesso Campo'
);

SELECT set_config('request.jwt.claim.sub','a8200000-0000-4000-8000-000000000003',true);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_campo_minhas_acoes()),
  1,
  'Campo consulta apenas a acção atribuída a si'
);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_campo_contexto_acao(
    'd8200000-0000-4000-8000-000000000001'
  )),
  1,
  'Campo obtém contexto apenas para a acção atribuída'
);
SELECT is(
  (SELECT workspace_id FROM public.obras_campo_contexto_acao(
    'd8200000-0000-4000-8000-000000000001'
  )),
  'b8200000-0000-4000-8000-000000000001'::uuid,
  'O contexto devolve apenas o workspace da acção autorizada'
);
SELECT is(
  (SELECT count(*)::integer FROM public.obras),
  0,
  'Campo não tem leitura directa das obras'
);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_acoes),
  0,
  'Campo não tem leitura directa das acções'
);

SELECT set_config('request.jwt.claim.sub','a8200000-0000-4000-8000-000000000001',true);
SELECT ok(
  public.obras_campo_revogar_acesso(
    'b8200000-0000-4000-8000-000000000001',
    'a8200000-0000-4000-8000-000000000003'
  ),
  'Owner pode revogar acesso Campo'
);

SELECT is(
  (SELECT count(*)::integer FROM public.obras_historico_eventos
   WHERE entidade='obras_acessos_campo'),
  2,
  'Revogação Campo também fica registada no histórico Works'
);

SELECT set_config('request.jwt.claim.sub','a8200000-0000-4000-8000-000000000003',true);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_campo_minhas_acoes()),
  0,
  'Revogação bloqueia imediatamente a consulta de acções'
);
SELECT is(
  (SELECT count(*)::integer FROM public.obras_campo_contexto_acao(
    'd8200000-0000-4000-8000-000000000001'
  )),
  0,
  'Revogação bloqueia imediatamente o contexto da acção'
);

SELECT * FROM finish();
ROLLBACK;
