-- FKT Lex: database invariants for FIRAC record change history.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
INSERT INTO auth.users (id,aud,role,email,created_at,updated_at)
VALUES ('a2940000-0000-4000-8000-000000000001','authenticated','authenticated','lex-history-owner@example.test',now(),now());

UPDATE public.fkt_account_approvals
   SET status='approved',reviewed_at=clock_timestamp(),reviewed_by=user_id,
       review_note='Aprovação da fixture de teste'
 WHERE status='pending' AND user_id='a2940000-0000-4000-8000-000000000001';

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b2940000-0000-4000-8000-000000000001','a2940000-0000-4000-8000-000000000001','juridico','Lex history test');

SELECT set_config('request.jwt.claim.sub','a2940000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a2940000-0000-4000-8000-000000000001","role":"authenticated"}',true);

INSERT INTO public.juridico_conflito_pesquisas
  (id,workspace_id,termo_pesquisa,resultados,decisao,nota_revisao,created_by)
VALUES
 ('c2940000-0000-4000-8000-000000000001','b2940000-0000-4000-8000-000000000001',
  'Histórico de alterações','[]'::jsonb,'sem_correspondencia','Revisão humana da fixture',
  'a2940000-0000-4000-8000-000000000001');

INSERT INTO public.juridico_processos (id,workspace_id,titulo,verificacao_conflito_id)
VALUES
 ('d2940000-0000-4000-8000-000000000001','b2940000-0000-4000-8000-000000000001',
  'Dossier de teste do histórico','c2940000-0000-4000-8000-000000000001');

SELECT plan(7);

SELECT extensions.lives_ok($test$ DO $body$
DECLARE
  _table text;
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.juridico_registo_alteracoes'::regclass) THEN
    RAISE EXCEPTION 'Change history must enforce RLS';
  END IF;

  IF has_table_privilege('anon', 'public.juridico_registo_alteracoes', 'SELECT')
    OR has_table_privilege('authenticated', 'public.juridico_registo_alteracoes', 'INSERT')
    OR has_table_privilege('authenticated', 'public.juridico_registo_alteracoes', 'UPDATE')
    OR has_table_privilege('authenticated', 'public.juridico_registo_alteracoes', 'DELETE')
    OR has_table_privilege('authenticated', 'public.juridico_registo_alteracoes', 'TRUNCATE') THEN
    RAISE EXCEPTION 'Change history grants are not least-privilege';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.juridico_registo_alteracoes', 'SELECT') THEN
    RAISE EXCEPTION 'Authenticated workspace members must be able to read change history';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.juridico_registo_alteracoes'::regclass
      AND tgname = 'juridico_registo_alteracoes_immutable'
      AND tgenabled = 'A'
  ) THEN
    RAISE EXCEPTION 'Change history must be immutable';
  END IF;

  FOREACH _table IN ARRAY ARRAY[
    'juridico_factos','juridico_questoes','juridico_fontes','juridico_aplicacoes'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger
      WHERE tgrelid = format('public.%I', _table)::regclass
        AND tgname = 'fkt_lex_capture_change'
        AND NOT tgisinternal
    ) THEN
      RAISE EXCEPTION 'Missing change capture trigger on public.%', _table;
    END IF;
  END LOOP;
END;
$body$ $test$, 'FKT Lex FIRAC record change history is RLS-protected, immutable and captured');

INSERT INTO public.juridico_factos (id,processo_id,workspace_id,descricao,created_by)
VALUES
 ('e2940000-0000-4000-8000-000000000001','d2940000-0000-4000-8000-000000000001',
  'b2940000-0000-4000-8000-000000000001','Descrição inicial',
  'a2940000-0000-4000-8000-000000000001');

UPDATE public.juridico_factos
   SET descricao='Descrição revista'
 WHERE id='e2940000-0000-4000-8000-000000000001';

DELETE FROM public.juridico_factos
 WHERE id='e2940000-0000-4000-8000-000000000001';

SELECT is(
  (SELECT count(*)::integer FROM public.juridico_registo_alteracoes
   WHERE workspace_id='b2940000-0000-4000-8000-000000000001'
     AND processo_id='d2940000-0000-4000-8000-000000000001'
     AND entidade='facto' AND registo_id='e2940000-0000-4000-8000-000000000001'),
  3,
  'Insert, update and delete each append one history event'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.juridico_registo_alteracoes
    WHERE registo_id='e2940000-0000-4000-8000-000000000001'
      AND operacao='INSERT'
      AND estado_anterior IS NULL
      AND estado_novo->>'descricao'='Descrição inicial'
  ),
  'Insert history stores the new snapshot'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.juridico_registo_alteracoes
    WHERE registo_id='e2940000-0000-4000-8000-000000000001'
      AND operacao='UPDATE'
      AND estado_anterior->>'descricao'='Descrição inicial'
      AND estado_novo->>'descricao'='Descrição revista'
  ),
  'Update history stores both snapshots'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.juridico_registo_alteracoes
    WHERE registo_id='e2940000-0000-4000-8000-000000000001'
      AND operacao='DELETE'
      AND estado_anterior->>'descricao'='Descrição revista'
      AND estado_novo IS NULL
  ),
  'Delete history stores the final previous snapshot'
);

SELECT ok(
  (SELECT count(*)=3 AND bool_and(actor_id='a2940000-0000-4000-8000-000000000001')
   FROM public.juridico_registo_alteracoes
   WHERE registo_id='e2940000-0000-4000-8000-000000000001'),
  'All history events preserve the authenticated actor'
);

SELECT throws_ok(
  $sql$UPDATE public.juridico_registo_alteracoes
      SET estado_novo='{}'::jsonb
    WHERE registo_id='e2940000-0000-4000-8000-000000000001'$sql$,
  'P0001',
  'FKT Lex change history is append-only',
  'History rows cannot be modified after insertion'
);

SELECT * FROM finish();
ROLLBACK;
