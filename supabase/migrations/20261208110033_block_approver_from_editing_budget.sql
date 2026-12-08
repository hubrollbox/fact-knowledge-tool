-- A designated budget approver must be a decision-only actor for that budget.
-- Without this guard, the approver could make a non-material edit to an already
-- approved version and works_save_budget_version would inherit the prior approval.
DO $migration$
DECLARE
  v_definition text;
  v_anchor text := $anchor$  IF v_previous.estado IN ('submetido','pendente_aprovacao') THEN$anchor$;
  v_guard text := $guard$  IF EXISTS (
    SELECT 1
    FROM public.obras_orcamento_aprovadores a
    WHERE a.workspace_id = p_workspace_id
      AND a.obra_id = p_obra_id
      AND a.user_id = v_actor
  ) THEN
    RAISE EXCEPTION 'O aprovador designado não pode editar o orçamento; deve limitar-se à decisão'
      USING ERRCODE = '42501';
  END IF;

  IF v_previous.estado IN ('submetido','pendente_aprovacao') THEN$guard$;
BEGIN
  SELECT pg_get_functiondef(
    'private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)'::regprocedure
  ) INTO v_definition;

  IF position(v_anchor IN v_definition) = 0 THEN
    RAISE EXCEPTION 'Não foi possível localizar o ponto de inserção da protecção do aprovador';
  END IF;

  v_definition := replace(v_definition, v_anchor, v_guard);
  EXECUTE v_definition;
END;
$migration$;
