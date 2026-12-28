-- Issue #133: authenticated cross-workspace and read-only authorization tests.
-- All fixtures are transaction-scoped and rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at) VALUES
 ('a1331000-0000-4000-8000-000000000001','authenticated','authenticated','rpc-owner@example.test','{"full_name":"RPC Owner"}'::jsonb,now(),now()),
 ('a1331000-0000-4000-8000-000000000002','authenticated','authenticated','rpc-editor@example.test','{"full_name":"RPC Editor"}'::jsonb,now(),now()),
 ('a1331000-0000-4000-8000-000000000003','authenticated','authenticated','rpc-viewer@example.test','{"full_name":"RPC Viewer"}'::jsonb,now(),now()),
 ('a1331000-0000-4000-8000-000000000004','authenticated','authenticated','rpc-outsider@example.test','{"full_name":"RPC Outsider"}'::jsonb,now(),now()),
 ('a1331000-0000-4000-8000-000000000005','authenticated','authenticated','rpc-other-owner@example.test','{"full_name":"RPC Other"}'::jsonb,now(),now()),
 ('a1331000-0000-4000-8000-000000000006','authenticated','authenticated','rpc-lex-owner@example.test','{"full_name":"RPC Lex Owner"}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name) VALUES
 ('b1331000-0000-4000-8000-000000000001','a1331000-0000-4000-8000-000000000001','obras','RPC workspace A'),
 ('b1331000-0000-4000-8000-000000000002','a1331000-0000-4000-8000-000000000005','obras','RPC workspace B'),
 ('b1331000-0000-4000-8000-000000000003','a1331000-0000-4000-8000-000000000006','juridico','RPC Lex A');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b1331000-0000-4000-8000-000000000001','obras',true,'a1331000-0000-4000-8000-000000000001'),
 ('b1331000-0000-4000-8000-000000000002','obras',true,'a1331000-0000-4000-8000-000000000005');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b1331000-0000-4000-8000-000000000003','juridico',true,'a1331000-0000-4000-8000-000000000006');

INSERT INTO public.workspace_members (workspace_id,user_id,role) VALUES
 ('b1331000-0000-4000-8000-000000000001','a1331000-0000-4000-8000-000000000002','editor'),
 ('b1331000-0000-4000-8000-000000000001','a1331000-0000-4000-8000-000000000003','viewer'),
 ('b1331000-0000-4000-8000-000000000003','a1331000-0000-4000-8000-000000000002','editor'),
 ('b1331000-0000-4000-8000-000000000003','a1331000-0000-4000-8000-000000000003','viewer');

INSERT INTO public.obras (id,workspace_id,nome) VALUES
 ('c1331000-0000-4000-8000-000000000001','b1331000-0000-4000-8000-000000000001','RPC obra A'),
 ('c1331000-0000-4000-8000-000000000002','b1331000-0000-4000-8000-000000000002','RPC obra B');

INSERT INTO public.obras_visitas (id,workspace_id,obra_id,data_visita) VALUES
 ('d1331000-0000-4000-8000-000000000001','b1331000-0000-4000-8000-000000000001','c1331000-0000-4000-8000-000000000001',current_date),
 ('d1331000-0000-4000-8000-000000000002','b1331000-0000-4000-8000-000000000002','c1331000-0000-4000-8000-000000000002',current_date);

-- An editor is assigned an overdue action; the membership is revoked before sync.
INSERT INTO public.obras_acoes (
 id, obra_id, workspace_id, descricao, responsavel_user_id, prazo, estado
) VALUES (
 'c1331000-0000-4000-8000-000000000003',
 'c1331000-0000-4000-8000-000000000001',
 'b1331000-0000-4000-8000-000000000001',
 'Acção confidencial após revogação',
 'a1331000-0000-4000-8000-000000000002',
 current_date - 1,
 'pendente'
);

SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000006',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000006","role":"authenticated"}',true);

INSERT INTO public.juridico_conflito_pesquisas (
  id, workspace_id, termo_pesquisa, resultados, decisao, created_by
) VALUES (
  'e1331000-0000-4000-8000-000000000003',
  'b1331000-0000-4000-8000-000000000003',
  'Cliente de teste', '[]'::jsonb, 'sem_correspondencia',
  'a1331000-0000-4000-8000-000000000006'
);

INSERT INTO public.juridico_processos (id,workspace_id,titulo,verificacao_conflito_id)
VALUES (
  'e1331000-0000-4000-8000-000000000001',
  'b1331000-0000-4000-8000-000000000003',
  'Processo RPC teste',
  'e1331000-0000-4000-8000-000000000003'
);

INSERT INTO public.dossiers (id,user_id,titulo)
VALUES
 ('f1331000-0000-4000-8000-000000000001','a1331000-0000-4000-8000-000000000001','Dossier RPC A'),
 ('f1331000-0000-4000-8000-000000000002','a1331000-0000-4000-8000-000000000005','Dossier RPC B');

INSERT INTO public.issues (id,dossier_id,descricao)
VALUES ('01331000-0000-4000-8000-000000000001','f1331000-0000-4000-8000-000000000001','Issue RPC A');
INSERT INTO public.rules (id,dossier_id,referencia,texto)
VALUES ('02331000-0000-4000-8000-000000000001','f1331000-0000-4000-8000-000000000001','Regra A','Texto da regra');
INSERT INTO public.factos (id,dossier_id,descricao)
VALUES ('03331000-0000-4000-8000-000000000001','f1331000-0000-4000-8000-000000000001','Facto A');

-- Seed one historical conclusion as the database test owner. Runtime RPCs remain blocked.
SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000006',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000006","role":"authenticated"}',true);
INSERT INTO public.juridico_conclusoes (
  id, processo_id, workspace_id, versao, texto, estado, autor_id
) VALUES (
  'e1331000-0000-4000-8000-000000000002',
  'e1331000-0000-4000-8000-000000000001',
  'b1331000-0000-4000-8000-000000000003',
  1, 'Conclusão histórica de teste', 'rascunho',
  'a1331000-0000-4000-8000-000000000006'
);

SELECT plan(32);

SELECT throws_ok(
  $$ INSERT INTO public.juridico_processos (id, workspace_id, titulo)
     VALUES ('e1331000-0000-4000-8000-000000000004',
             'b1331000-0000-4000-8000-000000000003',
             'Processo sem revisão') $$,
  '23514',
  'A criação directa de um processo sem revisão de conflitos é rejeitada'
);

-- The Lex subscription is a server-side prerequisite for both owner and editor.
UPDATE public.workspace_modules
   SET is_active = false
 WHERE workspace_id = 'b1331000-0000-4000-8000-000000000003'
   AND module_slug = 'juridico';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000006',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000006","role":"authenticated"}',true);
SELECT throws_ok(
 $test$ SELECT public.create_juridico_conclusao_version(
   'e1331000-0000-4000-8000-000000000001',
   'b1331000-0000-4000-8000-000000000003',
   NULL,NULL,'Conclusão sem subscrição pelo owner','rascunho'
 ) $test$,
 '42501', 'O módulo Lex não está activo neste workspace',
 'A RPC Lex rejeita o proprietário quando a subscrição está inactiva'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT throws_ok(
 $test$ SELECT public.create_juridico_conclusao_version(
   'e1331000-0000-4000-8000-000000000001',
   'b1331000-0000-4000-8000-000000000003',
   NULL,NULL,'Conclusão sem subscrição pelo editor','rascunho'
 ) $test$,
 '42501', 'O módulo Lex não está activo neste workspace',
 'A RPC Lex rejeita o editor quando a subscrição está inactiva'
);
RESET ROLE;

UPDATE public.workspace_modules
   SET is_active = true
 WHERE workspace_id = 'b1331000-0000-4000-8000-000000000003'
   AND module_slug = 'juridico';

INSERT INTO public.fkt_global_admin_module_audit
  (workspace_id,module_slug,action,actor_user_id,note)
VALUES
  ('b1331000-0000-4000-8000-000000000003','juridico','activated',
   'a1331000-0000-4000-8000-000000000006','FKT Lex controlled test activation v1 — RPC authorization fixture');

-- The dossier owner can create an application with facts from that dossier.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
 $$ SELECT public.create_application_with_factos(
   'f1331000-0000-4000-8000-000000000001',
   '01331000-0000-4000-8000-000000000001',
   '02331000-0000-4000-8000-000000000001',
   'Aplicação criada pelo proprietário','pro',ARRAY['03331000-0000-4000-8000-000000000001']::uuid[]
 ) $$,
 'A RPC de aplicações permite ao proprietário usar factos do próprio dossier com coluna enum'
);
RESET ROLE;

-- Production currently has applications.tipo as text, while the repository
-- baseline uses application_tipo. Exercise the same RPC against both shapes.
ALTER TABLE public.applications ALTER COLUMN tipo DROP DEFAULT;
ALTER TABLE public.applications ALTER COLUMN tipo TYPE text USING tipo::text;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
 $$ SELECT public.create_application_with_factos(
   'f1331000-0000-4000-8000-000000000001',
   '01331000-0000-4000-8000-000000000001',
   '02331000-0000-4000-8000-000000000001',
   'Aplicação criada com coluna text','contra',ARRAY[]::uuid[]
 ) $$,
 'A RPC de aplicações também funciona quando applications.tipo é text'
);
SELECT throws_ok(
 $$ SELECT public.create_application_with_factos(
   'f1331000-0000-4000-8000-000000000001',
   '01331000-0000-4000-8000-000000000001',
   '02331000-0000-4000-8000-000000000001',
   'Aplicação com tipo inválido','inventado',ARRAY[]::uuid[]
 ) $$,
 '22023',
 'Tipo de aplicação inválido',
 'A RPC rejeita tipos de aplicação fora do domínio permitido mesmo com coluna text'
);
RESET ROLE;

-- An outsider cannot use a valid dossier ID to create an application in another user's dossier.
SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT throws_ok(
 $$ SELECT public.create_application_with_factos(
   'f1331000-0000-4000-8000-000000000001',
   '01331000-0000-4000-8000-000000000001',
   '02331000-0000-4000-8000-000000000001',
   'Tentativa externa','pro',ARRAY['03331000-0000-4000-8000-000000000001']::uuid[]
 ) $$,
 'P0001', 'Acesso negado',
 'A RPC de aplicações rejeita um dossier pertencente a outro utilizador'
);

-- A read-only Lex member cannot create a conclusion version.
SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT throws_ok(
 $$ SELECT public.create_juridico_conclusao_version(
   'e1331000-0000-4000-8000-000000000001',
   'b1331000-0000-4000-8000-000000000003',
   NULL,NULL,'Conclusão não autorizada','rascunho'
 ) $$,
 '42501', 'O módulo Lex não está activo neste workspace',
 'A RPC Lex bloqueia o membro viewer enquanto o módulo permanece em avaliação por convite'
);

-- The central backend entitlement predicate denies Lex regardless of legacy activation rows.
SELECT ok(
  private.workspace_module_is_active(
    'b1331000-0000-4000-8000-000000000003',
    'juridico'
  ),
  'A regra central reconhece a activação do Lex no workspace de teste'
);

-- Core role boundary: Viewer cannot create Works entities; Editor and Owner can.
SET LOCAL ROLE authenticated;
SELECT throws_ok(
 $test$ INSERT INTO public.obras (id,workspace_id,nome)
    VALUES ('c1331000-0000-4000-8000-000000000003',
            'b1331000-0000-4000-8000-000000000001',
            'Obra criada por Viewer') $test$,
 '42501', 'new row violates row-level security policy for table "obras"',
 'A policy RLS impede um Viewer de criar uma obra directamente'
);

SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT lives_ok(
 $test$ INSERT INTO public.obras (id,workspace_id,nome)
    VALUES ('c1331000-0000-4000-8000-000000000004',
            'b1331000-0000-4000-8000-000000000001',
            'Obra criada por Editor') $test$,
 'Um Editor pode criar uma obra directamente na tabela'
);

SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
 $test$ INSERT INTO public.obras (id,workspace_id,nome)
    VALUES ('c1331000-0000-4000-8000-000000000005',
            'b1331000-0000-4000-8000-000000000001',
            'Obra criada por Owner') $test$,
 'O Owner pode criar uma obra directamente na tabela'
);

SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000003","role":"authenticated"}',true);

-- A read-only Works member cannot issue a report for a visit in its workspace.
SELECT throws_ok(
 $$ SELECT public.emitir_relatorio_visita('d1331000-0000-4000-8000-000000000001') $$,
 'P0001', 'Sem permissões para emitir relatórios nesta obra',
 'A RPC de relatórios rejeita um membro viewer'
);

-- An outsider cannot issue a report for another workspace, even with both IDs known.
SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT is(
  auth.uid(),
  'a1331000-0000-4000-8000-000000000004'::uuid,
  'O contexto JWT identifica o utilizador externo esperado'
);
SELECT is(
  private.workspace_role_for_current_user('b1331000-0000-4000-8000-000000000002'::uuid),
  NULL,
  'O utilizador externo não tem papel atribuído no workspace B'
);
SELECT is(
  public.workspace_can_write(
    'b1331000-0000-4000-8000-000000000002'::uuid,
    auth.uid()
  ),
  false,
  'A função pública de autorização rejeita o utilizador externo no workspace B'
);
SELECT is(
  private.workspace_can_write('b1331000-0000-4000-8000-000000000002'::uuid),
  false,
  'A função canónica de autorização devolve false sem papel no workspace'
);
SELECT is(
  private.obras_can_write('b1331000-0000-4000-8000-000000000002'::uuid),
  false,
  'A função canónica Works rejeita escrita do utilizador externo no workspace B'
);
SELECT throws_ok(
 $$ SELECT public.emitir_relatorio_visita('d1331000-0000-4000-8000-000000000002') $$,
 'P0001', 'Sem permissões para emitir relatórios nesta obra',
 'A RPC de relatórios rejeita um utilizador sem acesso ao workspace'
);

-- An editor is authorized to create a conclusion version and issue a visit report.
SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT lives_ok(
 $test$ SELECT public.create_juridico_conclusao_version(
   'e1331000-0000-4000-8000-000000000001',
   'b1331000-0000-4000-8000-000000000003',
   NULL,NULL,'Conclusão criada pelo editor','rascunho'
 ) $test$,
 'A RPC Lex permite ao Editor autorizado criar uma conclusão quando o módulo está activo'
);
SELECT ok(
  position('workspace_module_access_allowed' IN
    pg_get_functiondef('public.transition_juridico_conclusao(uuid,text,text)'::regprocedure)) > 0,
  'A RPC de transição verifica a activação do módulo e as permissões do workspace'
);

SELECT lives_ok(
 $test$ SELECT public.transition_juridico_conclusao(
   'e1331000-0000-4000-8000-000000000002',
   'em_revisao','Submissão pelo editor autorizado'
 ) $test$,
 'A RPC de transição Lex permite ao Editor autorizado submeter a conclusão para revisão'
);
SELECT lives_ok(
 $$ SELECT public.emitir_relatorio_visita(
   'd1331000-0000-4000-8000-000000000001',
   '{"obra":{"nome":"NOME FALSO DO CLIENTE"},"visita":{"notas":"NOTA FALSA"},"emitido_em_cliente":"2000-01-01T00:00:00Z"}'::jsonb
 ) $$,
 'A RPC de compatibilidade permite a emissão mas ignora o snapshot fornecido pelo cliente'
);
SELECT is(
  (SELECT snapshot->'obra'->>'nome' FROM public.obras_relatorios_emitidos
   WHERE visita_id='d1331000-0000-4000-8000-000000000001'
   ORDER BY numero_versao DESC LIMIT 1),
  'RPC obra A',
  'O snapshot usa o nome da obra persistido na base de dados'
);
SELECT ok(
  (SELECT snapshot ? 'emitido_em_servidor'
      AND snapshot->>'schema_version' = '2'
      AND NOT (snapshot ? 'emitido_em_cliente')
   FROM public.obras_relatorios_emitidos
   WHERE visita_id='d1331000-0000-4000-8000-000000000001'
   ORDER BY numero_versao DESC LIMIT 1),
  'O snapshot é gerado no servidor e não contém metadados de emissão fornecidos pelo cliente'
);
SELECT ok(
  to_regprocedure('public.emitir_relatorio_visita(uuid)') IS NOT NULL
  AND to_regprocedure('public.emitir_relatorio_visita(uuid,jsonb)') IS NOT NULL,
  'As assinaturas nova e de compatibilidade existem durante a transição'
);
SELECT is(
  public.sincronizar_alertas_obras_acoes(),
  1,
  'A sincronização cria um alerta para o editor autorizado responsável pela acção'
);

RESET ROLE;
SELECT is(
  (SELECT count(*) FROM public.alertas
   WHERE workspace_id='b1331000-0000-4000-8000-000000000001'
     AND user_id='a1331000-0000-4000-8000-000000000002'
     AND referencia_id='c1331000-0000-4000-8000-000000000003'
     AND tipo='acao_atrasada'),
  1::bigint,
  'O alerta fica associado exclusivamente ao utilizador responsável'
);

-- Another workspace member must not receive an alert for an action assigned to the editor.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT is(
  public.sincronizar_alertas_obras_acoes(),
  0,
  'A sincronização não cria alertas para outro membro não responsável'
);
RESET ROLE;
SELECT is(
  (SELECT count(*) FROM public.alertas
   WHERE workspace_id='b1331000-0000-4000-8000-000000000001'
     AND user_id='a1331000-0000-4000-8000-000000000003'
     AND referencia_id='c1331000-0000-4000-8000-000000000003'),
  0::bigint,
  'O membro não responsável não recebe o alerta do editor'
);

-- A former member must not receive new overdue-action alerts after access is revoked.
DELETE FROM public.workspace_members
WHERE workspace_id='b1331000-0000-4000-8000-000000000001'
  AND user_id='a1331000-0000-4000-8000-000000000002';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1331000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a1331000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT is(
  public.sincronizar_alertas_obras_acoes(),
  0,
  'A sincronização não cria alertas para um antigo membro sem acesso ao workspace'
);
RESET ROLE;
SELECT is(
  (SELECT count(*) FROM public.alertas
   WHERE workspace_id='b1331000-0000-4000-8000-000000000001'
     AND user_id='a1331000-0000-4000-8000-000000000002'
     AND referencia_id='c1331000-0000-4000-8000-000000000003'
     AND tipo IN ('acao_atrasada','acao_prazo_proximo')),
  1::bigint,
  'A revogação impede novos alertas e preserva apenas o alerta criado enquanto o acesso era válido'
);
SELECT * FROM finish();
ROLLBACK;
