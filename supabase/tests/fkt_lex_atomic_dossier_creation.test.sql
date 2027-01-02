CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at) VALUES
 ('a3100000-0000-4000-8000-000000000001','authenticated','authenticated','lex-dossier-atomic@example.test',now(),now()),
 ('a3100000-0000-4000-8000-000000000002','authenticated','authenticated','lex-dossier-inactive@example.test',now(),now());

UPDATE public.fkt_account_approvals
   SET status='approved',reviewed_at=clock_timestamp(),reviewed_by=user_id,
       review_note='Aprovação da fixture de teste'
 WHERE status='pending' AND user_id IN (
   'a3100000-0000-4000-8000-000000000001',
   'a3100000-0000-4000-8000-000000000002'
 );

INSERT INTO public.workspaces (id,user_id,modulo,name) VALUES
 ('b3100000-0000-4000-8000-000000000001','a3100000-0000-4000-8000-000000000001','juridico','Lex atomic active'),
 ('b3100000-0000-4000-8000-000000000002','a3100000-0000-4000-8000-000000000002','juridico','Lex atomic inactive');

INSERT INTO public.workspace_modules
  (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b3100000-0000-4000-8000-000000000001','juridico',true,'a3100000-0000-4000-8000-000000000001');

INSERT INTO public.fkt_global_admin_module_audit
  (workspace_id,module_slug,action,actor_user_id,note)
VALUES
 ('b3100000-0000-4000-8000-000000000001','juridico','activated',
  'a3100000-0000-4000-8000-000000000001','FKT Lex controlled test activation v1 — CI fixture');

SELECT plan(6);

SELECT ok(
  to_regprocedure('public.create_fkt_lex_dossier(uuid,text,text,text,text,jsonb,text,text,uuid,jsonb)') IS NOT NULL,
  'Atomic dossier creation RPC exists'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname='create_fkt_lex_dossier'
      AND NOT p.prosecdef AND p.proconfig @> ARRAY['search_path=""']
  ),
  'Atomic dossier RPC is SECURITY INVOKER with an empty search_path'
);
SELECT ok(
  has_function_privilege('authenticated',
    'public.create_fkt_lex_dossier(uuid,text,text,text,text,jsonb,text,text,uuid,jsonb)','EXECUTE')
  AND NOT has_function_privilege('anon',
    'public.create_fkt_lex_dossier(uuid,text,text,text,text,jsonb,text,text,uuid,jsonb)','EXECUTE'),
  'Atomic dossier RPC is executable only by authenticated users'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a3100000-0000-4000-8000-000000000001","role":"authenticated"}',true);

SELECT lives_ok($test$ DO $$
DECLARE
  _process_id uuid;
  _client_id uuid;
  _entity_id uuid;
BEGIN
  SELECT processo_id, cliente_id, core_entity_id
    INTO _process_id, _client_id, _entity_id
    FROM public.create_fkt_lex_dossier(
      'b3100000-0000-4000-8000-000000000001',
      'Dossier criado com cliente inline', 'civel', 'Tribunal de teste',
      'Cliente Inline', '[]'::jsonb, 'sem_correspondencia', NULL,
      NULL,
      '{"nome":"Cliente Inline","entity_type":"organization","nif":"509123456","contacto":"910000111","email":"inline@example.test"}'::jsonb
    );

  IF _process_id IS NULL OR _client_id IS NULL OR _entity_id IS NULL THEN
    RAISE EXCEPTION 'Atomic create did not return all identifiers';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.juridico_processos
     WHERE id=_process_id AND workspace_id='b3100000-0000-4000-8000-000000000001'
       AND verificacao_conflito_id IS NOT NULL AND titulo='Dossier criado com cliente inline'
  ) THEN RAISE EXCEPTION 'Dossier or conflict review was not persisted'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.juridico_clientes
     WHERE id=_client_id AND workspace_id='b3100000-0000-4000-8000-000000000001'
       AND core_entity_id=_entity_id AND nif='509123456'
  ) OR NOT EXISTS (
    SELECT 1 FROM public.core_entities
     WHERE id=_entity_id AND workspace_id='b3100000-0000-4000-8000-000000000001'
       AND entity_type='organization' AND tax_id='509123456'
  ) THEN RAISE EXCEPTION 'Inline client and Core identity were not persisted together'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.juridico_partes
     WHERE processo_id=_process_id AND workspace_id='b3100000-0000-4000-8000-000000000001'
       AND cliente_id=_client_id AND core_entity_id=_entity_id
       AND tipo='cliente' AND nif='509123456' AND contacto='910000111'
  ) THEN RAISE EXCEPTION 'Created client was not associated as dossier participant'; END IF;
END;
$$ $test$, 'One RPC creates conflict review, Core/Lex client, dossier and participant atomically');

SELECT lives_ok($test$ DO $$
DECLARE
  _existing_client_id uuid;
  _process_id uuid;
  _returned_client_id uuid;
BEGIN
  SELECT cliente_id INTO _existing_client_id
    FROM public.save_fkt_lex_client_entity(
      'b3100000-0000-4000-8000-000000000001',NULL,'person',
      'Cliente Existente',NULL,NULL,'920000000',NULL
    );
  SELECT processo_id, cliente_id
    INTO _process_id, _returned_client_id
    FROM public.create_fkt_lex_dossier(
      'b3100000-0000-4000-8000-000000000001',
      'Dossier com cliente existente', 'laboral', NULL,
      'Cliente Existente', '[]'::jsonb, 'sem_correspondencia', NULL,
      _existing_client_id, NULL
    );
  IF _process_id IS NULL OR _returned_client_id IS DISTINCT FROM _existing_client_id THEN
    RAISE EXCEPTION 'Existing client was not reused';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.juridico_partes
     WHERE processo_id=_process_id AND cliente_id=_existing_client_id AND tipo='cliente'
  ) THEN RAISE EXCEPTION 'Existing client was not linked to dossier'; END IF;
END;
$$ $test$, 'Atomic dossier creation reuses an existing client without duplicating identity');

SELECT throws_ok(
  $test$ SELECT * FROM public.create_fkt_lex_dossier(
    'b3100000-0000-4000-8000-000000000002',
    'Não deve criar dossier', 'civel', NULL, 'Novo cliente',
    '[]'::jsonb, 'sem_correspondencia', NULL, NULL,
    '{"nome":"Não deve criar cliente","entity_type":"person"}'::jsonb
  ) $test$,
  '42501',
  'Inactive Jurídico workspace rejects atomic dossier creation'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.juridico_clientes
     WHERE workspace_id='b3100000-0000-4000-8000-000000000002'
       AND nome='Não deve criar cliente'
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.core_entities
     WHERE workspace_id='b3100000-0000-4000-8000-000000000002'
       AND name='Não deve criar cliente'
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.juridico_processos
     WHERE workspace_id='b3100000-0000-4000-8000-000000000002'
       AND titulo='Não deve criar dossier'
  ),
  'Rejected operation leaves no partial client or dossier records'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
