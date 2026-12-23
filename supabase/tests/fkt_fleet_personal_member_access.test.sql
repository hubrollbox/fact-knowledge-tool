-- FKT Fleet personal member access: identity binding and restricted self-service RPCs.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(12);

SELECT has_table('private', 'fleet_member_person_links',
  'Existe a associação privada entre membro e entidade pessoal');
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'private.fleet_member_person_links'::regclass),
  'A tabela de associações tem RLS activo'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'private.fleet_member_person_links', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'private.fleet_member_person_links', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'private.fleet_member_person_links', 'UPDATE'),
  'Clientes não acedem directamente à tabela privada'
);
SELECT has_function('public', 'fkt_fleet_set_member_person', ARRAY['uuid','uuid','uuid'],
  'Existe RPC de associação gerida pelo Owner');
SELECT has_function('public', 'fkt_fleet_my_assigned_vehicles', ARRAY['uuid'],
  'Existe RPC de consulta pessoal de viaturas');
SELECT ok(
  has_function_privilege('authenticated', 'public.fkt_fleet_set_member_person(uuid,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_fleet_set_member_person(uuid,uuid,uuid)', 'EXECUTE'),
  'Só utilizadores autenticados podem chamar a RPC de associação'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.fkt_fleet_my_assigned_vehicles(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_fleet_my_assigned_vehicles(uuid)', 'EXECUTE'),
  'Só utilizadores autenticados podem chamar a RPC de consulta pessoal'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'public.fkt_fleet_set_member_person(uuid,uuid,uuid)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid = 'public.fkt_fleet_my_assigned_vehicles(uuid)'::regprocedure),
  'As RPCs usam execução SECURITY DEFINER com autorização explícita'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'private.fleet_member_person_links'::regclass
      AND contype = 'p'
  ),
  'Cada membro tem no máximo uma entidade pessoal por workspace'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'private.fleet_member_person_links'::regclass
      AND pg_get_constraintdef(oid) LIKE 'UNIQUE (workspace_id, person_entity_id)%'
  ),
  'Uma entidade pessoal não pode ser atribuída a dois membros no mesmo workspace'
);
SELECT ok(
  pg_get_functiondef('public.fkt_fleet_set_member_person(uuid,uuid,uuid)'::regprocedure)
    LIKE '%workspace_is_owner%'
  AND pg_get_functiondef('public.fkt_fleet_set_member_person(uuid,uuid,uuid)'::regprocedure)
    LIKE '%entity_type = ''person''%',
  'A associação exige Owner e entidade do tipo pessoa'
);
SELECT ok(
  pg_get_functiondef('public.fkt_fleet_my_assigned_vehicles(uuid)'::regprocedure)
    LIKE '%link.user_id = auth.uid()%'
  AND pg_get_functiondef('public.fkt_fleet_my_assigned_vehicles(uuid)'::regprocedure)
    LIKE '%fa.status = ''active''%',
  'A consulta filtra pelo próprio utilizador e por afectações activas'
);

SELECT * FROM finish();
