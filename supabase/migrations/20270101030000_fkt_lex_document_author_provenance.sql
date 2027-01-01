BEGIN;

-- Preserve the real uploader on the Lex document record. The upload actor is
-- captured before scanning in the private quarantine context; auth.uid() is
-- not reliable inside the service_role finalization path.
ALTER TABLE public.juridico_documentos
  ADD COLUMN created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

UPDATE public.juridico_documentos AS document
   SET created_by = upload.actor_id
  FROM private.fkt_lex_document_uploads AS upload
 WHERE upload.document_id = document.id
   AND upload.workspace_id = document.workspace_id
   AND upload.process_id = document.processo_id;

CREATE OR REPLACE FUNCTION private.fkt_lex_set_document_author()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor_id uuid;
BEGIN
  SELECT upload.actor_id
    INTO _actor_id
    FROM private.fkt_lex_document_uploads AS upload
   WHERE upload.document_id = NEW.id
     AND upload.workspace_id = NEW.workspace_id
     AND upload.process_id = NEW.processo_id;

  IF _actor_id IS NULL THEN
    RAISE EXCEPTION 'Não foi possível determinar o autor do documento Lex.'
      USING ERRCODE = '23514';
  END IF;

  NEW.created_by := _actor_id;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.fkt_lex_set_document_author()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER juridico_documentos_set_author
  BEFORE INSERT ON public.juridico_documentos
  FOR EACH ROW
  EXECUTE FUNCTION private.fkt_lex_set_document_author();

COMMENT ON COLUMN public.juridico_documentos.created_by IS
  'Utilizador que submeteu o documento; obtido do contexto privado de upload antes da análise antimalware.';

COMMIT;
