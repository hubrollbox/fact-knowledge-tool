-- FKT Core V1: workspace requests for technically activatable modules.
BEGIN;

CREATE TABLE public.workspace_module_activation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  module_slug text NOT NULL CHECK (module_slug IN ('obras', 'inspect', 'perito', 'juridico', 'canil')),
  requested_by uuid NOT NULL REFERENCES auth.users(id),
  request_note text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT workspace_module_activation_requests_review_state
    CHECK (
      (status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL)
      OR
      (status IN ('approved', 'rejected') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
    ),
  CONSTRAINT workspace_module_activation_requests_note_length
    CHECK (request_note IS NULL OR char_length(request_note) <= 1000),
  CONSTRAINT workspace_module_activation_requests_review_note_length
    CHECK (review_note IS NULL OR char_length(review_note) <= 1000)
);

CREATE INDEX workspace_module_activation_requests_admin_idx
  ON public.workspace_module_activation_requests (status, created_at DESC);
CREATE INDEX workspace_module_activation_requests_workspace_idx
  ON public.workspace_module_activation_requests (workspace_id, created_at DESC);
CREATE UNIQUE INDEX workspace_module_activation_requests_one_pending
  ON public.workspace_module_activation_requests (workspace_id, module_slug)
  WHERE status = 'pending';

ALTER TABLE public.workspace_module_activation_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workspace_module_activation_requests FROM PUBLIC, anon;
GRANT SELECT ON public.workspace_module_activation_requests TO authenticated;

CREATE POLICY workspace_module_activation_requests_select_workspace
  ON public.workspace_module_activation_requests
  FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));

CREATE OR REPLACE FUNCTION public.fkt_request_module_activation(
  _workspace_id uuid,
  _module_slug text,
  _request_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := auth.uid();
  _request_id uuid;
BEGIN
  IF _actor IS NULL OR NOT private.workspace_is_owner(_workspace_id) THEN
    RAISE EXCEPTION 'Apenas o proprietário do workspace pode pedir a activação de módulos'
      USING ERRCODE = '42501';
  END IF;
  IF _module_slug IS NULL OR _module_slug NOT IN ('obras', 'inspect', 'perito', 'juridico', 'canil') THEN
    RAISE EXCEPTION 'Módulo não disponível para pedido de activação'
      USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.workspace_modules wm
    WHERE wm.workspace_id = _workspace_id
      AND wm.module_slug = _module_slug
      AND wm.is_active
  ) THEN
    RAISE EXCEPTION 'O módulo já está activo neste workspace'
      USING ERRCODE = '23505';
  END IF;
  INSERT INTO public.workspace_module_activation_requests (
    workspace_id, module_slug, requested_by, request_note
  ) VALUES (
    _workspace_id, _module_slug, _actor, NULLIF(btrim(_request_note), '')
  )
  RETURNING id INTO _request_id;
  RETURN _request_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_request_module_activation(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_request_module_activation(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_module_activation_requests()
RETURNS TABLE (
  request_id uuid,
  workspace_id uuid,
  workspace_name text,
  owner_email text,
  module_slug text,
  requested_by_email text,
  request_note text,
  status text,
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
  SELECT
    r.id, r.workspace_id, w.name, owner_user.email::text,
    r.module_slug, requester.email::text, r.request_note, r.status, r.created_at
  FROM public.workspace_module_activation_requests r
  JOIN public.workspaces w ON w.id = r.workspace_id
  LEFT JOIN auth.users owner_user ON owner_user.id = w.user_id
  LEFT JOIN auth.users requester ON requester.id = r.requested_by
  WHERE r.status = 'pending'
  ORDER BY r.created_at ASC;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_global_admin_module_activation_requests() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_module_activation_requests() TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_process_module_activation_request(
  _request_id uuid,
  _decision text,
  _review_note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := auth.uid();
  _request public.workspace_module_activation_requests%ROWTYPE;
BEGIN
  IF _actor IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global'
      USING ERRCODE = '42501';
  END IF;
  IF _decision NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'Decisão inválida'
      USING ERRCODE = '22023';
  END IF;
  SELECT * INTO _request
  FROM public.workspace_module_activation_requests
  WHERE id = _request_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido inexistente' USING ERRCODE = 'P0002';
  END IF;
  IF _request.status <> 'pending' THEN
    RAISE EXCEPTION 'O pedido já foi tratado'
      USING ERRCODE = '23505';
  END IF;

  IF _decision = 'approve' THEN
    PERFORM private.fkt_global_admin_activate_module(
      _request.workspace_id, _request.module_slug, _review_note
    );
  END IF;

  UPDATE public.workspace_module_activation_requests
  SET status = CASE WHEN _decision = 'approve' THEN 'approved' ELSE 'rejected' END,
      reviewed_by = _actor,
      reviewed_at = clock_timestamp(),
      review_note = NULLIF(btrim(_review_note), ''),
      updated_at = clock_timestamp()
  WHERE id = _request_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_global_admin_process_module_activation_request(uuid, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_process_module_activation_request(uuid, text, text)
  TO authenticated;

COMMIT;
