-- FKT Vet puppy growth, append-only audit and atomic conversion.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id, aud, role, email, created_at, updated_at)
VALUES ('a9000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'fkt-vet-puppy-flow@example.test', now(), now())
ON CONFLICT (id) DO NOTHING;
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES ('b9000000-0000-4000-8000-000000000001', 'a9000000-0000-4000-8000-000000000001', 'canil', 'FKT Vet puppy flow')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b9000000-0000-4000-8000-000000000001','canil',true);

SELECT plan(1);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a9000000-0000-4000-8000-000000000001', true);

SELECT lives_ok($test$
DO $do$
DECLARE
  _puppy_id uuid := 'c9000000-0000-4000-8000-000000000001';
  _litter_id uuid := 'c9000000-0000-4000-8000-000000000001';
  _animal_id uuid;
  _repeat_animal_id uuid;
  _count integer;
BEGIN
  INSERT INTO public.canil_ninhadas (id, workspace_id, data_parto, numero_cachorros, numero_sobreviventes)
  VALUES (_litter_id, 'b9000000-0000-4000-8000-000000000001', current_date, 1, 1);

  INSERT INTO public.canil_cachorros
    (id, ninhada_id, workspace_id, sexo, identificador_provisorio, observacoes)
  VALUES
    (_puppy_id, _litter_id, 'b9000000-0000-4000-8000-000000000001', 'macho', 'Ninhada-A-01', 'Registo inicial');

  SELECT count(*) INTO _count
    FROM public.canil_cachorro_historico
   WHERE cachorro_id = _puppy_id AND evento = 'created';
  IF _count <> 1 THEN RAISE EXCEPTION 'Puppy creation was not recorded in audit history'; END IF;

  UPDATE public.canil_cachorros SET estado = 'reservado' WHERE id = _puppy_id;
  SELECT count(*) INTO _count
    FROM public.canil_cachorro_historico
   WHERE cachorro_id = _puppy_id;
  IF _count <> 2 THEN RAISE EXCEPTION 'Puppy state update was not recorded in audit history'; END IF;

  INSERT INTO public.canil_cachorro_pesagens
    (workspace_id, cachorro_id, data_registo, peso_gramas, observacoes)
  VALUES
    ('b9000000-0000-4000-8000-000000000001', _puppy_id, current_date, 1250, 'Peso de controlo');

  SELECT count(*) INTO _count
    FROM public.canil_cachorro_pesagens
   WHERE cachorro_id = _puppy_id AND peso_gramas = 1250;
  IF _count <> 1 THEN RAISE EXCEPTION 'Puppy weight record was not stored'; END IF;

  _animal_id := public.canil_converter_cachorro_em_animal(_puppy_id, 'Animal convertido');
  _repeat_animal_id := public.canil_converter_cachorro_em_animal(_puppy_id, 'Nome ignorado');

  IF _animal_id IS NULL OR _animal_id <> _repeat_animal_id THEN
    RAISE EXCEPTION 'Repeated conversion did not return the same animal identity';
  END IF;

  SELECT count(*) INTO _count
    FROM public.canil_animais
   WHERE id = _animal_id AND workspace_id = 'b9000000-0000-4000-8000-000000000001';
  IF _count <> 1 THEN RAISE EXCEPTION 'Converted animal record was not created'; END IF;

  SELECT count(*) INTO _count
    FROM public.canil_cachorros
   WHERE id = _puppy_id AND animal_id = _animal_id;
  IF _count <> 1 THEN RAISE EXCEPTION 'Puppy-to-animal identity link was not preserved'; END IF;

  UPDATE public.canil_cachorros SET estado = 'obito' WHERE id = _puppy_id;
  BEGIN
    UPDATE public.canil_cachorros SET estado = 'disponivel' WHERE id = _puppy_id;
    RAISE EXCEPTION 'Terminal puppy state transition unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$do$;
$test$, 'puppy history, weight records, validated state transitions and atomic conversion work');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
