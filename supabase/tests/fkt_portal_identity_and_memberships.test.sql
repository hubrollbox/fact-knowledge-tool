CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,email_confirmed_at,created_at,updated_at)
VALUES
 ('a1134000-0000-4000-8000-000000000001','authenticated','authenticated','portal-owner@example.test',now(),now(),now()),
 ('a1134000-0000-4000-8000-000000000002','authenticated','authenticated','portal-driver@example.test',now(),now(),now()),
 ('a1134000-0000-4000-8000-000000000003','authenticated','authenticated','portal-other@example.test',now(),now(),now()),
 ('a1134000-0000-4000-8000-000000000004','authenticated','authenticated','portal-driver-no-workspace@example.test',now(),now(),now());

UPDATE public.fkt_account_approvals
SET status='approved',reviewed_at=clock_timestamp(),reviewed_by=user_id,
    review_note='Aprovação da fixture FKT Portal'
WHERE status='pending'
  AND user_id IN (
    'a1134000-0000-4000-8000-000000000001',
    'a1134000-0000-4000-8000-000000000002',
    'a1134000-0000-4000-8000-000000000003',
    'a1134000-0000-4000-8000-000000000004'
  );

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b1134000-0000-4000-8000-000000000001','a1134000-0000-4000-8000-000000000001','core','Workspace organização portal'),
 ('b1134000-0000-4000-8000-000000000002','a1134000-0000-4000-8000-000000000002','core','Workspace próprio motorista');

CREATE TEMP TABLE portal_invite_result(payload jsonb);
GRANT SELECT, INSERT ON portal_invite_result TO authenticated;

SELECT plan(29);

SELECT ok(
  to_regclass('private.fkt_portal_memberships') IS NOT NULL
  AND to_regclass('private.fkt_portal_invitations') IS NOT NULL
  AND to_regclass('private.fkt_portal_events') IS NOT NULL,
  'A fundação do portal cria relações, convites e histórico privados'
);

SELECT ok(
  NOT has_table_privilege('anon','private.fkt_portal_memberships','SELECT')
  AND NOT has_table_privilege('authenticated','private.fkt_portal_memberships','SELECT')
  AND NOT has_table_privilege('service_role','private.fkt_portal_memberships','SELECT')
  AND NOT has_table_privilege('anon','private.fkt_portal_invitations','SELECT')
  AND NOT has_table_privilege('authenticated','private.fkt_portal_invitations','SELECT')
  AND NOT has_table_privilege('service_role','private.fkt_portal_invitations','SELECT')
  AND NOT has_table_privilege('anon','private.fkt_portal_events','SELECT')
  AND NOT has_table_privilege('authenticated','private.fkt_portal_events','SELECT')
  AND NOT has_table_privilege('service_role','private.fkt_portal_events','SELECT'),
  'As tabelas privadas não têm leitura directa por papéis da aplicação'
);

SELECT ok(
  has_function_privilege('authenticated','public.create_fkt_portal_invitation(uuid,text,timestamp with time zone)','EXECUTE')
  AND has_function_privilege('authenticated','public.accept_fkt_portal_invitation(text)','EXECUTE')
  AND has_function_privilege('authenticated','public.list_fkt_portal_organizations()','EXECUTE')
  AND has_function_privilege('authenticated','public.revoke_fkt_portal_membership(uuid,uuid,text)','EXECUTE')
  AND has_function_privilege('authenticated','public.fkt_portal_list_invitations(uuid)','EXECUTE')
  AND has_function_privilege('authenticated','public.fkt_portal_revoke_invitation(uuid,text)','EXECUTE')
  AND has_function_privilege('authenticated','public.fkt_portal_list_access_events(uuid,integer)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_portal_list_access_events(uuid,integer)','EXECUTE')
  AND NOT has_function_privilege('anon','public.create_fkt_portal_invitation(uuid,text,timestamp with time zone)','EXECUTE')
  AND NOT has_function_privilege('anon','public.accept_fkt_portal_invitation(text)','EXECUTE'),
  'As RPCs do portal só são executáveis por sessões autenticadas'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000001',
  'email','portal-owner@example.test',
  'role','authenticated'
)::text,true);
INSERT INTO portal_invite_result(payload)
SELECT public.create_fkt_portal_invitation(
  'b1134000-0000-4000-8000-000000000001',
  ' Portal-Driver@Example.Test ',
  clock_timestamp()+interval '7 days'
);
RESET ROLE;

CREATE TEMP TABLE portal_invite_no_workspace(payload jsonb);
GRANT SELECT,INSERT ON portal_invite_no_workspace TO authenticated;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000001',
  'email','portal-owner@example.test',
  'role','authenticated'
)::text,true);
INSERT INTO portal_invite_no_workspace(payload)
SELECT public.create_fkt_portal_invitation(
  'b1134000-0000-4000-8000-000000000001',
  'portal-driver-no-workspace@example.test',
  clock_timestamp()+interval '7 days'
);
RESET ROLE;

SELECT ok(
  (SELECT length(payload->>'token') BETWEEN 40 AND 60 FROM portal_invite_result)
  AND (SELECT payload ? 'invitation_id' AND payload ? 'expires_at' FROM portal_invite_result),
  'O Owner recebe uma ligação de convite aleatória e com validade'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM private.fkt_portal_invitations i, portal_invite_result r
    WHERE i.id=(r.payload->>'invitation_id')::uuid
      AND i.normalized_email='portal-driver@example.test'
      AND i.token_hash=encode(extensions.digest(convert_to(r.payload->>'token','UTF8'),'sha256'),'hex')
      AND i.token_hash<>(r.payload->>'token')
  ),
  'Só o hash do token fica persistido e o email é normalizado'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000002',
  'email','portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  public.accept_fkt_portal_invitation((SELECT payload->>'token' FROM portal_invite_result))->>'accepted',
  'true',
  'O destinatário autenticado aceita o convite'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000002',
  'email','portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT ok(
  EXISTS (SELECT 1 FROM public.workspaces WHERE id='b1134000-0000-4000-8000-000000000002' AND user_id='a1134000-0000-4000-8000-000000000002')
  AND (SELECT count(*)::integer FROM public.list_fkt_portal_organizations()
       WHERE workspace_id='b1134000-0000-4000-8000-000000000001')=1,
  'Uma conta com workspace próprio mantém-no separado do contexto externo concedido'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000001',
  'email','portal-owner@example.test',
  'role','authenticated'
)::text,true);
SELECT throws_ok(
  $q$SELECT public.create_fkt_portal_invitation('b1134000-0000-4000-8000-000000000001','portal-driver@example.test')$q$,
  '23505',
  'Já existe um acesso externo activo para este endereço',
  'A gestão não cria convites duplicados para uma relação externa activa'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000004',
  'email','portal-driver-no-workspace@example.test',
  'role','authenticated'
)::text,true);
SELECT throws_ok(
  $q$SELECT public.accept_fkt_portal_invitation((SELECT payload->>'token' FROM portal_invite_result))$q$,
  'P0002',
  'Este convite já não está disponível',
  'Um token já aceite não pode ser reutilizado por outra conta'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000004',
  'email','portal-driver-no-workspace@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  public.accept_fkt_portal_invitation((SELECT payload->>'token' FROM portal_invite_no_workspace))->>'accepted',
  'true',
  'Um utilizador sem workspace próprio consegue aceitar o convite do Portal'
);
SELECT ok(
  (SELECT count(*)::integer FROM public.workspaces WHERE user_id='a1134000-0000-4000-8000-000000000004')=0
  AND (SELECT count(*)::integer FROM public.list_fkt_portal_organizations()
       WHERE workspace_id='b1134000-0000-4000-8000-000000000001')=1,
  'O utilizador sem workspace próprio vê apenas a organização que lhe concedeu acesso'
);
RESET ROLE;

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.fkt_portal_memberships
    WHERE workspace_id='b1134000-0000-4000-8000-000000000001'
      AND user_id='a1134000-0000-4000-8000-000000000002'
      AND status='active'
  ),
  'A aceitação cria uma relação externa activa'
);

SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id='b1134000-0000-4000-8000-000000000001'
     AND user_id='a1134000-0000-4000-8000-000000000002'),
  0,
  'A aceitação não cria membership interna no workspace'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000002',
  'email','portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  (SELECT count(*)::integer FROM public.list_fkt_portal_organizations()
   WHERE workspace_id='b1134000-0000-4000-8000-000000000001'),
  1,
  'O utilizador externo vê a organização partilhada sem alterar o seu workspace próprio'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000001',
  'email','portal-owner@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  public.revoke_fkt_portal_membership(
    'b1134000-0000-4000-8000-000000000001',
    'a1134000-0000-4000-8000-000000000002',
    'Afectação terminada'
  ),
  true,
  'O Owner consegue revogar a relação externa com motivo'
);
RESET ROLE;

SELECT is(
  (SELECT status FROM private.fkt_portal_memberships
   WHERE workspace_id='b1134000-0000-4000-8000-000000000001'
     AND user_id='a1134000-0000-4000-8000-000000000002'),
  'revoked',
  'A revogação altera o estado da relação externa'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000002',
  'email','portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  (SELECT count(*)::integer FROM public.list_fkt_portal_organizations()
   WHERE workspace_id='b1134000-0000-4000-8000-000000000001'),
  0,
  'A relação revogada deixa de aparecer na consulta seguinte'
);
RESET ROLE;

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.fkt_portal_events
    WHERE workspace_id='b1134000-0000-4000-8000-000000000001'
      AND event_type='invitation_created'
  )
  AND EXISTS (
    SELECT 1 FROM private.fkt_portal_events
    WHERE workspace_id='b1134000-0000-4000-8000-000000000001'
      AND event_type='invitation_accepted'
      AND target_user_id='a1134000-0000-4000-8000-000000000002'
  )
  AND EXISTS (
    SELECT 1 FROM private.fkt_portal_events
    WHERE workspace_id='b1134000-0000-4000-8000-000000000001'
      AND event_type='membership_revoked'
      AND target_user_id='a1134000-0000-4000-8000-000000000002'
  ),
  'Criação, aceitação e revogação ficam registadas no histórico'
);

CREATE TEMP TABLE portal_pending_invite(payload jsonb);
GRANT SELECT, INSERT ON portal_pending_invite TO authenticated;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000001',
  'email','portal-owner@example.test',
  'role','authenticated'
)::text,true);
INSERT INTO portal_pending_invite(payload)
SELECT public.create_fkt_portal_invitation(
  'b1134000-0000-4000-8000-000000000001',
  'portal-other@example.test',
  clock_timestamp()+interval '7 days'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000002',
  'email','portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT throws_ok(
  $q$SELECT public.accept_fkt_portal_invitation((SELECT payload->>'token' FROM portal_pending_invite))$q$,
  '42501',
  'A sessão iniciada não corresponde ao email convidado',
  'Uma conta com email diferente não consegue aceitar o convite'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000001',
  'email','portal-owner@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  (SELECT count(*)::integer FROM public.fkt_portal_list_invitations('b1134000-0000-4000-8000-000000000001')),
  3,
  'O Owner consulta o histórico de convites sem receber tokens'
);
SELECT is(
  public.fkt_portal_revoke_invitation(
    (SELECT (payload->>'invitation_id')::uuid FROM portal_pending_invite),
    'Convite cancelado'
  ),
  true,
  'O Owner consegue revogar um convite pendente'
);
RESET ROLE;

SELECT is(
  (SELECT status FROM private.fkt_portal_invitations
   WHERE id=(SELECT (payload->>'invitation_id')::uuid FROM portal_pending_invite)),
  'revoked',
  'A revogação do convite fica persistida'
);

CREATE TEMP TABLE portal_expired_invite(payload jsonb);
GRANT SELECT,INSERT ON portal_expired_invite TO authenticated;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000001',
  'email','portal-owner@example.test',
  'role','authenticated'
)::text,true);
INSERT INTO portal_expired_invite(payload)
SELECT public.create_fkt_portal_invitation(
  'b1134000-0000-4000-8000-000000000001',
  'portal-other@example.test',
  clock_timestamp()+interval '7 days'
);
RESET ROLE;

UPDATE private.fkt_portal_invitations
SET expires_at=clock_timestamp()-interval '1 minute'
WHERE id=(SELECT (payload->>'invitation_id')::uuid FROM portal_expired_invite);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000003',
  'email','portal-other@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  public.accept_fkt_portal_invitation((SELECT payload->>'token' FROM portal_expired_invite))->>'expired',
  'true',
  'Um convite expirado não pode ser aceite'
);
RESET ROLE;

SELECT is(
  (SELECT status FROM private.fkt_portal_invitations
   WHERE id=(SELECT (payload->>'invitation_id')::uuid FROM portal_expired_invite)),
  'expired',
  'A tentativa de aceitação marca o convite como expirado'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM private.fkt_portal_events
    WHERE invitation_id=(SELECT (payload->>'invitation_id')::uuid FROM portal_expired_invite)
      AND event_type='invitation_expired'
  ),
  'A expiração do convite fica registada no histórico append-only'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000001',
  'email','portal-owner@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  (SELECT count(*)::integer FROM public.fkt_portal_list_access_events('b1134000-0000-4000-8000-000000000001')),
  9,
  'O Owner consulta o histórico de convites e relações externas sem acesso directo à tabela privada'
);
SELECT throws_ok(
  $q$SELECT count(*) FROM public.fkt_portal_list_access_events('b1134000-0000-4000-8000-000000000001',0)$q$,
  '22023',
  'Parâmetros do histórico inválidos',
  'A RPC rejeita limites de consulta fora do intervalo permitido'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1134000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1134000-0000-4000-8000-000000000002',
  'email','portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT throws_ok(
  $q$SELECT count(*) FROM public.fkt_portal_list_access_events('b1134000-0000-4000-8000-000000000001')$q$,
  '42501',
  'Só o titular do workspace pode consultar o histórico do portal',
  'O utilizador externo não consulta o histórico administrativo'
);
RESET ROLE;

SELECT throws_ok(
  $q$UPDATE private.fkt_portal_events SET reason='alterado' WHERE event_type='membership_revoked'$q$,
  '42501',
  'O histórico do FKT Portal é append-only',
  'O histórico não pode ser alterado'
);

SELECT * FROM finish();
ROLLBACK;
