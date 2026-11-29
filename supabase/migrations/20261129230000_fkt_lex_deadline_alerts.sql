-- FKT Lex deadline notifications reuse the shared alert centre.
-- Alerts are personal: only the explicitly assigned responsible user receives them.
CREATE UNIQUE INDEX IF NOT EXISTS alertas_juridico_deadline_dedup_idx
  ON public.alertas(workspace_id, user_id, referencia_id, referencia_tipo, tipo, data_alerta)
  WHERE modulo = 'juridico'
    AND user_id IS NOT NULL
    AND referencia_id IS NOT NULL
    AND referencia_tipo = 'juridico_processos'
    AND tipo IN ('prazo_proximo','prazo_atrasado');

CREATE INDEX IF NOT EXISTS juridico_prazos_responsavel_due_alert_idx
  ON public.juridico_prazos(workspace_id, responsavel_id, data_limite, antecedencia_alerta)
  WHERE estado = 'pendente'
    AND responsavel_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.sincronizar_alertas_prazos_juridicos()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := (SELECT auth.uid());
  v_count integer := 0;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'É necessário iniciar sessão';
  END IF;

  INSERT INTO public.alertas (
    workspace_id, user_id, modulo, tipo, titulo, descricao,
    data_alerta, referencia_id, referencia_tipo
  )
  SELECT
    p.workspace_id,
    v_user,
    'juridico',
    CASE WHEN p.data_limite < CURRENT_DATE THEN 'prazo_atrasado' ELSE 'prazo_proximo' END,
    CASE WHEN p.data_limite < CURRENT_DATE THEN 'Prazo jurídico em atraso' ELSE 'Prazo jurídico próximo' END,
    p.descricao || E'\nProcesso: ' || proc.titulo ||
      E'\nData-limite: ' || to_char(p.data_limite, 'DD/MM/YYYY'),
    p.data_limite,
    p.processo_id,
    'juridico_processos'
  FROM public.juridico_prazos p
  JOIN public.juridico_processos proc
    ON proc.id = p.processo_id AND proc.workspace_id = p.workspace_id
  WHERE p.responsavel_id = v_user
    AND p.estado = 'pendente'
    AND p.data_limite <= CURRENT_DATE + GREATEST(p.antecedencia_alerta, 0)
    AND private.workspace_can_read(p.workspace_id)
  ON CONFLICT (workspace_id, user_id, referencia_id, referencia_tipo, tipo, data_alerta)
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

REVOKE ALL ON FUNCTION public.sincronizar_alertas_prazos_juridicos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sincronizar_alertas_prazos_juridicos() TO authenticated;

COMMENT ON FUNCTION public.sincronizar_alertas_prazos_juridicos() IS
  'Gera alertas pessoais e idempotentes para prazos jurídicos pendentes atribuídos ao utilizador autenticado. Executada ao consultar a fila de prazos; não é um serviço agendado.';
