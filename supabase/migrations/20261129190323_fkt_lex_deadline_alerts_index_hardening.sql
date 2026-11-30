-- Avoid indexing unbounded alert descriptions directly.
DROP INDEX IF EXISTS public.alertas_juridico_deadline_dedup_idx;
CREATE UNIQUE INDEX alertas_juridico_deadline_dedup_idx
  ON public.alertas(workspace_id, user_id, referencia_id, referencia_tipo, tipo, data_alerta, (md5(coalesce(descricao, ''))))
  WHERE modulo = 'juridico'
    AND user_id IS NOT NULL
    AND referencia_id IS NOT NULL
    AND referencia_tipo = 'juridico_processos'
    AND tipo IN ('prazo_proximo','prazo_atrasado');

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

  UPDATE public.alertas a
  SET lido = true
  WHERE a.user_id = v_user
    AND a.modulo = 'juridico'
    AND a.referencia_tipo = 'juridico_processos'
    AND a.tipo IN ('prazo_proximo','prazo_atrasado')
    AND a.lido = false
    AND NOT EXISTS (
      SELECT 1
      FROM public.juridico_prazos p
      JOIN public.juridico_processos proc
        ON proc.id = p.processo_id AND proc.workspace_id = p.workspace_id
      WHERE p.workspace_id = a.workspace_id
        AND p.processo_id = a.referencia_id
        AND p.responsavel_id = v_user
        AND p.estado = 'pendente'
        AND p.data_limite <= CURRENT_DATE + GREATEST(p.antecedencia_alerta, 0)
        AND a.data_alerta = p.data_limite
        AND a.tipo = CASE WHEN p.data_limite < CURRENT_DATE THEN 'prazo_atrasado' ELSE 'prazo_proximo' END
        AND position(('[prazo:' || p.id::text || ']') in coalesce(a.descricao, '')) > 0
        AND position(p.descricao in coalesce(a.descricao, '')) > 0
    );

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
      E'\nData-limite: ' || to_char(p.data_limite, 'DD/MM/YYYY') ||
      E'\n[prazo:' || p.id::text || ']',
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

REVOKE ALL ON FUNCTION public.sincronizar_alertas_prazos_juridicos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sincronizar_alertas_prazos_juridicos() TO authenticated;
