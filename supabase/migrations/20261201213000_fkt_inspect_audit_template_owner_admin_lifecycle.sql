-- FKT Inspect: owner/admin-only template management and immutable editorial lifecycle.
-- Extends the existing 20261201190000 schema; does not recreate its tables.
-- Local/CI only. Do not apply remotely without explicit approval.

ALTER TABLE public.inspect_audit_template_versions
  ADD COLUMN IF NOT EXISTS snapshot jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.inspect_audit_template_versions
  DROP CONSTRAINT IF EXISTS inspect_audit_template_versions_publication_check;
ALTER TABLE public.inspect_audit_template_versions
  ADD CONSTRAINT inspect_audit_template_versions_publication_check CHECK (
    (
      status IN ('published','retired')
      AND published_at IS NOT NULL
      AND published_by IS NOT NULL
      AND content_hash IS NOT NULL
      AND snapshot <> '{}'::jsonb
    )
    OR
    (
      status IN ('draft','in_review')
      AND published_at IS NULL
      AND published_by IS NULL
      AND content_hash IS NULL
      AND snapshot = '{}'::jsonb
    )
  );

CREATE TABLE public.inspect_audit_template_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  template_id uuid NOT NULL,
  template_version_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN (
    'created','submitted_for_review','returned_to_draft','published','retired'
  )),
  from_status text NULL,
  to_status text NOT NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  note text NULL,
  content_hash text NULL CHECK (content_hash IS NULL OR content_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_audit_template_events_template_org_fk
    FOREIGN KEY (template_id,inspect_organisation_id)
    REFERENCES public.inspect_audit_templates(id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_template_events_version_fk
    FOREIGN KEY (template_version_id,inspect_organisation_id)
    REFERENCES public.inspect_audit_template_versions(id,inspect_organisation_id)
    ON DELETE RESTRICT
);

CREATE INDEX inspect_audit_template_events_version_history_idx
  ON public.inspect_audit_template_events(template_version_id,created_at DESC);
CREATE INDEX inspect_audit_template_events_template_idx
  ON public.inspect_audit_template_events(template_id,created_at DESC);

ALTER TABLE public.inspect_audit_template_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.inspect_audit_template_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.inspect_audit_template_events TO authenticated;

CREATE POLICY inspect_audit_template_events_select
  ON public.inspect_audit_template_events
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM public.inspect_organisations io
    WHERE io.id = inspect_organisation_id
      AND private.workspace_can_read(io.workspace_id)
  ));

-- Templates belong to the organisation/workspace. Do not require a
-- per-establishment Inspect membership to manage an organisation-level model.
CREATE OR REPLACE FUNCTION private.inspect_can_manage_audit_templates(_organisation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      JOIN public.workspaces w ON w.id = io.workspace_id
      WHERE io.id = _organisation_id
        AND io.status = 'active'
        AND private.workspace_role_for_current_user(w.id) IN ('owner','admin')
        AND (
          EXISTS (
            SELECT 1 FROM public.workspace_modules wm
            WHERE wm.workspace_id = w.id
              AND wm.module_slug = 'inspect'
              AND wm.is_active = true
          )
          OR (
            w.modulo = 'inspect'
            AND NOT EXISTS (
              SELECT 1 FROM public.workspace_modules wm
              WHERE wm.workspace_id = w.id
                AND wm.module_slug = 'inspect'
            )
          )
        )
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_edit_audit_template_version(
  _organisation_id uuid,
  _version_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.inspect_can_manage_audit_templates(_organisation_id)
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audit_template_versions v
      WHERE v.id = _version_id
        AND v.inspect_organisation_id = _organisation_id
        AND v.status = 'draft'
    );
$function$;


CREATE OR REPLACE FUNCTION private.inspect_prepare_audit_template_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _org_id uuid;
  _template_status text;
  _next_version integer;
BEGIN
  SELECT t.inspect_organisation_id,t.status
    INTO _org_id,_template_status
  FROM public.inspect_audit_templates t
  WHERE t.id = NEW.template_id
  FOR UPDATE;

  IF _org_id IS NULL THEN
    RAISE EXCEPTION 'Template de auditoria inexistente'
      USING ERRCODE = '23503';
  END IF;
  IF NOT private.inspect_can_manage_audit_templates(_org_id) THEN
    RAISE EXCEPTION 'Só owner/admin podem criar versões de modelos'
      USING ERRCODE = '42501';
  END IF;
  IF _template_status <> 'active' THEN
    RAISE EXCEPTION 'Não é possível criar versões de um modelo arquivado'
      USING ERRCODE = 'check_violation';
  END IF;

  NEW.inspect_organisation_id := _org_id;
  SELECT coalesce(max(v.version_number),0)+1
    INTO _next_version
  FROM public.inspect_audit_template_versions v
  WHERE v.template_id = NEW.template_id;

  NEW.version_number := _next_version;
  NEW.status := 'draft';
  NEW.published_at := NULL;
  NEW.published_by := NULL;
  NEW.retired_at := NULL;
  NEW.retired_by := NULL;
  NEW.content_hash := NULL;
  NEW.snapshot := '{}'::jsonb;
  NEW.created_by := auth.uid();
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_prepare_audit_template_version()
  FROM PUBLIC,anon,authenticated;

REVOKE ALL ON FUNCTION private.inspect_can_manage_audit_templates(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.inspect_can_edit_audit_template_version(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_can_manage_audit_templates(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_edit_audit_template_version(uuid,uuid) TO authenticated;
GRANT INSERT (template_id,change_summary) ON public.inspect_audit_template_versions TO authenticated;

-- Replace the previous workspace_can_write policies: Core editor is not a
-- template manager. Core owner/admin are the only editorial administrators.
DROP POLICY IF EXISTS inspect_audit_templates_insert ON public.inspect_audit_templates;
DROP POLICY IF EXISTS inspect_audit_templates_update ON public.inspect_audit_templates;
CREATE POLICY inspect_audit_templates_insert
  ON public.inspect_audit_templates FOR INSERT TO authenticated
  WITH CHECK (private.inspect_can_manage_audit_templates(inspect_organisation_id));
CREATE POLICY inspect_audit_templates_update
  ON public.inspect_audit_templates FOR UPDATE TO authenticated
  USING (private.inspect_can_manage_audit_templates(inspect_organisation_id))
  WITH CHECK (private.inspect_can_manage_audit_templates(inspect_organisation_id));
GRANT UPDATE (name,description,status)
  ON public.inspect_audit_templates TO authenticated;

DROP POLICY IF EXISTS inspect_audit_template_versions_insert ON public.inspect_audit_template_versions;
DROP POLICY IF EXISTS inspect_audit_template_versions_update ON public.inspect_audit_template_versions;
CREATE POLICY inspect_audit_template_versions_insert
  ON public.inspect_audit_template_versions FOR INSERT TO authenticated
  WITH CHECK (
    status = 'draft'
    AND private.inspect_can_manage_audit_templates(inspect_organisation_id)
  );
CREATE POLICY inspect_audit_template_versions_update
  ON public.inspect_audit_template_versions FOR UPDATE TO authenticated
  USING (
    status = 'draft'
    AND private.inspect_can_manage_audit_templates(inspect_organisation_id)
  )
  WITH CHECK (
    status = 'draft'
    AND private.inspect_can_manage_audit_templates(inspect_organisation_id)
  );

DROP POLICY IF EXISTS inspect_audit_sections_insert ON public.inspect_audit_sections;
DROP POLICY IF EXISTS inspect_audit_sections_update ON public.inspect_audit_sections;
CREATE POLICY inspect_audit_sections_insert
  ON public.inspect_audit_sections FOR INSERT TO authenticated
  WITH CHECK (private.inspect_can_edit_audit_template_version(inspect_organisation_id,template_version_id));
CREATE POLICY inspect_audit_sections_update
  ON public.inspect_audit_sections FOR UPDATE TO authenticated
  USING (private.inspect_can_edit_audit_template_version(inspect_organisation_id,template_version_id))
  WITH CHECK (private.inspect_can_edit_audit_template_version(inspect_organisation_id,template_version_id));

DROP POLICY IF EXISTS inspect_audit_criteria_insert ON public.inspect_audit_criteria;
DROP POLICY IF EXISTS inspect_audit_criteria_update ON public.inspect_audit_criteria;
CREATE POLICY inspect_audit_criteria_insert
  ON public.inspect_audit_criteria FOR INSERT TO authenticated
  WITH CHECK (private.inspect_can_edit_audit_template_version(inspect_organisation_id,template_version_id));
CREATE POLICY inspect_audit_criteria_update
  ON public.inspect_audit_criteria FOR UPDATE TO authenticated
  USING (private.inspect_can_edit_audit_template_version(inspect_organisation_id,template_version_id))
  WITH CHECK (private.inspect_can_edit_audit_template_version(inspect_organisation_id,template_version_id));

-- The old guard froze all lifecycle columns permanently. The only legal state
-- transitions are now performed by the private SECURITY DEFINER RPCs below.
CREATE OR REPLACE FUNCTION private.inspect_guard_audit_template_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
  _transition text := current_setting('fkt.inspect_template_transition',true);
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.inspect_organisation_id IS DISTINCT FROM OLD.inspect_organisation_id
    OR NEW.template_id IS DISTINCT FROM OLD.template_id
    OR NEW.version_number IS DISTINCT FROM OLD.version_number
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'A identidade da versão é imutável' USING ERRCODE = 'check_violation';
  END IF;

  IF OLD.status = 'draft' AND NEW.status = 'draft' THEN
    IF NEW.published_at IS DISTINCT FROM OLD.published_at
      OR NEW.published_by IS DISTINCT FROM OLD.published_by
      OR NEW.retired_at IS DISTINCT FROM OLD.retired_at
      OR NEW.retired_by IS DISTINCT FROM OLD.retired_by
      OR NEW.content_hash IS DISTINCT FROM OLD.content_hash
      OR NEW.snapshot IS DISTINCT FROM OLD.snapshot THEN
      RAISE EXCEPTION 'Metadados de publicação são controlados pelo servidor'
        USING ERRCODE = 'check_violation';
    END IF;
    NEW.updated_at := clock_timestamp();
    NEW.updated_by := auth.uid();
    RETURN NEW;
  END IF;

  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'A transição exige uma operação de servidor autorizada'
      USING ERRCODE = '42501';
  END IF;

  IF OLD.status = 'draft' AND NEW.status = 'in_review'
    AND _transition = 'submit'
    AND NEW.published_at IS NULL AND NEW.published_by IS NULL
    AND NEW.retired_at IS NULL AND NEW.retired_by IS NULL
    AND NEW.content_hash IS NULL AND NEW.snapshot = '{}'::jsonb THEN
    NEW.updated_at := clock_timestamp();
    NEW.updated_by := auth.uid();
    RETURN NEW;
  END IF;

  IF OLD.status = 'in_review' AND NEW.status = 'draft'
    AND _transition = 'return'
    AND NEW.published_at IS NULL AND NEW.published_by IS NULL
    AND NEW.retired_at IS NULL AND NEW.retired_by IS NULL
    AND NEW.content_hash IS NULL AND NEW.snapshot = '{}'::jsonb THEN
    NEW.updated_at := clock_timestamp();
    NEW.updated_by := auth.uid();
    RETURN NEW;
  END IF;

  IF OLD.status = 'in_review' AND NEW.status = 'published'
    AND _transition = 'publish'
    AND NEW.published_by = auth.uid()
    AND NEW.published_at IS NOT NULL
    AND NEW.content_hash IS NOT NULL
    AND NEW.snapshot <> '{}'::jsonb
    AND NEW.retired_at IS NULL AND NEW.retired_by IS NULL THEN
    NEW.updated_at := clock_timestamp();
    NEW.updated_by := auth.uid();
    RETURN NEW;
  END IF;

  IF OLD.status = 'published' AND NEW.status = 'retired'
    AND _transition = 'retire'
    AND NEW.published_by IS NOT DISTINCT FROM OLD.published_by
    AND NEW.published_at IS NOT DISTINCT FROM OLD.published_at
    AND NEW.content_hash IS NOT DISTINCT FROM OLD.content_hash
    AND NEW.snapshot IS NOT DISTINCT FROM OLD.snapshot
    AND NEW.retired_by = auth.uid()
    AND NEW.retired_at IS NOT NULL THEN
    NEW.updated_at := clock_timestamp();
    NEW.updated_by := auth.uid();
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Transição de versão inválida ou não autorizada'
    USING ERRCODE = 'check_violation';
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_template_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico de modelos de auditoria é imutável'
    USING ERRCODE = 'check_violation';
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_log_audit_template_version_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.inspect_audit_template_events(
    inspect_organisation_id,template_id,template_version_id,
    event_type,from_status,to_status,actor_id,note
  ) VALUES (
    NEW.inspect_organisation_id,NEW.template_id,NEW.id,
    'created',NULL,'draft',coalesce(auth.uid(),NEW.created_by),'Versão criada'
  );
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_guard_audit_template_version() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.inspect_guard_audit_template_event() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.inspect_log_audit_template_version_created() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS inspect_audit_template_versions_created_event ON public.inspect_audit_template_versions;
CREATE TRIGGER inspect_audit_template_versions_created_event
  AFTER INSERT ON public.inspect_audit_template_versions
  FOR EACH ROW EXECUTE FUNCTION private.inspect_log_audit_template_version_created();

DROP TRIGGER IF EXISTS inspect_audit_template_events_immutable ON public.inspect_audit_template_events;
CREATE TRIGGER inspect_audit_template_events_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_audit_template_events
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_template_event();

CREATE OR REPLACE FUNCTION private.inspect_submit_audit_template_version(_version_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _version public.inspect_audit_template_versions%ROWTYPE;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501'; END IF;
  SELECT * INTO _version FROM public.inspect_audit_template_versions v
  WHERE v.id = _version_id FOR UPDATE;
  IF NOT FOUND OR NOT private.inspect_can_manage_audit_templates(_version.inspect_organisation_id) THEN
    RAISE EXCEPTION 'Sem permissão para submeter este modelo' USING ERRCODE = '42501';
  END IF;
  IF _version.status <> 'draft' THEN
    RAISE EXCEPTION 'Só é possível submeter uma versão em rascunho' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.inspect_audit_templates t
    WHERE t.id = _version.template_id AND t.status = 'active'
      AND t.inspect_organisation_id = _version.inspect_organisation_id
  ) THEN
    RAISE EXCEPTION 'O modelo está arquivado e não pode ser submetido' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.inspect_audit_sections s WHERE s.template_version_id = _version_id)
    OR NOT EXISTS (SELECT 1 FROM public.inspect_audit_criteria c WHERE c.template_version_id = _version_id) THEN
    RAISE EXCEPTION 'A versão tem de conter secções e critérios' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.inspect_audit_sections s
    WHERE s.template_version_id = _version_id
      AND NOT EXISTS (
        SELECT 1 FROM public.inspect_audit_criteria c
        WHERE c.template_version_id = _version_id AND c.section_id = s.id
      )
  ) THEN
    RAISE EXCEPTION 'Cada secção tem de conter pelo menos um critério' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM pg_catalog.set_config('fkt.inspect_template_transition','submit',true);
  UPDATE public.inspect_audit_template_versions SET status='in_review' WHERE id=_version_id;
  INSERT INTO public.inspect_audit_template_events(
    inspect_organisation_id,template_id,template_version_id,event_type,
    from_status,to_status,actor_id,note
  ) VALUES (
    _version.inspect_organisation_id,_version.template_id,_version.id,
    'submitted_for_review','draft','in_review',_actor,'Versão submetida para revisão'
  );
  RETURN _version_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_return_audit_template_version(_version_id uuid,_reason text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _version public.inspect_audit_template_versions%ROWTYPE;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501'; END IF;
  IF length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Indique um motivo de devolução (3 a 1000 caracteres)' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO _version FROM public.inspect_audit_template_versions v
  WHERE v.id = _version_id FOR UPDATE;
  IF NOT FOUND OR NOT private.inspect_can_manage_audit_templates(_version.inspect_organisation_id) THEN
    RAISE EXCEPTION 'Sem permissão para devolver esta versão' USING ERRCODE = '42501';
  END IF;
  IF _version.status <> 'in_review' THEN
    RAISE EXCEPTION 'Só é possível devolver uma versão em revisão' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM pg_catalog.set_config('fkt.inspect_template_transition','return',true);
  UPDATE public.inspect_audit_template_versions SET status='draft' WHERE id=_version_id;
  INSERT INTO public.inspect_audit_template_events(
    inspect_organisation_id,template_id,template_version_id,event_type,
    from_status,to_status,actor_id,note
  ) VALUES (
    _version.inspect_organisation_id,_version.template_id,_version.id,
    'returned_to_draft','in_review','draft',_actor,btrim(_reason)
  );
  RETURN _version_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_publish_audit_template_version(_version_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _version public.inspect_audit_template_versions%ROWTYPE;
  _snapshot jsonb;
  _hash text;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501'; END IF;
  SELECT * INTO _version FROM public.inspect_audit_template_versions v
  WHERE v.id = _version_id FOR UPDATE;
  IF NOT FOUND OR NOT private.inspect_can_manage_audit_templates(_version.inspect_organisation_id) THEN
    RAISE EXCEPTION 'Sem permissão para publicar esta versão' USING ERRCODE = '42501';
  END IF;
  IF _version.status <> 'in_review' THEN
    RAISE EXCEPTION 'Só é possível publicar uma versão em revisão' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.inspect_audit_templates t
    WHERE t.id = _version.template_id AND t.status = 'active'
      AND t.inspect_organisation_id = _version.inspect_organisation_id
  ) THEN
    RAISE EXCEPTION 'O modelo está arquivado e não pode ser publicado' USING ERRCODE = 'check_violation';
  END IF;

  _snapshot := pg_catalog.jsonb_build_object(
    'schema_version',1,
    'template_id',_version.template_id,
    'version_id',_version.id,
    'version_number',_version.version_number,
    'sections',coalesce((
      SELECT pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'id',s.id,'code',s.code,'title',s.title,'description',s.description,'sort_order',s.sort_order,
          'criteria',coalesce((
            SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
              'id',c.id,'code',c.code,'title',c.title,'guidance',c.guidance,
              'response_type',c.response_type,'is_mandatory',c.is_mandatory,
              'applicability_rule',c.applicability_rule,'reference_source',c.reference_source,
              'reference_locator',c.reference_locator,'reference_version',c.reference_version,
              'applicability_note',c.applicability_note
            ) ORDER BY c.code)
            FROM public.inspect_audit_criteria c
            WHERE c.template_version_id=_version_id AND c.section_id=s.id
          ),'[]'::jsonb)
        ) ORDER BY s.sort_order,s.code
      )
      FROM public.inspect_audit_sections s WHERE s.template_version_id=_version_id
    ),'[]'::jsonb)
  );
  _hash := pg_catalog.encode(
    extensions.digest(pg_catalog.convert_to(_snapshot::text,'UTF8'),'sha256'),'hex'
  );

  PERFORM pg_catalog.set_config('fkt.inspect_template_transition','publish',true);
  UPDATE public.inspect_audit_template_versions
  SET status='published',published_at=pg_catalog.clock_timestamp(),
      published_by=_actor,content_hash=_hash,snapshot=_snapshot
  WHERE id=_version_id;
  INSERT INTO public.inspect_audit_template_events(
    inspect_organisation_id,template_id,template_version_id,event_type,
    from_status,to_status,actor_id,note,content_hash
  ) VALUES (
    _version.inspect_organisation_id,_version.template_id,_version.id,
    'published','in_review','published',_actor,'Versão publicada',_hash
  );
  RETURN _version_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_retire_audit_template_version(_version_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _version public.inspect_audit_template_versions%ROWTYPE;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501'; END IF;
  SELECT * INTO _version FROM public.inspect_audit_template_versions v
  WHERE v.id = _version_id FOR UPDATE;
  IF NOT FOUND OR NOT private.inspect_can_manage_audit_templates(_version.inspect_organisation_id) THEN
    RAISE EXCEPTION 'Sem permissão para retirar esta versão' USING ERRCODE = '42501';
  END IF;
  IF _version.status <> 'published' THEN
    RAISE EXCEPTION 'Só é possível retirar uma versão publicada' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM pg_catalog.set_config('fkt.inspect_template_transition','retire',true);
  UPDATE public.inspect_audit_template_versions
  SET status='retired',retired_at=pg_catalog.clock_timestamp(),retired_by=_actor
  WHERE id=_version_id;
  INSERT INTO public.inspect_audit_template_events(
    inspect_organisation_id,template_id,template_version_id,event_type,
    from_status,to_status,actor_id,note,content_hash
  ) VALUES (
    _version.inspect_organisation_id,_version.template_id,_version.id,
    'retired','published','retired',_actor,'Versão retirada',_version.content_hash
  );
  RETURN _version_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_submit_audit_template_version(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.inspect_return_audit_template_version(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.inspect_publish_audit_template_version(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.inspect_retire_audit_template_version(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_submit_audit_template_version(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_return_audit_template_version(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_publish_audit_template_version(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_retire_audit_template_version(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_submit_audit_template_version(_version_id uuid)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.inspect_submit_audit_template_version(_version_id); $function$;
CREATE OR REPLACE FUNCTION public.inspect_return_audit_template_version(_version_id uuid,_reason text)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.inspect_return_audit_template_version(_version_id,_reason); $function$;
CREATE OR REPLACE FUNCTION public.inspect_publish_audit_template_version(_version_id uuid)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.inspect_publish_audit_template_version(_version_id); $function$;
CREATE OR REPLACE FUNCTION public.inspect_retire_audit_template_version(_version_id uuid)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.inspect_retire_audit_template_version(_version_id); $function$;

REVOKE ALL ON FUNCTION public.inspect_submit_audit_template_version(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_return_audit_template_version(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_publish_audit_template_version(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_retire_audit_template_version(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_submit_audit_template_version(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_return_audit_template_version(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_publish_audit_template_version(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_retire_audit_template_version(uuid) TO authenticated;

COMMENT ON FUNCTION private.inspect_can_manage_audit_templates(uuid) IS
  'Authoriza gestão organizacional de modelos apenas a Core owner/admin com organização e módulo Inspect activos; não exige membership por estabelecimento.';
COMMENT ON TABLE public.inspect_audit_template_events IS
  'Histórico append-only das transições editoriais dos modelos de auditoria Inspect.';
