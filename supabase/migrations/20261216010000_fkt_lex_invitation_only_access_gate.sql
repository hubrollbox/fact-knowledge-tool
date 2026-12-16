-- Keep FKT Lex in invitation-only evaluation mode until functional and security validation is formally completed.
-- Public maturity remains sourced from application publicStatus; this migration enforces the backend access boundary.
BEGIN;

CREATE OR REPLACE FUNCTION private.workspace_module_is_active(
  _workspace_id uuid,
  _module_slug text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT CASE
    WHEN _module_slug = 'juridico' THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.workspace_modules wm
      WHERE wm.workspace_id = _workspace_id
        AND wm.module_slug = _module_slug
        AND wm.is_active IS TRUE
    )
  END;
$function$;
REVOKE ALL ON FUNCTION private.workspace_module_is_active(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_module_is_active(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION private.fkt_global_admin_activate_module(
  _workspace_id uuid,
  _module_slug text,
  _note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := auth.uid();
  _was_active boolean := false;
BEGIN
  IF _actor IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global' USING ERRCODE = '42501';
  END IF;
  IF _module_slug IS NULL OR _module_slug NOT IN ('obras', 'inspect', 'perito', 'juridico', 'canil', 'compliance') THEN
    RAISE EXCEPTION 'Módulo não disponível para activação de piloto' USING ERRCODE = '22023';
  END IF;
  IF _module_slug = 'juridico' THEN
    RAISE EXCEPTION 'O FKT Lex permanece em avaliação por convite. A activação está bloqueada até à aprovação formal dos testes funcionais e de segurança.' USING ERRCODE = '55000';
  END IF;
  PERFORM 1 FROM public.workspaces w WHERE w.id = _workspace_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace inexistente' USING ERRCODE = 'P0002';
  END IF;
  SELECT wm.is_active INTO _was_active
  FROM public.workspace_modules wm
  WHERE wm.workspace_id = _workspace_id AND wm.module_slug = _module_slug
  FOR UPDATE;
  IF COALESCE(_was_active, false) THEN
    RAISE EXCEPTION 'O módulo já está activo neste workspace' USING ERRCODE = '23505';
  END IF;
  INSERT INTO public.workspace_modules (workspace_id, module_slug, is_active, activated_at, activated_by)
  VALUES (_workspace_id, _module_slug, true, clock_timestamp(), _actor)
  ON CONFLICT (workspace_id, module_slug) DO UPDATE SET
    is_active = true, activated_at = clock_timestamp(),
    activated_by = EXCLUDED.activated_by, updated_at = clock_timestamp();
  INSERT INTO public.workspace_module_onboarding
    (workspace_id, module_slug, status, current_step, started_at, updated_at)
  VALUES (_workspace_id, _module_slug, 'in_progress', 'first_record', clock_timestamp(), clock_timestamp())
  ON CONFLICT (workspace_id, module_slug) DO NOTHING;
  INSERT INTO public.fkt_global_admin_module_audit
    (workspace_id, module_slug, action, actor_user_id, note)
  VALUES (_workspace_id, _module_slug, 'activated', _actor, NULLIF(btrim(_note), ''));
END;
$function$;
REVOKE ALL ON FUNCTION private.fkt_global_admin_activate_module(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.fkt_global_admin_activate_module(uuid, text, text) TO authenticated;


-- Existing historical activation rows must not prevent an Owner from requesting
-- an evaluation. They remain non-entitled because the central predicate above
-- always denies Lex.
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
  IF _module_slug <> 'juridico' AND EXISTS (
    SELECT 1
    FROM public.workspace_modules wm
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
  _effective_note text := NULLIF(btrim(_review_note), '');
BEGIN
  IF _actor IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global' USING ERRCODE = '42501';
  END IF;
  IF _decision NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'Decisão inválida' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO _request
  FROM public.workspace_module_activation_requests
  WHERE id = _request_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido inexistente' USING ERRCODE = 'P0002';
  END IF;
  IF _request.status <> 'pending' THEN
    RAISE EXCEPTION 'O pedido já foi tratado' USING ERRCODE = '23505';
  END IF;

  IF _decision = 'approve' AND _request.module_slug <> 'juridico' THEN
    PERFORM private.fkt_global_admin_activate_module(_request.workspace_id, _request.module_slug, _effective_note);
  ELSIF _decision = 'approve' AND _request.module_slug = 'juridico' THEN
    _effective_note := concat_ws(' — ',
      'Avaliação de elegibilidade aprovada; o FKT Lex NÃO foi activado e não foi concedido acesso.',
      _effective_note
    );
  END IF;

  UPDATE public.workspace_module_activation_requests
  SET status = CASE WHEN _decision = 'approve' THEN 'approved' ELSE 'rejected' END,
      reviewed_by = _actor,
      reviewed_at = clock_timestamp(),
      review_note = _effective_note,
      updated_at = clock_timestamp()
  WHERE id = _request_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_global_admin_process_module_activation_request(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_process_module_activation_request(uuid, text, text) TO authenticated;

-- Correct the already-published FAQ: approval is evaluation-only, not an activation or entitlement.
UPDATE public.fkt_support_faq
SET answer = 'O FKT Lex está em avaliação por convite. O Owner pode solicitar uma avaliação de elegibilidade por workspace. A aprovação dessa avaliação não activa o módulo nem concede acesso. Qualquer utilização futura dependerá de convite e autorização específicos, após validação funcional e de segurança.'
WHERE module = 'lex'
  AND question IN ('O FKT Lex já pode ser utilizado?', 'Já está disponível?');

UPDATE public.fkt_support_faq
SET answer = 'O âmbito funcional descrito representa as áreas previstas para o FKT Lex. A apresentação de funcionalidades não confirma que os percursos estejam disponíveis ou validados para utilização. O acesso permanece bloqueado enquanto decorrer a avaliação por convite.'
WHERE module = 'lex'
  AND question IN ('Que âmbito está previsto no FKT Lex?', 'O que inclui o MVP do FKT Lex?');

COMMIT;
