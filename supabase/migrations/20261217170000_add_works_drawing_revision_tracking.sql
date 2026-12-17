-- Revisões específicas de desenhos técnicos no arquivo documental existente.
-- Não cria um segundo sistema de documentos nem altera o modelo do FKT Lex.

ALTER TABLE public.obras_documentos
  ADD COLUMN IF NOT EXISTS codigo_desenho text;

ALTER TABLE public.obras_documento_versoes
  ADD COLUMN IF NOT EXISTS revisao text,
  ADD COLUMN IF NOT EXISTS is_current boolean NOT NULL DEFAULT false;

-- Preserva o histórico e assinala como em vigor a versão mais recente já existente.
WITH latest AS (
  SELECT DISTINCT ON (documento_id) id
  FROM public.obras_documento_versoes
  ORDER BY documento_id, numero_versao DESC, created_at DESC, id DESC
)
UPDATE public.obras_documento_versoes v
SET is_current = (v.id = latest.id)
FROM latest
WHERE v.documento_id = latest.documento_id;

CREATE UNIQUE INDEX IF NOT EXISTS obras_documento_versoes_one_current_idx
  ON public.obras_documento_versoes(documento_id)
  WHERE is_current;

ALTER TABLE public.obras_documento_versoes
  ADD CONSTRAINT obras_documento_versoes_revision_not_blank
  CHECK (revisao IS NULL OR length(trim(revisao)) > 0) NOT VALID;

ALTER TABLE public.obras_documentos
  ADD CONSTRAINT obras_documentos_drawing_code_not_blank
  CHECK (codigo_desenho IS NULL OR length(trim(codigo_desenho)) > 0) NOT VALID;

-- A tabela não concede UPDATE aos utilizadores autenticados.
-- O trigger actualiza apenas o indicador de versão em vigor após validar o workspace.
CREATE OR REPLACE FUNCTION private.set_obras_documento_current_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $drawing_revision$
BEGIN
  IF NOT private.obras_can_write(NEW.workspace_id) THEN
    RAISE EXCEPTION 'Sem permissões para adicionar uma versão a este documento';
  END IF;

  UPDATE public.obras_documento_versoes
  SET is_current = false
  WHERE documento_id = NEW.documento_id AND is_current;

  NEW.is_current := true;
  RETURN NEW;
END;
$drawing_revision$;

REVOKE ALL ON FUNCTION private.set_obras_documento_current_version() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS obras_documento_versoes_set_current ON public.obras_documento_versoes;
CREATE TRIGGER obras_documento_versoes_set_current
  BEFORE INSERT ON public.obras_documento_versoes
  FOR EACH ROW EXECUTE FUNCTION private.set_obras_documento_current_version();

-- Remove a assinatura anterior para evitar sobrecarga ambígua no PostgREST.
DROP FUNCTION IF EXISTS public.create_obras_documento_versao(uuid, text, text, text, bigint, text);

-- A nova versão passa a ser a versão em vigor; as anteriores permanecem imutáveis
-- quanto ao ficheiro, número e revisão, ficando apenas marcadas como substituídas.
CREATE OR REPLACE FUNCTION public.create_obras_documento_versao(
  _documento_id uuid,
  _storage_path text,
  _nome_ficheiro text,
  _mime_type text,
  _tamanho_bytes bigint,
  _notas text DEFAULT NULL,
  _revisao text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  _workspace_id uuid;
  _obra_id uuid;
  _numero_versao integer;
  _versao_id uuid;
BEGIN
  SELECT d.workspace_id, d.obra_id INTO _workspace_id, _obra_id
  FROM public.obras_documentos d WHERE d.id = _documento_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Documento não encontrado'; END IF;
  IF NOT private.obras_can_write(_workspace_id) THEN
    RAISE EXCEPTION 'Sem permissões para adicionar uma versão a este documento';
  END IF;
  IF _revisao IS NOT NULL AND length(trim(_revisao)) = 0 THEN
    RAISE EXCEPTION 'A revisão não pode estar vazia';
  END IF;

  SELECT COALESCE(MAX(v.numero_versao), 0) + 1 INTO _numero_versao
  FROM public.obras_documento_versoes v WHERE v.documento_id = _documento_id;

  INSERT INTO public.obras_documento_versoes (
    documento_id, workspace_id, obra_id, numero_versao, storage_path,
    nome_ficheiro, mime_type, tamanho_bytes, notas, uploaded_by, revisao, is_current
  ) VALUES (
    _documento_id, _workspace_id, _obra_id, _numero_versao, _storage_path,
    _nome_ficheiro, _mime_type, _tamanho_bytes, _notas, auth.uid(), NULLIF(trim(_revisao), ''), true
  ) RETURNING id INTO _versao_id;
  RETURN _versao_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_obras_documento_versao(uuid, text, text, text, bigint, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_obras_documento_versao(uuid, text, text, text, bigint, text, text) TO authenticated;
