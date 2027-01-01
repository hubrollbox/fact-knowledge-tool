-- FKT Lex canonical identity integration: atomic client/Core identity and workspace integrity.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at) VALUES
 ('a2900000-0000-4000-8000-000000000001','authenticated','authenticated','lex-identity-owner@example.test',now(),now()),
 ('a2900000-0000-4000-8000-000000000002','authenticated','authenticated','lex-identity-other-owner@example.test',now(),now());

UPDATE public.fkt_account_approvals
   SET status='approved',reviewed_at=clock_timestamp(),reviewed_by=user_id,
       review_note='Aprovação da fixture de teste'
 WHERE status='pending' AND user_id IN (
   'a2900000-0000-4000-8000-000000000001',
   'a2900000-0000-4000-8000-000000000002'
 );

INSERT INTO public.workspaces (id,user_id,modulo,name) VALUES
 ('b2900000-0000-4000-8000-000000000001','a2900000-0000-4000-8000-000000000001','juridico','Lex identity active'),
 ('b2900000-0000-4000-8000-000000000002','a2900000-0000-4000-8000-000000000002','juridico','Lex identity inactive');

INSERT INTO public.workspace_members (workspace_id,user_id,role) VALUES
 ('b2900000-0000-4000-8000-000000000001','a2900000-0000-4000-8000-000000000001','owner'),
 ('b2900000-0000-4000-8000-000000000002','a2900000-0000-4000-8000-000000000002','owner')
ON CONFLICT (workspace_id,user_id) DO NOTHING;

-- The controlled Lex activation predicate requires both an active module row
-- and its explicit audit marker. The second workspace intentionally remains inactive.
INSERT INTO public.workspace_modules
  (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b2900000-0000-4000-8000-000000000001','juridico',true,'a2900000-0000-4000-8000-000000000001');

INSERT INTO public.fkt_global_admin_module_audit
  (workspace_id,module_slug,action,actor_user_id,note)
VALUES
 ('b2900000-0000-4000-8000-000000000001','juridico','activated',
  'a2900000-0000-4000-8000-000000000001','FKT Lex controlled test activation v1 — CI fixture');

SELECT plan(4);

SELECT extensions.lives_ok($test$ DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.juridico_clientes'::regclass
      AND conname='juridico_clientes_core_entity_workspace_fk'
      AND contype='f'
      AND pg_get_constraintdef(oid) LIKE '%FOREIGN KEY (core_entity_id, workspace_id)%'
  ) THEN RAISE EXCEPTION 'Client Core entity FK must enforce workspace scope'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.juridico_partes'::regclass
      AND conname='juridico_partes_core_entity_workspace_fk'
      AND contype='f'
      AND pg_get_constraintdef(oid) LIKE '%FOREIGN KEY (core_entity_id, workspace_id)%'
  ) THEN RAISE EXCEPTION 'Participant Core entity FK must enforce workspace scope'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname='public' AND indexname='juridico_clientes_workspace_core_entity_unique'
      AND indexdef LIKE '%UNIQUE INDEX%' AND indexdef LIKE '%WHERE (core_entity_id IS NOT NULL)%'
  ) THEN RAISE EXCEPTION 'One Lex client per Core entity/workspace must be enforced'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname='save_fkt_lex_client_entity'
      AND NOT p.prosecdef AND p.proconfig @> ARRAY['search_path=""']
  ) THEN RAISE EXCEPTION 'Client identity RPC must be SECURITY INVOKER with an empty search_path'; END IF;

  IF NOT has_function_privilege('authenticated',
      'public.save_fkt_lex_client_entity(uuid,uuid,text,text,text,text,text,text)','EXECUTE')
     OR has_function_privilege('anon',
      'public.save_fkt_lex_client_entity(uuid,uuid,text,text,text,text,text,text)','EXECUTE') THEN
    RAISE EXCEPTION 'Client identity RPC execute grants are incorrect'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid='public.juridico_partes'::regclass
      AND tgname='juridico_partes_sync_core_entity' AND NOT tgisinternal
  ) THEN RAISE EXCEPTION 'Participant/client identity consistency trigger is missing'; END IF;
END;
$$ $test$, 'Lex identity schema uses composite workspace references and a restricted invoker RPC');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2900000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a2900000-0000-4000-8000-000000000001","role":"authenticated"}',true);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _client_id uuid;
  _entity_id uuid;
  _updated_entity_id uuid;
  _review_id uuid;
  _second_review_id uuid;
  _process_id uuid;
  _second_process_id uuid;
  _parte_id uuid;
  _second_parte_id uuid;
BEGIN
  SELECT cliente_id, core_entity_id INTO _client_id, _entity_id
    FROM public.save_fkt_lex_client_entity(
      'b2900000-0000-4000-8000-000000000001', NULL, 'person',
      'Cliente de teste', '501234567', 'cliente@example.test', '910000000', 'Notas jurídicas'
    );

  IF _client_id IS NULL OR _entity_id IS NULL THEN
    RAISE EXCEPTION 'Atomic client creation returned empty identifiers';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.juridico_clientes
    WHERE id=_client_id AND workspace_id='b2900000-0000-4000-8000-000000000001'
      AND core_entity_id=_entity_id AND nome='Cliente de teste' AND nif='501234567'
  ) OR NOT EXISTS (
    SELECT 1 FROM public.core_entities
    WHERE id=_entity_id AND workspace_id='b2900000-0000-4000-8000-000000000001'
      AND entity_type='person' AND name='Cliente de teste' AND tax_id='501234567'
  ) THEN RAISE EXCEPTION 'Client and canonical Core identity were not created consistently'; END IF;

  SELECT core_entity_id INTO _updated_entity_id
    FROM public.save_fkt_lex_client_entity(
      'b2900000-0000-4000-8000-000000000001', _client_id, 'organization',
      'Cliente actualizado', '509876543', 'novo@example.test', '920000000', 'Nota actualizada'
    );

  IF _updated_entity_id IS DISTINCT FROM _entity_id THEN
    RAISE EXCEPTION 'Updating a client must preserve its Core entity identity'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.core_entities
    WHERE id=_entity_id AND entity_type='organization'
      AND name='Cliente actualizado' AND tax_id='509876543'
      AND email='novo@example.test'
  ) OR NOT EXISTS (
    SELECT 1 FROM public.juridico_clientes
    WHERE id=_client_id AND core_entity_id=_entity_id
      AND nome='Cliente actualizado' AND contacto='920000000'
      AND notas='Nota actualizada'
  ) THEN RAISE EXCEPTION 'Client update did not synchronize canonical and legal fields'; END IF;

  -- A second Lex client cannot create a duplicate fiscal identity. Formatting
  -- differences are normalized, and the failed RPC must leave no partial Core row.
  DECLARE
    _duplicate_rejected boolean := false;
  BEGIN
    BEGIN
      PERFORM * FROM public.save_fkt_lex_client_entity(
        'b2900000-0000-4000-8000-000000000001', NULL, 'organization',
        'Outra ficha com NIF repetido', '509 876 543', NULL, NULL, NULL
      );
    EXCEPTION WHEN unique_violation THEN
      _duplicate_rejected := true;
    END;
    IF NOT _duplicate_rejected THEN
      RAISE EXCEPTION 'Duplicate normalized tax identifier was not rejected';
    END IF;
    IF (SELECT count(*) FROM public.core_entities
         WHERE workspace_id='b2900000-0000-4000-8000-000000000001'
           AND regexp_replace(upper(btrim(COALESCE(tax_id,''))), '[^[:alnum:]]', '', 'g')='509876543') <> 1
    THEN RAISE EXCEPTION 'Duplicate tax identifier left an extra Core entity'; END IF;
  END;

  -- Create a process through the same human conflict-review gate used by the app.
  INSERT INTO public.juridico_conflito_pesquisas
    (workspace_id,termo_pesquisa,resultados,decisao,nota_revisao)
  VALUES
    ('b2900000-0000-4000-8000-000000000001','Interveniente de teste','[]'::jsonb,
     'sem_correspondencia','Revisão humana da fixture')
  RETURNING id INTO _review_id;

  INSERT INTO public.juridico_processos
    (workspace_id,titulo,verificacao_conflito_id)
  VALUES
    ('b2900000-0000-4000-8000-000000000001','Processo de teste da identidade Core',_review_id)
  RETURNING id INTO _process_id;

  INSERT INTO public.juridico_partes
    (processo_id,workspace_id,tipo,nome,core_entity_id)
  VALUES
    (_process_id,'b2900000-0000-4000-8000-000000000001','testemunha',
     'Interveniente associado directamente',_entity_id)
  RETURNING id INTO _parte_id;

  IF NOT EXISTS (
    SELECT 1 FROM public.juridico_partes
    WHERE id=_parte_id AND cliente_id IS NULL AND core_entity_id=_entity_id
  ) THEN RAISE EXCEPTION 'Direct Core association for a participant was not persisted'; END IF;

  -- The same canonical entity must be reusable in a different dossier,
  -- without creating a second Core identity or a cross-dossier participant link.
  INSERT INTO public.juridico_conflito_pesquisas
    (workspace_id,termo_pesquisa,resultados,decisao,nota_revisao)
  VALUES
    ('b2900000-0000-4000-8000-000000000001','Segunda revisão para o mesmo interveniente','[]'::jsonb,
     'sem_correspondencia','Segunda revisão humana da fixture')
  RETURNING id INTO _second_review_id;

  INSERT INTO public.juridico_processos
    (workspace_id,titulo,verificacao_conflito_id)
  VALUES
    ('b2900000-0000-4000-8000-000000000001','Segundo dossier da mesma entidade',_second_review_id)
  RETURNING id INTO _second_process_id;

  INSERT INTO public.juridico_partes
    (processo_id,workspace_id,tipo,nome,core_entity_id)
  VALUES
    (_second_process_id,'b2900000-0000-4000-8000-000000000001','contraparte',
     'A mesma entidade noutro dossier',_entity_id)
  RETURNING id INTO _second_parte_id;

  IF NOT EXISTS (
    SELECT 1
      FROM public.juridico_partes p1
      JOIN public.juridico_partes p2
        ON p1.core_entity_id = p2.core_entity_id
       AND p1.processo_id <> p2.processo_id
     WHERE p1.id = _parte_id
       AND p2.id = _second_parte_id
       AND p1.core_entity_id = _entity_id
  ) THEN RAISE EXCEPTION 'The same Core identity was not reusable across dossiers'; END IF;

  IF (SELECT count(*) FROM public.core_entities
       WHERE workspace_id='b2900000-0000-4000-8000-000000000001'
         AND id=_entity_id) <> 1 THEN
    RAISE EXCEPTION 'Cross-dossier reuse created or resolved to duplicate Core identities';
  END IF;

  UPDATE public.juridico_partes
     SET cliente_id=_client_id
   WHERE id=_parte_id;

  IF NOT EXISTS (
    SELECT 1 FROM public.juridico_partes
    WHERE id=_parte_id AND cliente_id=_client_id AND core_entity_id=_entity_id
  ) THEN RAISE EXCEPTION 'Selecting a Lex client did not preserve its canonical Core identity'; END IF;

  UPDATE public.juridico_partes
     SET cliente_id=NULL, core_entity_id=_entity_id
   WHERE id=_parte_id;

  IF NOT EXISTS (
    SELECT 1 FROM public.juridico_partes
    WHERE id=_parte_id AND cliente_id IS NULL AND core_entity_id=_entity_id
  ) THEN RAISE EXCEPTION 'A participant could not retain a direct Core association without a Lex client'; END IF;
END;
$$ $test$, 'Authenticated Lex owner creates and updates one canonical Core identity atomically');

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _caught boolean := false;
BEGIN
  BEGIN
    PERFORM * FROM public.save_fkt_lex_client_entity(
      'b2900000-0000-4000-8000-000000000002', NULL, 'organization',
      'Não deve persistir', NULL, NULL, NULL, NULL
    );
  EXCEPTION WHEN insufficient_privilege THEN
    _caught := true;
  END;

  IF NOT _caught THEN RAISE EXCEPTION 'Client creation without active Lex entitlement was not rejected'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.core_entities
    WHERE workspace_id='b2900000-0000-4000-8000-000000000002'
      AND name='Não deve persistir'
  ) THEN RAISE EXCEPTION 'Core entity insert was not rolled back after Lex client insert was rejected'; END IF;
END;
$$ $test$, 'Failed Lex extension insert rolls back the preceding Core entity insert');

SELECT ok(
  NOT has_table_privilege('anon','public.juridico_clientes','SELECT')
  AND NOT has_table_privilege('anon','public.juridico_partes','SELECT'),
  'Anonymous role has no access to Lex client or participant data'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
