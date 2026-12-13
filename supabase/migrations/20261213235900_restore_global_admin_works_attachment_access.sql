-- Keep the Works attachment RPC aligned with the Global Admin owner-equivalent
-- authorization already enforced by the upload Edge Function and trigger guard.
DO $migration$
DECLARE
  v_rpc text;
  v_legacy text := $legacy$AND wm.role = 'editor'
    )$legacy$;
  v_replacement text := $replacement$AND wm.role = 'editor'
    )
    OR EXISTS (
      SELECT 1 FROM public.fkt_global_admins ga
      WHERE ga.user_id = _actor_id
    )$replacement$;
BEGIN
  SELECT pg_get_functiondef(
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  ) INTO v_rpc;

  IF position('FROM public.fkt_global_admins' IN v_rpc) > 0 THEN
    RETURN;
  END IF;

  IF position(v_legacy IN v_rpc) = 0 THEN
    RAISE EXCEPTION 'Expected Editor authorization clause was not found in create_obras_acao_anexo; aborting';
  END IF;

  v_rpc := replace(v_rpc, v_legacy, v_replacement);
  EXECUTE v_rpc;
END;
$migration$;
