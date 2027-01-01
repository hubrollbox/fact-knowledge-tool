BEGIN;

CREATE OR REPLACE FUNCTION private.fkt_lex_validate_deadline_assignee()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.responsavel_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM public.workspaces w
     WHERE w.id = NEW.workspace_id
       AND w.user_id = NEW.responsavel_id
    UNION ALL
    SELECT 1
      FROM public.workspace_members m
     WHERE m.workspace_id = NEW.workspace_id
       AND m.user_id = NEW.responsavel_id
       AND m.role IN ('owner', 'admin', 'editor')
  ) THEN
    RAISE EXCEPTION 'O responsável tem de ser membro activo do workspace com permissões de gestão.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.fkt_lex_validate_deadline_assignee()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS juridico_prazos_validate_assignee ON public.juridico_prazos;
CREATE TRIGGER juridico_prazos_validate_assignee
  BEFORE INSERT OR UPDATE OF responsavel_id, workspace_id
  ON public.juridico_prazos
  FOR EACH ROW
  EXECUTE FUNCTION private.fkt_lex_validate_deadline_assignee();

COMMENT ON FUNCTION private.fkt_lex_validate_deadline_assignee() IS
  'Valida no servidor que o responsável por um prazo Lex é Owner, Admin ou Editor do mesmo workspace; Viewer e utilizadores externos não podem ser atribuídos.';

COMMIT;
