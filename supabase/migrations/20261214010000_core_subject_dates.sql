BEGIN;

ALTER TABLE public.core_subjects
  ADD COLUMN start_date date,
  ADD COLUMN due_date date,
  ADD CONSTRAINT core_subjects_date_order_check
    CHECK (start_date IS NULL OR due_date IS NULL OR due_date >= start_date);

GRANT UPDATE (start_date, due_date)
  ON public.core_subjects TO authenticated;

-- Keep the existing atomic relation-save contract and add date fields in the
-- same transaction. The wrapper remains SECURITY INVOKER, so RLS and grants
-- are enforced for the caller exactly as in the original RPC.
CREATE OR REPLACE FUNCTION public.save_core_subject_with_links_and_dates(
  p_workspace_id uuid,
  p_subject_id uuid,
  p_title text,
  p_description text,
  p_subject_type text,
  p_status text,
  p_reference_code text,
  p_start_date date,
  p_due_date date,
  p_entity_ids uuid[] DEFAULT '{}'::uuid[],
  p_project_ids uuid[] DEFAULT '{}'::uuid[],
  p_task_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  _subject_id uuid;
BEGIN
  IF p_start_date IS NOT NULL AND p_due_date IS NOT NULL
    AND p_due_date < p_start_date THEN
    RAISE EXCEPTION 'Due date cannot precede start date'
      USING ERRCODE = '22023';
  END IF;

  _subject_id := public.save_core_subject_with_links(
    p_workspace_id,
    p_subject_id,
    p_title,
    p_description,
    p_subject_type,
    p_status,
    p_reference_code,
    p_entity_ids,
    p_project_ids,
    p_task_ids
  );

  UPDATE public.core_subjects
  SET start_date = p_start_date,
      due_date = p_due_date
  WHERE id = _subject_id
    AND workspace_id = p_workspace_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subject not found in workspace'
      USING ERRCODE = 'P0002';
  END IF;

  RETURN _subject_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.save_core_subject_with_links_and_dates(
  uuid, uuid, text, text, text, text, text, date, date, uuid[], uuid[], uuid[]
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_core_subject_with_links_and_dates(
  uuid, uuid, text, text, text, text, text, date, date, uuid[], uuid[], uuid[]
) TO authenticated;

COMMIT;
