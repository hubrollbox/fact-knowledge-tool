-- FKT Perito phase 13: controlled report lifecycle and server-generated snapshots.
BEGIN;

CREATE OR REPLACE FUNCTION private.perito_create_report(
  _workspace_id uuid, _case_id uuid, _title text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE _actor uuid; _report_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);
  IF length(btrim(coalesce(_title,''))) NOT BETWEEN 2 AND 240 THEN
    RAISE EXCEPTION 'Título do relatório inválido' USING ERRCODE='22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.perito_cases c WHERE c.id=_case_id AND c.workspace_id=_workspace_id) THEN
    RAISE EXCEPTION 'Processo inexistente neste workspace' USING ERRCODE='23503';
  END IF;
  INSERT INTO public.perito_reports(workspace_id,case_id,title,status,created_by,created_at,updated_at)
  VALUES(_workspace_id,_case_id,btrim(_title),'draft',_actor,clock_timestamp(),clock_timestamp())
  RETURNING id INTO _report_id;
  RETURN _report_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.perito_create_report_draft_version(
  _workspace_id uuid, _report_id uuid, _template_version text DEFAULT '1'
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  _actor uuid; _case_id uuid; _report_status text; _version_id uuid; _next integer; _snapshot jsonb;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);
  SELECT r.case_id, r.status INTO _case_id, _report_status FROM public.perito_reports r
  WHERE r.id=_report_id AND r.workspace_id=_workspace_id
  FOR UPDATE;
  IF _case_id IS NULL THEN RAISE EXCEPTION 'Relatório inexistente neste workspace' USING ERRCODE='23503'; END IF;
  IF _report_status = 'in_review' THEN
    RAISE EXCEPTION 'Não é possível criar uma nova versão enquanto o relatório está em revisão' USING ERRCODE='55000';
  END IF;

  SELECT coalesce(max(v.version_number),0)+1 INTO _next
  FROM public.perito_report_versions v WHERE v.report_id=_report_id;

  SELECT jsonb_build_object(
    'schema_version',1,
    'generated_at',clock_timestamp(),
    'report',jsonb_build_object('id',r.id,'title',r.title,'case_id',c.id,'reference',c.reference,'case_title',c.title,'scope',c.scope),
    'properties',coalesce((SELECT jsonb_agg(to_jsonb(p) - 'workspace_id' ORDER BY p.address)
      FROM public.perito_case_properties cp JOIN public.perito_properties p
      ON p.id=cp.property_id AND p.workspace_id=cp.workspace_id
      WHERE cp.case_id=c.id AND cp.workspace_id=_workspace_id),'[]'::jsonb),
    'participants',coalesce((SELECT jsonb_agg(to_jsonb(x) - 'workspace_id' ORDER BY x.created_at)
      FROM public.perito_case_participants x WHERE x.case_id=c.id AND x.workspace_id=_workspace_id),'[]'::jsonb),
    'inspections',coalesce((SELECT jsonb_agg(jsonb_build_object(
      'inspection',to_jsonb(i)-'workspace_id',
      'areas',coalesce((SELECT jsonb_agg(to_jsonb(a)-'workspace_id' ORDER BY a.sort_order,a.created_at)
        FROM public.perito_inspection_areas a WHERE a.inspection_id=i.id AND a.workspace_id=_workspace_id),'[]'::jsonb),
      'observations',coalesce((SELECT jsonb_agg(jsonb_build_object(
        'observation',to_jsonb(o)-'workspace_id',
        'evidence',coalesce((SELECT jsonb_agg(to_jsonb(e)-'workspace_id' ORDER BY e.created_at)
          FROM public.perito_evidence e WHERE e.observation_id=o.id AND e.workspace_id=_workspace_id),'[]'::jsonb),
        'measurements',coalesce((SELECT jsonb_agg(to_jsonb(m)-'workspace_id' ORDER BY m.measured_at)
          FROM public.perito_measurements m WHERE m.observation_id=o.id AND m.workspace_id=_workspace_id),'[]'::jsonb),
        'analysis',coalesce((SELECT jsonb_agg(to_jsonb(an)-'workspace_id' ORDER BY an.created_at)
          FROM public.perito_analysis_entries an WHERE an.observation_id=o.id AND an.workspace_id=_workspace_id),'[]'::jsonb)
      ) ORDER BY o.observed_at) FROM public.perito_observations o
        WHERE o.inspection_id=i.id AND o.workspace_id=_workspace_id),'[]'::jsonb)
    ) ORDER BY i.created_at) FROM public.perito_inspections i
      WHERE i.case_id=c.id AND i.workspace_id=_workspace_id),'[]'::jsonb)
  ) INTO _snapshot
  FROM public.perito_reports r JOIN public.perito_cases c
    ON c.id=r.case_id AND c.workspace_id=r.workspace_id
  WHERE r.id=_report_id AND r.workspace_id=_workspace_id;

  INSERT INTO public.perito_report_versions(
    workspace_id,report_id,version_number,status,content_snapshot,template_version,created_by,created_at
  ) VALUES(_workspace_id,_report_id,_next,'draft',_snapshot,nullif(btrim(_template_version),''),_actor,clock_timestamp())
  RETURNING id INTO _version_id;

  UPDATE public.perito_reports SET status='draft',updated_at=clock_timestamp()
  WHERE id=_report_id AND workspace_id=_workspace_id;
  RETURN _version_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.perito_submit_report_for_review(
  _workspace_id uuid, _report_id uuid, _version_id uuid
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE _actor uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);
  PERFORM 1 FROM public.perito_reports r
  WHERE r.id=_report_id AND r.workspace_id=_workspace_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Relatório inexistente neste workspace' USING ERRCODE='23503'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.perito_report_versions v
    WHERE v.id=_version_id AND v.report_id=_report_id AND v.workspace_id=_workspace_id AND v.status='draft' AND v.version_number=(SELECT max(latest.version_number) FROM public.perito_report_versions latest WHERE latest.report_id=_report_id)) THEN
    RAISE EXCEPTION 'Versão de rascunho não encontrada neste relatório' USING ERRCODE='23503';
  END IF;
  UPDATE public.perito_reports SET status='in_review',updated_at=clock_timestamp()
  WHERE id=_report_id AND workspace_id=_workspace_id AND status IN ('draft','issued');
  IF NOT FOUND THEN RAISE EXCEPTION 'O relatório não pode entrar em revisão neste estado' USING ERRCODE='55000'; END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION private.perito_issue_report_version(
  _workspace_id uuid, _report_id uuid, _version_id uuid
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE _actor uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);
  PERFORM 1 FROM public.perito_reports r WHERE r.id=_report_id AND r.workspace_id=_workspace_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Relatório inexistente neste workspace' USING ERRCODE='23503'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.perito_reports r
    WHERE r.id=_report_id AND r.workspace_id=_workspace_id AND r.status='in_review') THEN
    RAISE EXCEPTION 'O relatório tem de estar em revisão antes da emissão' USING ERRCODE='55000';
  END IF;
  UPDATE public.perito_report_versions
  SET status='issued',issued_at=clock_timestamp(),issued_by=_actor
  WHERE id=_version_id AND report_id=_report_id AND workspace_id=_workspace_id AND status='draft' AND version_number=(SELECT max(latest.version_number) FROM public.perito_report_versions latest WHERE latest.report_id=_report_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'Versão de rascunho não encontrada' USING ERRCODE='55000'; END IF;
  UPDATE public.perito_reports SET status='issued',updated_at=clock_timestamp()
  WHERE id=_report_id AND workspace_id=_workspace_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_create_report(uuid,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.perito_create_report_draft_version(uuid,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.perito_submit_report_for_review(uuid,uuid,uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.perito_issue_report_version(uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.perito_create_report(uuid,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_create_report_draft_version(uuid,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_submit_report_for_review(uuid,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_issue_report_version(uuid,uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.perito_create_report(uuid,uuid,text)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $$ SELECT private.perito_create_report($1,$2,$3); $$;
CREATE OR REPLACE FUNCTION public.perito_create_report_draft_version(uuid,uuid,text DEFAULT '1')
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $$ SELECT private.perito_create_report_draft_version($1,$2,$3); $$;
CREATE OR REPLACE FUNCTION public.perito_submit_report_for_review(uuid,uuid,uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $$ SELECT private.perito_submit_report_for_review($1,$2,$3); $$;
CREATE OR REPLACE FUNCTION public.perito_issue_report_version(uuid,uuid,uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $$ SELECT private.perito_issue_report_version($1,$2,$3); $$;

REVOKE ALL ON FUNCTION public.perito_create_report(uuid,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.perito_create_report_draft_version(uuid,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.perito_submit_report_for_review(uuid,uuid,uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.perito_issue_report_version(uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.perito_create_report(uuid,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.perito_create_report_draft_version(uuid,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.perito_submit_report_for_review(uuid,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.perito_issue_report_version(uuid,uuid,uuid) TO authenticated;

COMMIT;
