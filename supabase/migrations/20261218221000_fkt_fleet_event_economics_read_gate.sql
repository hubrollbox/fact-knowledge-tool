BEGIN;

-- Economic values are no longer readable directly from the operational event table.
REVOKE SELECT ON TABLE public.fleet_events FROM authenticated;
GRANT SELECT (
  id, workspace_id, asset_id, event_type, title, description,
  occurred_at, odometer_reading, created_by, created_at
) ON TABLE public.fleet_events TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_fleet_event_economics(_workspace_id uuid)
RETURNS TABLE(event_id uuid, amount numeric, currency char(3))
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $function$
  SELECT e.id, e.amount, e.currency
  FROM public.fleet_events e
  WHERE e.workspace_id = _workspace_id
    AND private.fleet_has_capability(_workspace_id,'view_fleet')
    AND private.fleet_has_capability(_workspace_id,'view_economics');
$function$;

REVOKE ALL ON FUNCTION public.fkt_fleet_event_economics(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_event_economics(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.fleet_event_economics_write_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $function$
BEGIN
  IF NEW.amount IS NOT NULL
    AND NOT private.fleet_has_capability(NEW.workspace_id,'view_economics') THEN
    RAISE EXCEPTION 'Sem permissão para registar dados económicos Fleet'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS fleet_events_economics_write_guard ON public.fleet_events;
CREATE TRIGGER fleet_events_economics_write_guard
  BEFORE INSERT OR UPDATE OF amount, currency ON public.fleet_events
  FOR EACH ROW EXECUTE FUNCTION private.fleet_event_economics_write_guard();

COMMIT;
