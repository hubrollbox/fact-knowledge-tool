-- Persisted in-app notifications for the designated budget approver.
-- No email/push provider exists in the repository; this migration adds an
-- auditable in-app inbox entry only. Submission still requires a designated approver.

CREATE TABLE public.obras_orcamento_notificacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  orcamento_id uuid NOT NULL,
  versao_id uuid NOT NULL,
  destinatario_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('orcamento_pendente_aprovacao')),
  titulo text NOT NULL,
  mensagem text NOT NULL,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  lida_em timestamptz,
  CONSTRAINT obras_orcamento_notificacoes_version_fkey
    FOREIGN KEY (orcamento_id, versao_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(orcamento_id, id, workspace_id, obra_id)
    ON DELETE CASCADE,
  CONSTRAINT obras_orcamento_notificacoes_unique
    UNIQUE (versao_id, destinatario_id, tipo)
);
CREATE INDEX obras_orcamento_notificacoes_inbox_idx
  ON public.obras_orcamento_notificacoes(destinatario_id, lida_em, created_at DESC);

ALTER TABLE public.obras_orcamento_notificacoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.obras_orcamento_notificacoes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.obras_orcamento_notificacoes TO authenticated;

CREATE POLICY obras_orcamento_notificacoes_recipient_read
  ON public.obras_orcamento_notificacoes
  FOR SELECT TO authenticated
  USING (
    destinatario_id = (SELECT auth.uid())
    AND private.obras_can_read(workspace_id)
  );

CREATE OR REPLACE FUNCTION private.works_create_budget_approval_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_approver uuid;
  v_title text;
BEGIN
  IF NEW.estado <> 'pendente' THEN
    RETURN NEW;
  END IF;

  SELECT a.user_id INTO v_approver
  FROM public.obras_orcamento_aprovadores a
  WHERE a.workspace_id = NEW.workspace_id
    AND a.obra_id = NEW.obra_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'A obra não tem um aprovador designado; não foi possível criar a notificação' USING ERRCODE = '23514';
  END IF;

  SELECT b.titulo INTO v_title
  FROM public.obras_orcamentos b
  WHERE b.id = NEW.orcamento_id
    AND b.workspace_id = NEW.workspace_id
    AND b.obra_id = NEW.obra_id;

  INSERT INTO public.obras_orcamento_notificacoes (
    workspace_id, obra_id, orcamento_id, versao_id,
    destinatario_id, tipo, titulo, mensagem, created_by
  ) VALUES (
    NEW.workspace_id, NEW.obra_id, NEW.orcamento_id, NEW.versao_id,
    v_approver, 'orcamento_pendente_aprovacao',
    'Orçamento aguarda aprovação',
    'O orçamento «' || COALESCE(v_title, 'Sem título') || '» foi submetido e aguarda a sua decisão.',
    NEW.created_by
  )
  ON CONFLICT (versao_id, destinatario_id, tipo) DO NOTHING;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.works_create_budget_approval_notification() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS obras_orcamento_aprovacao_notification ON public.obras_orcamento_aprovacoes;
CREATE TRIGGER obras_orcamento_aprovacao_notification
AFTER INSERT ON public.obras_orcamento_aprovacoes
FOR EACH ROW EXECUTE FUNCTION private.works_create_budget_approval_notification();

CREATE OR REPLACE FUNCTION private.works_mark_budget_notification_read(p_notification_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_notification public.obras_orcamento_notificacoes%ROWTYPE;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_notification
  FROM public.obras_orcamento_notificacoes n
  WHERE n.id = p_notification_id
    AND n.destinatario_id = v_actor
    AND private.obras_can_read(n.workspace_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Notificação não encontrada ou sem permissão' USING ERRCODE = '42501';
  END IF;

  UPDATE public.obras_orcamento_notificacoes
  SET lida_em = COALESCE(lida_em, clock_timestamp())
  WHERE id = p_notification_id
    AND destinatario_id = v_actor;

  RETURN p_notification_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.works_mark_budget_notification_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.works_mark_budget_notification_read(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.works_mark_budget_notification_read(p_notification_id uuid)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.works_mark_budget_notification_read(p_notification_id);
$function$;

REVOKE ALL ON FUNCTION public.works_mark_budget_notification_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_mark_budget_notification_read(uuid) TO authenticated;

COMMENT ON TABLE public.obras_orcamento_notificacoes
IS 'Caixa interna de notificações de aprovação; apenas o destinatário designado pode consultar e marcar como lida.';
