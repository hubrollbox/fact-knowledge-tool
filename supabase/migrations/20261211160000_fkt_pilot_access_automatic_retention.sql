-- Enforce the approved 12-month retention period for public pilot-access requests.
-- The cutoff is derived from last_contact_at, initially created_at and refreshed
-- only by the explicit "Registar contacto" action.
CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE TABLE IF NOT EXISTS private.pilot_access_retention_runs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ran_at timestamptz NOT NULL DEFAULT now(),
  deleted_count integer NOT NULL CHECK (deleted_count >= 0)
);
REVOKE ALL ON TABLE private.pilot_access_retention_runs FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.eliminar_pedidos_piloto_expirados()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_deleted integer := 0;
BEGIN
  DELETE FROM public.pilot_access_requests WHERE retention_due_at <= now();
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  INSERT INTO private.pilot_access_retention_runs (deleted_count) VALUES (v_deleted);
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION private.eliminar_pedidos_piloto_expirados() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.eliminar_pedidos_piloto_expirados() TO postgres, service_role;
COMMENT ON FUNCTION private.eliminar_pedidos_piloto_expirados() IS
  'Elimina pedidos de acesso ao piloto cujo prazo de 12 meses após o último contacto terminou; regista apenas a data da execução e a quantidade eliminada.';

DO $$
DECLARE v_job_id bigint;
BEGIN
  SELECT jobid INTO v_job_id FROM cron.job WHERE jobname = 'fkt-pilot-access-retention-daily';
  IF v_job_id IS NOT NULL THEN PERFORM cron.unschedule(v_job_id); END IF;
  PERFORM cron.schedule(
    'fkt-pilot-access-retention-daily',
    '17 3 * * *',
    $job$SELECT private.eliminar_pedidos_piloto_expirados();$job$
  );
END;
$$;
