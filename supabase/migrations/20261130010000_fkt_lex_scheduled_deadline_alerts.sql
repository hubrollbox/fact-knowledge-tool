-- Scheduled, workspace-safe generation of personal FKT Lex deadline alerts.
-- Runs daily at 07:00 UTC so CURRENT_DATE matches the Portuguese calendar date.

CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE OR REPLACE FUNCTION private.sincronizar_alertas_prazos_juridicos_agendados()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer := 0;
BEGIN
  -- Mark stale alerts as read when the deadline was completed, removed,
  -- reassigned, moved outside its alert window, or the recipient left the workspace.
  UPDATE public.alertas a
  SET lido = true
  WHERE a.modulo = 'juridico'
    AND a.user_id IS NOT NULL
    AND a.referencia_tipo = 'juridico_processos'
    AND a.tipo IN ('prazo_proximo', 'prazo_atrasado')
    AND a.lido = false
    AND NOT EXISTS (
      SELECT 1
      FROM public.juridico_prazos p
      JOIN public.juridico_processos proc
        ON proc.id = p.processo_id AND proc.workspace_id = p.workspace_id
      WHERE p.workspace_id = a.workspace_id
        AND p.processo_id = a.referencia_id
        AND p.responsavel_id = a.user_id
        AND p.estado = 'pendente'
        AND p.data_limite <= CURRENT_DATE + GREATEST(p.antecedencia_alerta, 0)
        AND a.data_alerta = p.data_limite
        AND a.tipo = CASE WHEN p.data_limite < CURRENT_DATE THEN 'prazo_atrasado' ELSE 'prazo_proximo' END
        AND position(('[prazo:' || p.id::text || ']') in coalesce(a.descricao, '')) > 0
        AND (
          EXISTS (SELECT 1 FROM public.workspaces w
            WHERE w.id = p.workspace_id AND w.user_id = p.responsavel_id)
          OR EXISTS (SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = p.workspace_id AND wm.user_id = p.responsavel_id)
        )
    );

  INSERT INTO public.alertas (
    workspace_id, user_id, modulo, tipo, titulo, descricao,
    data_alerta, referencia_id, referencia_tipo
  )
  SELECT
    p.workspace_id,
    p.responsavel_id,
    'juridico',
    CASE WHEN p.data_limite < CURRENT_DATE THEN 'prazo_atrasado' ELSE 'prazo_proximo' END,
    CASE WHEN p.data_limite < CURRENT_DATE THEN 'Prazo jurídico em atraso' ELSE 'Prazo jurídico próximo' END,
    p.descricao || E'\nProcesso: ' || proc.titulo ||
      E'\nData-limite: ' || to_char(p.data_limite, 'DD/MM/YYYY') ||
      E'\n[prazo:' || p.id::text || ']',
    p.data_limite,
    p.processo_id,
    'juridico_processos'
  FROM public.juridico_prazos p
  JOIN public.juridico_processos proc
    ON proc.id = p.processo_id AND proc.workspace_id = p.workspace_id
  WHERE p.responsavel_id IS NOT NULL
    AND p.estado = 'pendente'
    AND p.data_limite <= CURRENT_DATE + GREATEST(p.antecedencia_alerta, 0)
    AND (
      EXISTS (SELECT 1 FROM public.workspaces w
        WHERE w.id = p.workspace_id AND w.user_id = p.responsavel_id)
      OR EXISTS (SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = p.workspace_id AND wm.user_id = p.responsavel_id)
    )
  ON CONFLICT (workspace_id, user_id, referencia_id, referencia_tipo, tipo, data_alerta, (md5(coalesce(descricao, ''))))
    WHERE modulo = 'juridico'
      AND user_id IS NOT NULL
      AND referencia_id IS NOT NULL
      AND referencia_tipo = 'juridico_processos'
      AND tipo IN ('prazo_proximo','prazo_atrasado')
  DO NOTHING;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION private.sincronizar_alertas_prazos_juridicos_agendados() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.sincronizar_alertas_prazos_juridicos_agendados() TO postgres, service_role;

COMMENT ON FUNCTION private.sincronizar_alertas_prazos_juridicos_agendados() IS
  'Gera diariamente alertas pessoais para prazos jurídicos atribuídos a membros activos dos workspaces. Executada pelo pg_cron como postgres.';

DO $$
DECLARE
  v_job_id bigint;
BEGIN
  SELECT jobid INTO v_job_id
  FROM cron.job
  WHERE jobname = 'fkt-lex-deadline-alerts-daily';

  IF v_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(v_job_id);
  END IF;

  PERFORM cron.schedule(
    'fkt-lex-deadline-alerts-daily',
    '0 7 * * *',
    $job$SELECT private.sincronizar_alertas_prazos_juridicos_agendados();$job$
  );
END;
$$;
