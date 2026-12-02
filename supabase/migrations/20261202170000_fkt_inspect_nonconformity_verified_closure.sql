-- FKT Inspect: close an NC only after documented origin, evidence and effective actions.
-- Local/CI only. Do not apply to the remote Supabase project without explicit approval.

CREATE OR REPLACE FUNCTION private.inspect_close_nonconformity(
  _nonconformity_id uuid,
  _closure_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _nc public.inspect_nonconformities%ROWTYPE;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
  END IF;
  IF length(btrim(coalesce(_closure_reason,''))) NOT BETWEEN 3 AND 2000 THEN
    RAISE EXCEPTION 'A justificação de encerramento é obrigatória'
      USING ERRCODE='22023';
  END IF;

  SELECT * INTO _nc
  FROM public.inspect_nonconformities n
  WHERE n.id=_nonconformity_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Não conformidade inexistente' USING ERRCODE='P0002';
  END IF;

  IF NOT private.inspect_has_active_establishment_role(
    _nc.inspect_organisation_id,_nc.establishment_id,
    ARRAY['manager','haccp_responsible']::text[]
  ) THEN
    RAISE EXCEPTION 'Só manager/responsável HACCP pode encerrar a NC'
      USING ERRCODE='42501';
  END IF;

  IF _nc.status NOT IN ('awaiting_verification','reopened') THEN
    RAISE EXCEPTION 'A NC só pode ser encerrada após execução e verificação das acções'
      USING ERRCODE='check_violation';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.inspect_nonconformity_sources s
    WHERE s.nonconformity_id=_nc.id
      AND s.inspect_organisation_id=_nc.inspect_organisation_id
      AND s.establishment_id=_nc.establishment_id
  ) THEN
    RAISE EXCEPTION 'A NC tem de manter uma origem tipada'
      USING ERRCODE='check_violation';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.inspect_nonconformity_evidence e
    WHERE e.nonconformity_id=_nc.id
      AND e.inspect_organisation_id=_nc.inspect_organisation_id
      AND e.establishment_id=_nc.establishment_id
  ) THEN
    RAISE EXCEPTION 'A NC tem de manter evidência ligada à origem'
      USING ERRCODE='check_violation';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.inspect_nonconformity_actions a
    WHERE a.nonconformity_id=_nc.id
      AND a.inspect_organisation_id=_nc.inspect_organisation_id
      AND a.establishment_id=_nc.establishment_id
      AND a.action_type IN ('corrective','preventive')
      AND a.status='completed'
      AND EXISTS (
        SELECT 1
        FROM public.inspect_nonconformity_verifications v
        WHERE v.action_id=a.id
          AND v.outcome='effective'
          AND v.id=(
            SELECT v2.id
            FROM public.inspect_nonconformity_verifications v2
            WHERE v2.action_id=a.id
            ORDER BY v2.verified_at DESC,v2.id DESC
            LIMIT 1
          )
      )
  ) THEN
    RAISE EXCEPTION 'É necessária pelo menos uma acção correctiva/preventiva com eficácia verificada'
      USING ERRCODE='check_violation';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.inspect_nonconformity_actions a
    WHERE a.nonconformity_id=_nc.id
      AND a.inspect_organisation_id=_nc.inspect_organisation_id
      AND a.establishment_id=_nc.establishment_id
      AND a.status NOT IN ('completed','cancelled')
  ) THEN
    RAISE EXCEPTION 'Existem acções por concluir'
      USING ERRCODE='check_violation';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.inspect_nonconformity_actions a
    WHERE a.nonconformity_id=_nc.id
      AND a.inspect_organisation_id=_nc.inspect_organisation_id
      AND a.establishment_id=_nc.establishment_id
      AND a.status='completed'
      AND NOT EXISTS (
        SELECT 1
        FROM public.inspect_nonconformity_verifications v
        WHERE v.action_id=a.id
          AND v.outcome='effective'
          AND v.id=(
            SELECT v2.id
            FROM public.inspect_nonconformity_verifications v2
            WHERE v2.action_id=a.id
            ORDER BY v2.verified_at DESC,v2.id DESC
            LIMIT 1
          )
      )
  ) THEN
    RAISE EXCEPTION 'Todas as acções concluídas têm de ter eficácia actualmente verificada'
      USING ERRCODE='check_violation';
  END IF;

  UPDATE public.inspect_nonconformities
  SET status='closed',
      closed_at=clock_timestamp(),
      closure_reason=btrim(_closure_reason)
  WHERE id=_nc.id
    AND inspect_organisation_id=_nc.inspect_organisation_id
    AND establishment_id=_nc.establishment_id;

  RETURN _nc.id;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_close_nonconformity(uuid,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_close_nonconformity(uuid,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_close_nonconformity(
  _nonconformity_id uuid,
  _closure_reason text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_close_nonconformity(_nonconformity_id,_closure_reason);
$function$;
REVOKE ALL ON FUNCTION public.inspect_close_nonconformity(uuid,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_close_nonconformity(uuid,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION private.inspect_guard_nonconformity_status_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.inspect_nonconformity_events(
      inspect_organisation_id,establishment_id,nonconformity_id,
      event_type,from_status,to_status,payload,actor_id
    ) VALUES(
      NEW.inspect_organisation_id,NEW.establishment_id,NEW.id,
      CASE WHEN NEW.status='reopened' THEN 'reopened' ELSE 'status_changed' END,
      OLD.status,NEW.status,
      jsonb_build_object(
        'closure_reason',NEW.closure_reason,
        'closed_at',NEW.closed_at
      ),
      (SELECT auth.uid())
    );
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_nonconformity_status_event()
  FROM PUBLIC,anon,authenticated;

COMMENT ON FUNCTION public.inspect_close_nonconformity(uuid,text) IS
  'Encerra uma NC apenas com origem/evidência ligadas, acção correctiva/preventiva concluída e eficácia mais recente verificada como efectiva.';
