-- Issue #603: expose a single, sanitised Global Admin audit timeline.
BEGIN;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_audit_timeline()
RETURNS TABLE (
  event_id text,
  actor_email text,
  action text,
  entity_type text,
  entity_label text,
  workspace_id uuid,
  note text,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT events.event_id, events.actor_email, events.action,
         events.entity_type, events.entity_label, events.workspace_id,
         events.note, events.created_at
  FROM (
    SELECT
      'account:' || a.id::text AS event_id,
      a.actor_email,
      a.action,
      'account'::text AS entity_type,
      a.target_email AS entity_label,
      NULL::uuid AS workspace_id,
      a.note,
      a.created_at
    FROM public.fkt_account_approval_audit a

    UNION ALL

    SELECT
      'global-admin:' || a.id::text,
      COALESCE(actor.email::text, 'Conta indisponível'),
      a.action,
      'global_admin',
      a.target_email,
      NULL::uuid,
      a.note,
      a.created_at
    FROM public.fkt_global_admin_audit a
    LEFT JOIN auth.users actor ON actor.id = a.actor_user_id

    UNION ALL

    SELECT
      'workspace:' || a.id::text,
      COALESCE(actor.email::text, 'Conta indisponível'),
      a.operation,
      'workspace_operation',
      a.table_name,
      a.workspace_id,
      NULL::text,
      a.created_at
    FROM private.fkt_global_admin_workspace_audit a
    LEFT JOIN auth.users actor ON actor.id = a.actor_user_id

    UNION ALL

    SELECT
      'module:' || a.id::text,
      COALESCE(actor.email::text, 'Conta indisponível'),
      a.action,
      'module',
      a.module_slug,
      a.workspace_id,
      a.note,
      a.created_at
    FROM public.fkt_global_admin_module_audit a
    LEFT JOIN auth.users actor ON actor.id = a.actor_user_id

    UNION ALL

    SELECT
    UNION ALL

    SELECT
      'module-request:' || r.request_id::text,
      COALESCE(r.reviewed_by_email, r.requested_by_email, 'Conta indisponível'),
      r.status,
      'module_request',
      COALESCE(r.workspace_name, 'Workspace') || ' · ' || r.module_slug,
      r.workspace_id,
      COALESCE(r.review_note, r.request_note),
      COALESCE(r.reviewed_at, r.created_at)
    FROM public.fkt_global_admin_module_activation_history() r

    UNION ALL

    SELECT
      'core-trial:' || a.id::text,
      COALESCE(actor.email::text, 'Conta indisponível'),
      'core_trial_extended',
      'core_trial',
      w.name,
      a.workspace_id,
      a.note,
      a.created_at
    FROM private.workspace_core_trial_audit a
    LEFT JOIN auth.users actor ON actor.id = a.actor_user_id
    LEFT JOIN public.workspaces w ON w.id = a.workspace_id

    UNION ALL

    SELECT
      'vat:' || a.id::text,
      a.actor_email,
      a.action,
      'vat_rate',
      a.taxa_id::text,
      NULL::uuid,
      NULL::text,
      a.created_at
    FROM public.obras_taxas_iva_audit a
  ) AS events
  ORDER BY events.created_at DESC
  LIMIT 100;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_global_admin_audit_timeline() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_audit_timeline() TO authenticated;

COMMENT ON FUNCTION public.fkt_global_admin_audit_timeline() IS
  'Linha temporal unificada de auditorias administrativas. Apenas Administrador Global; devolve metadados sanitizados e nunca snapshots old_data/new_data ou segredos.';

COMMIT;
