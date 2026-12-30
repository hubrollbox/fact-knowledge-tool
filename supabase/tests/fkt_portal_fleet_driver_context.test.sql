CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,email_confirmed_at,created_at,updated_at)
VALUES
 ('a1180000-0000-4000-8000-000000000001','authenticated','authenticated','fleet-portal-owner@example.test',now(),now(),now()),
 ('a1180000-0000-4000-8000-000000000002','authenticated','authenticated','fleet-portal-driver@example.test',now(),now(),now()),
 ('a1180000-0000-4000-8000-000000000003','authenticated','authenticated','fleet-portal-other@example.test',now(),now(),now());

UPDATE public.fkt_account_approvals
SET status='approved',reviewed_at=clock_timestamp(),reviewed_by=user_id,
    review_note='Aprovação da fixture Fleet Portal'
WHERE status='pending'
  AND user_id IN (
    'a1180000-0000-4000-8000-000000000001',
    'a1180000-0000-4000-8000-000000000002',
    'a1180000-0000-4000-8000-000000000003'
  );

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b1180000-0000-4000-8000-000000000001','a1180000-0000-4000-8000-000000000001','core','Fleet Portal organization'),
 ('b1180000-0000-4000-8000-000000000002','a1180000-0000-4000-8000-000000000002','core','Driver personal workspace');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_at,activated_by)
VALUES ('b1180000-0000-4000-8000-000000000001','fleet',true,clock_timestamp(),'a1180000-0000-4000-8000-000000000001');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b1180000-0000-4000-8000-000000000003','a1180000-0000-4000-8000-000000000003','core','Second Fleet Portal organization');
INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_at,activated_by)
VALUES ('b1180000-0000-4000-8000-000000000003','fleet',true,clock_timestamp(),'a1180000-0000-4000-8000-000000000003');
INSERT INTO public.core_entities (id,workspace_id,entity_type,name,created_by)
VALUES ('c1180000-0000-4000-8000-000000000003','b1180000-0000-4000-8000-000000000003','person','Motorista da segunda organização','a1180000-0000-4000-8000-000000000003');
INSERT INTO public.fleet_assets (id,workspace_id,asset_type,display_name,registration_number,status,created_by)
VALUES ('d1180000-0000-4000-8000-000000000003','b1180000-0000-4000-8000-000000000003','vehicle','Viatura da segunda organização','CC-00-CC','active','a1180000-0000-4000-8000-000000000003');
INSERT INTO public.fleet_assignments
  (id,workspace_id,asset_id,person_entity_id,assignment_type,starts_at,status,created_by)
VALUES ('e1180000-0000-4000-8000-000000000003','b1180000-0000-4000-8000-000000000003',
  'd1180000-0000-4000-8000-000000000003','c1180000-0000-4000-8000-000000000003',
  'operator',clock_timestamp()-interval '1 day','active','a1180000-0000-4000-8000-000000000003');

INSERT INTO public.core_entities (id,workspace_id,entity_type,name,created_by)
VALUES
 ('c1180000-0000-4000-8000-000000000001','b1180000-0000-4000-8000-000000000001','person','Motorista autorizado','a1180000-0000-4000-8000-000000000001'),
 ('c1180000-0000-4000-8000-000000000002','b1180000-0000-4000-8000-000000000001','person','Outro motorista','a1180000-0000-4000-8000-000000000001');

INSERT INTO public.fleet_assets (id,workspace_id,asset_type,display_name,registration_number,status,created_by)
VALUES
 ('d1180000-0000-4000-8000-000000000001','b1180000-0000-4000-8000-000000000001','vehicle','Viatura atribuída','AA-00-AA','active','a1180000-0000-4000-8000-000000000001'),
 ('d1180000-0000-4000-8000-000000000002','b1180000-0000-4000-8000-000000000001','vehicle','Viatura de outro motorista','BB-00-BB','active','a1180000-0000-4000-8000-000000000001');

INSERT INTO public.fleet_assignments
  (id,workspace_id,asset_id,person_entity_id,assignment_type,starts_at,status,created_by)
VALUES
 ('e1180000-0000-4000-8000-000000000001','b1180000-0000-4000-8000-000000000001',
  'd1180000-0000-4000-8000-000000000001','c1180000-0000-4000-8000-000000000001',
  'operator',clock_timestamp()-interval '1 day','active','a1180000-0000-4000-8000-000000000001'),
 ('e1180000-0000-4000-8000-000000000002','b1180000-0000-4000-8000-000000000001',
  'd1180000-0000-4000-8000-000000000002','c1180000-0000-4000-8000-000000000002',
  'operator',clock_timestamp()-interval '1 day','active','a1180000-0000-4000-8000-000000000001');

INSERT INTO public.core_tasks
  (id,workspace_id,title,description,due_date,priority,status,created_by,related_module,related_record_id)
VALUES
 ('f1180000-0000-4000-8000-000000000001','b1180000-0000-4000-8000-000000000001',
  'Verificar pressão dos pneus','Confirmar a pressão dos quatro pneus antes da próxima deslocação.',
  current_date+7,'high','open','a1180000-0000-4000-8000-000000000001','fleet',
  'd1180000-0000-4000-8000-000000000001');


CREATE TEMP TABLE driver_portal_invite(payload jsonb);
GRANT SELECT,INSERT ON driver_portal_invite TO authenticated;

SELECT plan(53);

SELECT ok(
  to_regclass('private.fkt_portal_identity_links') IS NOT NULL
  AND to_regclass('private.fleet_driver_portal_grants') IS NOT NULL
  AND to_regclass('private.fleet_driver_portal_events') IS NOT NULL
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='private.fleet_driver_portal_grants'::regclass),
  'A ligação identidade-pessoa e as concessões Fleet são privadas e protegidas por RLS'
);

SELECT ok(
  NOT has_table_privilege('anon','private.fkt_portal_identity_links','SELECT')
  AND NOT has_table_privilege('authenticated','private.fkt_portal_identity_links','SELECT')
  AND NOT has_table_privilege('service_role','private.fleet_driver_portal_grants','SELECT')
  AND NOT has_table_privilege('authenticated','private.fleet_driver_portal_grants','SELECT'),
  'Os papéis da aplicação não consultam directamente as relações ou concessões'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000001',
  'email','fleet-portal-owner@example.test',
  'role','authenticated'
)::text,true);
INSERT INTO driver_portal_invite(payload)
SELECT public.create_fkt_portal_invitation(
  'b1180000-0000-4000-8000-000000000001',
  'fleet-portal-driver@example.test',
  clock_timestamp()+interval '7 days'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000002',
  'email','fleet-portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  public.accept_fkt_portal_invitation((SELECT payload->>'token' FROM driver_portal_invite))->>'accepted',
  'true',
  'O motorista aceita o convite transversal do portal'
);
RESET ROLE;

CREATE TEMP TABLE second_org_invite(payload jsonb);
GRANT SELECT,INSERT ON second_org_invite TO authenticated;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000003',
  'email','fleet-portal-other@example.test',
  'role','authenticated'
)::text,true);
INSERT INTO second_org_invite(payload)
SELECT public.create_fkt_portal_invitation(
  'b1180000-0000-4000-8000-000000000003',
  'fleet-portal-driver@example.test',
  clock_timestamp()+interval '7 days'
);
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000002',
  'email','fleet-portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  public.accept_fkt_portal_invitation((SELECT payload->>'token' FROM second_org_invite))->>'accepted',
  'true',
  'A mesma identidade externa aceita um convite de uma segunda organização'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000001',
  'email','fleet-portal-owner@example.test',
  'role','authenticated'
)::text,true);
CREATE TEMP TABLE driver_portal_checklist(id uuid,kind text);
GRANT SELECT,INSERT ON driver_portal_checklist TO authenticated;
CREATE TEMP TABLE driver_portal_task_grant(id uuid);
GRANT SELECT,INSERT ON driver_portal_task_grant TO authenticated;
CREATE TEMP TABLE driver_portal_incident(id uuid);
GRANT SELECT,INSERT ON driver_portal_incident TO authenticated;

CREATE TEMP TABLE driver_portal_grant(id uuid);
GRANT SELECT,INSERT ON driver_portal_grant TO authenticated;
INSERT INTO driver_portal_grant(id)
SELECT public.fleet_portal_grant_driver_access(
  'b1180000-0000-4000-8000-000000000001',
  'a1180000-0000-4000-8000-000000000002',
  'c1180000-0000-4000-8000-000000000001',
  'e1180000-0000-4000-8000-000000000001'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000003',
  'email','fleet-portal-other@example.test',
  'role','authenticated'
)::text,true);
CREATE TEMP TABLE second_org_grant(id uuid);
GRANT SELECT,INSERT ON second_org_grant TO authenticated;
INSERT INTO second_org_grant(id)
SELECT public.fleet_portal_grant_driver_access(
  'b1180000-0000-4000-8000-000000000003',
  'a1180000-0000-4000-8000-000000000002',
  'c1180000-0000-4000-8000-000000000003',
  'e1180000-0000-4000-8000-000000000003'
);
RESET ROLE;

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.fkt_portal_identity_links
    WHERE workspace_id='b1180000-0000-4000-8000-000000000001'
      AND user_id='a1180000-0000-4000-8000-000000000002'
      AND person_entity_id='c1180000-0000-4000-8000-000000000001'
      AND revoked_at IS NULL
  )
  AND EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_grants
    WHERE id=(SELECT id FROM driver_portal_grant)
      AND assignment_id='e1180000-0000-4000-8000-000000000001'
      AND status='active'
  ),
  'O Owner liga explicitamente a identidade à pessoa e à afectação Fleet'
);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000001',
  'email','fleet-portal-owner@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  (SELECT count(*)::integer FROM public.fleet_portal_driver_task_options(
    'b1180000-0000-4000-8000-000000000001',
    'e1180000-0000-4000-8000-000000000001'
  )),
  1,
  'A gestão só recebe tarefas Fleet abertas disponíveis para publicação'
);
INSERT INTO driver_portal_task_grant(id)
SELECT public.fleet_portal_publish_task(
  (SELECT id FROM driver_portal_grant),
  'f1180000-0000-4000-8000-000000000001'
);
SELECT is(
  (SELECT count(*)::integer FROM driver_portal_task_grant),
  1,
  'A gestão publica explicitamente uma tarefa Core para o motorista autorizado'
);
INSERT INTO driver_portal_checklist(id,kind)
SELECT public.fleet_portal_assign_checklist(
  (SELECT id FROM driver_portal_grant),
  'Verificação antes da deslocação',
  'Confirmar as condições básicas da viatura.',
  '["Pneus e rodas em condições","Luzes e sinalização funcionais"]'::jsonb
), 'submitted';
INSERT INTO driver_portal_checklist(id,kind)
SELECT public.fleet_portal_assign_checklist(
  (SELECT id FROM driver_portal_grant),
  'Verificação pendente',
  'Checklist adicional para teste de revogação.',
  '["Documentos da viatura presentes"]'::jsonb
), 'pending';
SELECT is(
  (SELECT count(*)::integer FROM driver_portal_checklist),
  2,
  'A gestão atribui checklists configuráveis ao motorista autorizado'
);
SELECT ok(
  public.fleet_portal_publish_instruction(
    (SELECT id FROM driver_portal_grant),
    'Procedimento de abastecimento',
    'Abastecer apenas nos postos autorizados e guardar o comprovativo.'
  ) IS NOT NULL,
  'A gestão publica uma instrução independente sem criar tarefa no Core'
);
CREATE TEMP TABLE driver_portal_instruction(id uuid);
INSERT INTO driver_portal_instruction(id)
SELECT instruction_id
FROM public.fleet_portal_list_instructions('b1180000-0000-4000-8000-000000000001')
WHERE title='Procedimento de abastecimento';
RESET ROLE;


SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000002',
  'email','fleet-portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  (SELECT count(*)::integer FROM public.fleet_portal_my_contexts()),
  2,
  'A mesma identidade consulta contextos autorizados em duas organizações sem misturar os dados'
);
SELECT is(
  (SELECT count(DISTINCT workspace_id)::integer FROM public.fleet_portal_my_contexts()),
  2,
  'Os contextos externos mantêm a separação por organização'
);
SELECT is(
  (SELECT registration_number FROM public.fleet_portal_my_contexts() LIMIT 1),
  'AA-00-AA',
  'A projecção externa devolve apenas os campos operacionais autorizados da viatura'
);
SELECT is(
  (SELECT count(*)::integer FROM public.fleet_portal_my_tasks()),
  1,
  'O motorista consulta apenas as tarefas publicadas para a sua afectação'
);
SELECT is(
  public.fleet_portal_acknowledge_task((SELECT id FROM driver_portal_task_grant),'Recebido; vou verificar antes da próxima deslocação.'),
  true,
  'O motorista consegue confirmar a recepção da tarefa'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fleet_portal_my_tasks()
    WHERE grant_id=(SELECT id FROM driver_portal_task_grant)
      AND acknowledged_at IS NOT NULL
      AND acknowledgement_note='Recebido; vou verificar antes da próxima deslocação.'
  ),
  'A confirmação e a nota do motorista ficam visíveis no seu histórico'
);
SELECT is(
  (SELECT count(*)::integer FROM public.fleet_portal_my_checklists()),
  2,
  'O motorista consulta apenas os checklists publicados para a sua afectação'
);
SELECT is(
  public.fleet_portal_submit_checklist(
    (SELECT id FROM driver_portal_checklist WHERE kind='submitted'),
    (
      SELECT jsonb_object_agg(x.item->>'id','ok')
      FROM public.fleet_portal_my_checklists() c
      CROSS JOIN LATERAL jsonb_array_elements(c.items) AS x(item)
      WHERE c.checklist_id=(SELECT id FROM driver_portal_checklist WHERE kind='submitted')
    ),
    'Verificação concluída sem anomalias.'
  ),
  true,
  'O motorista submete respostas completas ao checklist'
);
SELECT throws_ok(
  $q$SELECT public.fleet_portal_submit_checklist(
    (SELECT id FROM driver_portal_checklist WHERE kind='pending'),
    jsonb_build_object(
      (SELECT x.item->>'id'
       FROM public.fleet_portal_my_checklists() c
       CROSS JOIN LATERAL jsonb_array_elements(c.items) AS x(item)
       WHERE c.checklist_id=(SELECT id FROM driver_portal_checklist WHERE kind='pending')
       LIMIT 1),
      'null'::jsonb
    ),
    NULL
  )$q$,
  '22023',
  'É necessário responder a todos os itens do checklist',
  'O motorista não consegue submeter uma resposta nula'
);
SELECT is(
  (SELECT count(*)::integer FROM public.fleet_portal_my_instructions()),
  1,
  'O motorista consulta apenas instruções publicadas para a sua afectação'
);
SELECT is(
  public.fleet_portal_acknowledge_instruction(
    (SELECT id FROM driver_portal_instruction),
    'Li e vou cumprir o procedimento.'
  ),
  true,
  'O motorista consegue confirmar a leitura da instrução'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fleet_portal_my_instructions()
    WHERE instruction_id=(SELECT id FROM driver_portal_instruction)
      AND status='acknowledged'
      AND acknowledgement_note='Li e vou cumprir o procedimento.'
  ),
  'A confirmação e a nota do motorista ficam registadas'
);
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000003',
  'email','fleet-portal-other@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  (SELECT count(*)::integer FROM public.fleet_portal_my_instructions()),
  0,
  'Outro utilizador externo não consegue enumerar instruções alheias'
);
SELECT throws_ok(
  $q$SELECT public.fleet_portal_acknowledge_instruction((SELECT id FROM driver_portal_instruction),NULL)$q$,
  '42501',
  'Sem autorização para confirmar esta instrução',
  'Outro utilizador externo não consegue confirmar uma instrução alheia'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000001',
  'email','fleet-portal-owner@example.test',
  'role','authenticated'
)::text,true);
SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fleet_portal_list_published_tasks('b1180000-0000-4000-8000-000000000001')
    WHERE grant_id=(SELECT id FROM driver_portal_task_grant)
      AND acknowledged_at IS NOT NULL
  ),
  'A gestão consegue acompanhar a confirmação de recepção da tarefa'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fleet_portal_list_checklists('b1180000-0000-4000-8000-000000000001')
    WHERE checklist_id=(SELECT id FROM driver_portal_checklist WHERE kind='submitted')
      AND status='completed' AND notes='Verificação concluída sem anomalias.'
  ),
  'A gestão consulta as respostas e o resultado submetido pelo motorista'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fleet_portal_list_instructions('b1180000-0000-4000-8000-000000000001')
    WHERE instruction_id=(SELECT id FROM driver_portal_instruction)
      AND status='acknowledged'
      AND acknowledgement_note='Li e vou cumprir o procedimento.'
  ),
  'A gestão acompanha a confirmação da instrução independente'
);
RESET ROLE;

SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id='b1180000-0000-4000-8000-000000000001'
     AND user_id='a1180000-0000-4000-8000-000000000002'),
  0,
  'O motorista não é adicionado à equipa interna do workspace'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000002',
  'email','fleet-portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  (SELECT count(*)::integer FROM public.fleet_assets
   WHERE workspace_id='b1180000-0000-4000-8000-000000000001'),
  0,
  'O motorista não consegue consultar directamente a tabela interna de activos'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000002',
  'email','fleet-portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT ok(
  to_regclass('private.fleet_driver_portal_incidents') IS NOT NULL
  AND NOT has_table_privilege('authenticated','private.fleet_driver_portal_incidents','SELECT')
  AND to_regclass('private.fleet_driver_portal_task_grants') IS NOT NULL
  AND NOT has_table_privilege('authenticated','private.fleet_driver_portal_task_grants','SELECT')
  AND to_regclass('private.fleet_driver_portal_checklists') IS NOT NULL
  AND NOT has_table_privilege('authenticated','private.fleet_driver_portal_checklists','SELECT')
  AND NOT has_table_privilege('authenticated','private.fleet_driver_portal_checklist_events','SELECT')
  AND to_regclass('private.fleet_driver_portal_instructions') IS NOT NULL
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='private.fleet_driver_portal_instructions'::regclass)
  AND NOT has_table_privilege('authenticated','private.fleet_driver_portal_instructions','SELECT')
  AND to_regclass('private.fleet_driver_portal_instruction_events') IS NOT NULL
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='private.fleet_driver_portal_instruction_events'::regclass)
  AND NOT has_table_privilege('authenticated','private.fleet_driver_portal_instruction_events','SELECT')
  AND NOT has_table_privilege('authenticated','private.fleet_driver_portal_instruction_events','UPDATE')
  AND to_regclass('private.fkt_portal_notifications') IS NOT NULL
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='private.fkt_portal_notifications'::regclass)
  AND NOT has_table_privilege('authenticated','private.fkt_portal_notifications','SELECT'),
  'Ocorrências, tarefas e checklists ficam em tabelas privadas sem leitura directa'
);
INSERT INTO driver_portal_incident(id)
SELECT public.fleet_portal_report_incident(
  'e1180000-0000-4000-8000-000000000001',
  'avaria',
  'Luz de aviso acesa no painel da viatura'
);
SELECT is(
  (SELECT count(*)::integer FROM driver_portal_incident),
  1,
  'O motorista consegue comunicar uma ocorrência na viatura autorizada'
);
SELECT throws_ok(
  $q$SELECT public.fleet_portal_report_incident(
    'e1180000-0000-4000-8000-000000000002',
    'avaria',
    'Tentativa de comunicar sobre outra viatura'
  )$q$,
  '42501',
  'Não tem autorização activa para comunicar sobre esta viatura',
  'O motorista não consegue comunicar ocorrências sobre viaturas de terceiros'
);


SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000001',
  'email','fleet-portal-owner@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  (SELECT count(*)::integer FROM public.fleet_portal_list_incident_details('b1180000-0000-4000-8000-000000000001')),
  1,
  'A gestão consulta os detalhes da ocorrência comunicada'
);
SELECT is(
  public.fleet_portal_update_incident(
    (SELECT id FROM driver_portal_incident),
    'in_review',
    'Recebemos a ocorrência e estamos a analisar.'
  ),
  true,
  'A gestão altera o estado e responde ao motorista'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000002',
  'email','fleet-portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fleet_portal_my_incidents()
    WHERE incident_id=(SELECT id FROM driver_portal_incident)
      AND status='in_review'
      AND manager_response='Recebemos a ocorrência e estamos a analisar.'
  ),
  'O motorista consulta a resposta e o estado actualizado no seu portal'
);
SELECT is(
  (SELECT count(*)::integer FROM public.fleet_portal_my_notifications()),
  5,
  'O motorista recebe notificações de uma tarefa, dois checklists, uma resposta de ocorrência e uma instrução'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fleet_portal_my_notifications()
    WHERE workspace_name='Fleet Portal organization'
      AND vehicle_name='Viatura atribuída'
  ),
  'Cada notificação identifica a organização e a viatura a que pertence'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fleet_portal_my_notifications()
    WHERE source_type='instruction'
      AND source_id=(SELECT id FROM driver_portal_instruction)
  ),
  'A publicação de uma instrução gera uma notificação contextualizada'
);
SELECT is(
  public.fleet_portal_mark_notification_read(
    (SELECT notification_id FROM public.fleet_portal_my_notifications() ORDER BY created_at LIMIT 1)
  ),
  true,
  'O motorista consegue marcar como lida uma notificação do seu contexto autorizado'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fleet_portal_my_notifications()
    WHERE read_at IS NOT NULL
  ),
  'O estado de leitura da notificação fica persistido'
);
RESET ROLE;

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_incident_events
    WHERE incident_id=(SELECT id FROM driver_portal_incident)
      AND event_type='status_changed'
      AND previous_status='received' AND new_status='in_review'
  )
  AND EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_incident_events
    WHERE incident_id=(SELECT id FROM driver_portal_incident)
      AND event_type='manager_responded'
      AND response='Recebemos a ocorrência e estamos a analisar.'
  ),
  'As alterações de estado e respostas ficam registadas no histórico append-only'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000001',
  'email','fleet-portal-owner@example.test',
  'role','authenticated'
)::text,true);
SELECT throws_ok(
  $q$SELECT public.fleet_portal_grant_driver_access(
    'b1180000-0000-4000-8000-000000000001',
    'a1180000-0000-4000-8000-000000000002',
    'c1180000-0000-4000-8000-000000000001',
    'e1180000-0000-4000-8000-000000000002'
  )$q$,
  '23503',
  'Não existe uma afectação activa de motorista a uma viatura válida',
  'O sistema rejeita a associação a uma afectação de outra pessoa'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000001',
  'email','fleet-portal-owner@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  public.fleet_portal_revoke_driver_access((SELECT id FROM driver_portal_grant),'Fim da afectação'),
  true,
  'O Owner consegue revogar o acesso específico do motorista'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000002',
  'email','fleet-portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  (SELECT count(*)::integer FROM public.fleet_portal_my_contexts()),
  1,
  'Revogar a afectação numa organização preserva o contexto autorizado na outra'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000002',
  'email','fleet-portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT throws_ok(
  $q$SELECT public.fleet_portal_report_incident(
    'e1180000-0000-4000-8000-000000000001',
    'avaria',
    'Nova tentativa após revogação de acesso'
  )$q$,
  '42501',
  'Não tem autorização activa para comunicar sobre esta viatura',
  'A revogação bloqueia imediatamente novas ocorrências'
);
RESET ROLE;


SELECT ok(
  EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_events
    WHERE grant_id=(SELECT id FROM driver_portal_grant)
      AND event_type='access_granted'
  )
  AND EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_events
    WHERE grant_id=(SELECT id FROM driver_portal_grant)
      AND event_type='access_revoked'
  ),
  'A concessão e a revogação ficam registadas no histórico append-only'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000001',
  'email','fleet-portal-owner@example.test',
  'role','authenticated'
)::text,true);
SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_portal_list_access_events('b1180000-0000-4000-8000-000000000001')
    WHERE event_type='access_granted' AND email='fleet-portal-driver@example.test'
  )
  AND EXISTS (
    SELECT 1 FROM public.fkt_portal_list_access_events('b1180000-0000-4000-8000-000000000001')
    WHERE event_type='access_revoked' AND email='fleet-portal-driver@example.test'
  ),
  'O histórico administrativo agrega concessão e revogação da viatura ao histórico de convites'
);
RESET ROLE;

SELECT throws_ok(
  $q$UPDATE private.fleet_driver_portal_events SET reason='alterado' WHERE event_type='access_revoked'$q$,
  '42501',
  'O histórico do Portal do Motorista é append-only',
  'O histórico de acesso do motorista não pode ser alterado'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000001',
  'email','fleet-portal-owner@example.test',
  'role','authenticated'
)::text,true);
SELECT ok(
  public.fleet_portal_grant_driver_access(
    'b1180000-0000-4000-8000-000000000001',
    'a1180000-0000-4000-8000-000000000002',
    'c1180000-0000-4000-8000-000000000001',
    'e1180000-0000-4000-8000-000000000001'
  ) IS NOT NULL,
  'O Owner consegue reatribuir explicitamente o acesso após revogação anterior'
);
SELECT is(
  public.revoke_fkt_portal_membership(
    'b1180000-0000-4000-8000-000000000001',
    'a1180000-0000-4000-8000-000000000002',
    'Fim da relação externa'
  ),
  true,
  'A gestão consegue revogar a relação externa completa'
);
RESET ROLE;

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_grants
    WHERE id=(SELECT id FROM driver_portal_grant)
      AND status='revoked'
  )
  AND EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_events
    WHERE grant_id=(SELECT id FROM driver_portal_grant)
      AND event_type='access_revoked'
      AND reason LIKE 'Relação externa revogada:%'
  )
  AND EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_task_grants
    WHERE id=(SELECT id FROM driver_portal_task_grant) AND status='revoked'
  )
  AND EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_task_events
    WHERE grant_id=(SELECT id FROM driver_portal_task_grant)
      AND event_type='revoked'
  )
  AND EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_checklists
    WHERE id=(SELECT id FROM driver_portal_checklist WHERE kind='pending')
      AND status='revoked'
  )
  AND EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_checklist_events
    WHERE checklist_id=(SELECT id FROM driver_portal_checklist WHERE kind='pending')
      AND event_type='revoked'
  )
  AND EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_instructions
    WHERE id=(SELECT id FROM driver_portal_instruction) AND status='revoked'
  )
  AND EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_instruction_events
    WHERE instruction_id=(SELECT id FROM driver_portal_instruction) AND event_type='revoked'
  ),
  'A revogação externa revoga e audita concessões, tarefas, checklists e instruções'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1180000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object(
  'sub','a1180000-0000-4000-8000-000000000002',
  'email','fleet-portal-driver@example.test',
  'role','authenticated'
)::text,true);
SELECT is(
  (SELECT count(*)::integer FROM public.fleet_portal_my_contexts()),
  1,
  'Revogar a relação numa organização não remove o acesso válido noutra organização'
);
SELECT is(
  (SELECT registration_number FROM public.fleet_portal_my_contexts() LIMIT 1),
  'CC-00-CC',
  'Após a revogação, o motorista só mantém a viatura da segunda organização'
);
SELECT is(
  (SELECT count(*)::integer FROM public.fleet_portal_my_notifications()),
  0,
  'As notificações da organização revogada deixam de estar acessíveis sem afectar os outros contextos'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
