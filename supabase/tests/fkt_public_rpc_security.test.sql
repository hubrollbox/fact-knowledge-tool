-- Issue #133: security regression checks for exposed RPCs.
-- The reviewed RPCs have explicit execution modes. The server-built report
-- function is SECURITY DEFINER; its legacy compatibility wrapper is INVOKER.
-- Changing either mode requires a separate authorization/RLS review.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(1);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _rpc record;
  _fn regprocedure;
  _is_definer boolean;
BEGIN
  FOR _rpc IN
    SELECT * FROM (VALUES
      ('public.create_application_with_factos(uuid,uuid,uuid,text,text,uuid[])', true),
      ('public.create_juridico_conclusao_version(uuid,uuid,uuid,uuid,text,text)', true),
      ('public.emitir_relatorio_visita(uuid)', true),
      ('public.emitir_relatorio_visita(uuid,jsonb)', false),
      ('public.sincronizar_alertas_obras_acoes()', true),
      ('public.transition_juridico_conclusao(uuid,text,text)', true)
    ) AS expected(signature, security_definer)
  LOOP
    _fn := _rpc.signature::regprocedure;

    SELECT p.prosecdef INTO _is_definer
    FROM pg_proc p
    WHERE p.oid = _fn;

    IF _is_definer IS DISTINCT FROM _rpc.security_definer THEN
      RAISE EXCEPTION 'A RPC % tem SECURITY DEFINER=%; esperado=%',
        _rpc.signature, _is_definer, _rpc.security_definer;
    END IF;

    IF NOT has_function_privilege('authenticated', _fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'authenticated perdeu EXECUTE em %', _rpc.signature;
    END IF;

    -- anon also inherits any EXECUTE grant made to PUBLIC, so this check
    -- detects both direct anon grants and an accidental PUBLIC grant.
    IF has_function_privilege('anon', _fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'anon/PUBLIC mantém EXECUTE em %', _rpc.signature;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_proc p
      WHERE p.oid = _fn
        AND coalesce(p.proconfig, ARRAY[]::text[]) @> ARRAY['search_path=""']
    ) THEN
      RAISE EXCEPTION 'A RPC % não tem search_path vazio', _rpc.signature;
    END IF;
  END LOOP;
END;
$$ $test$, 'Exposed RPCs retain their reviewed execution mode, fixed search_path and least-privilege EXECUTE grants');

SELECT * FROM finish();
ROLLBACK;
