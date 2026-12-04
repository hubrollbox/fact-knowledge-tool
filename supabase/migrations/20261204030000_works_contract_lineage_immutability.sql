-- FKT Works #139: contract lineage is historical evidence and must be append-only.
-- Corrections require a new explicit contractual version; existing lineage rows
-- are never edited or deleted, including by service_role.
CREATE OR REPLACE FUNCTION private.impedir_alteracao_obras_orcamento_linhas_linhagem()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'A linhagem contratual é imutável; registe a correcção numa nova versão'
    USING ERRCODE = '55000';
END;
$function$;

REVOKE ALL ON FUNCTION private.impedir_alteracao_obras_orcamento_linhas_linhagem()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER obras_orcamento_linhas_linhagem_immutable
  BEFORE UPDATE OR DELETE ON public.obras_orcamento_linhas_linhagem
  FOR EACH ROW
  EXECUTE FUNCTION private.impedir_alteracao_obras_orcamento_linhas_linhagem();

COMMENT ON FUNCTION private.impedir_alteracao_obras_orcamento_linhas_linhagem()
IS 'Impede alterar ou apagar registos de linhagem contratual; a correcção exige nova versão e nova relação histórica.';
