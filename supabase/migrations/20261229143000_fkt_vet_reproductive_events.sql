-- FKT Vet: explicit reproductive events with workspace integrity and correction history.
BEGIN;

CREATE TABLE IF NOT EXISTS public.canil_eventos_reprodutivos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  animal_id uuid NOT NULL,
  parceiro_animal_id uuid,
  tipo text NOT NULL CHECK (tipo IN (
    'cio_inicio', 'cio_fim', 'acasalamento',
    'gestacao_confirmada', 'nao_gestante', 'acompanhamento_terminado'
  )),
  data_evento date NOT NULL,
  data_prevista date,
  observacoes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT canil_eventos_reprodutivos_animal_fkey
    FOREIGN KEY (workspace_id, animal_id)
    REFERENCES public.canil_animais(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT canil_eventos_reprodutivos_parceiro_fkey
    FOREIGN KEY (workspace_id, parceiro_animal_id)
    REFERENCES public.canil_animais(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT canil_eventos_reprodutivos_parceiro_distinto
    CHECK (parceiro_animal_id IS NULL OR parceiro_animal_id <> animal_id),
  CONSTRAINT canil_eventos_reprodutivos_data_prevista_check
    CHECK (data_prevista IS NULL OR data_prevista >= data_evento),
  CONSTRAINT canil_eventos_reprodutivos_acasalamento_parceiro
    CHECK ((tipo = 'acasalamento' AND parceiro_animal_id IS NOT NULL) OR (tipo <> 'acasalamento' AND parceiro_animal_id IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_canil_eventos_reprodutivos_workspace_data
  ON public.canil_eventos_reprodutivos(workspace_id, data_evento DESC);
CREATE INDEX IF NOT EXISTS idx_canil_eventos_reprodutivos_animal_data
  ON public.canil_eventos_reprodutivos(workspace_id, animal_id, data_evento DESC);
CREATE INDEX IF NOT EXISTS idx_canil_eventos_reprodutivos_parceiro
  ON public.canil_eventos_reprodutivos(workspace_id, parceiro_animal_id, data_evento DESC)
  WHERE parceiro_animal_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.canil_eventos_reprodutivos_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  evento_id uuid NOT NULL,
  valores_anteriores jsonb NOT NULL,
  valores_novos jsonb NOT NULL,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT canil_eventos_reprodutivos_historico_evento_fkey
    FOREIGN KEY (evento_id) REFERENCES public.canil_eventos_reprodutivos(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_canil_eventos_reprodutivos_historico_evento
  ON public.canil_eventos_reprodutivos_historico(workspace_id, evento_id, occurred_at DESC);

CREATE OR REPLACE FUNCTION public.canil_validate_evento_reprodutivo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  _animal_sexo text;
  _parceiro_sexo text;
  _same_animal boolean := false;
  _same_partner boolean := false;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id THEN
      RAISE EXCEPTION 'Não é permitido mover eventos reprodutivos entre workspaces';
    END IF;
    _same_animal := NEW.animal_id = OLD.animal_id;
    _same_partner := NEW.parceiro_animal_id IS NOT DISTINCT FROM OLD.parceiro_animal_id;
  END IF;

  SELECT sexo INTO _animal_sexo
  FROM public.canil_animais
  WHERE workspace_id = NEW.workspace_id AND id = NEW.animal_id
    AND (_same_animal OR activo = true);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'O animal principal não existe, não tem o sexo exigido ou não pertence ao workspace'
      USING ERRCODE = '23503';
  END IF;
  IF _animal_sexo IS DISTINCT FROM 'femea' THEN
    RAISE EXCEPTION 'O animal principal dos eventos reprodutivos tem de estar registado como fêmea'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.tipo = 'acasalamento' THEN
    SELECT sexo INTO _parceiro_sexo
    FROM public.canil_animais
    WHERE workspace_id = NEW.workspace_id AND id = NEW.parceiro_animal_id
      AND (_same_partner OR activo = true);
    IF NOT FOUND OR _parceiro_sexo IS DISTINCT FROM 'macho' THEN
      RAISE EXCEPTION 'O parceiro de acasalamento tem de ser um macho do mesmo workspace'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := COALESCE(NEW.created_by, auth.uid());
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS canil_eventos_reprodutivos_validate ON public.canil_eventos_reprodutivos;
CREATE TRIGGER canil_eventos_reprodutivos_validate
BEFORE INSERT OR UPDATE ON public.canil_eventos_reprodutivos
FOR EACH ROW EXECUTE FUNCTION public.canil_validate_evento_reprodutivo();

CREATE OR REPLACE FUNCTION public.canil_log_evento_reprodutivo_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  INSERT INTO public.canil_eventos_reprodutivos_historico
    (workspace_id, evento_id, valores_anteriores, valores_novos, actor_id)
  VALUES
    (NEW.workspace_id, NEW.id, to_jsonb(OLD), to_jsonb(NEW), auth.uid());
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS canil_eventos_reprodutivos_history ON public.canil_eventos_reprodutivos;
CREATE TRIGGER canil_eventos_reprodutivos_history
AFTER UPDATE ON public.canil_eventos_reprodutivos
FOR EACH ROW EXECUTE FUNCTION public.canil_log_evento_reprodutivo_update();

REVOKE ALL ON FUNCTION public.canil_validate_evento_reprodutivo() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.canil_log_evento_reprodutivo_update() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.canil_eventos_reprodutivos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canil_eventos_reprodutivos_historico ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS canil_eventos_reprodutivos_select ON public.canil_eventos_reprodutivos;
CREATE POLICY canil_eventos_reprodutivos_select ON public.canil_eventos_reprodutivos
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
DROP POLICY IF EXISTS canil_eventos_reprodutivos_insert ON public.canil_eventos_reprodutivos;
CREATE POLICY canil_eventos_reprodutivos_insert ON public.canil_eventos_reprodutivos
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS canil_eventos_reprodutivos_update ON public.canil_eventos_reprodutivos;
CREATE POLICY canil_eventos_reprodutivos_update ON public.canil_eventos_reprodutivos
  FOR UPDATE TO authenticated USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
GRANT SELECT, INSERT, UPDATE ON public.canil_eventos_reprodutivos TO authenticated;
REVOKE ALL ON public.canil_eventos_reprodutivos FROM anon;

DROP POLICY IF EXISTS canil_eventos_reprodutivos_historico_select ON public.canil_eventos_reprodutivos_historico;
CREATE POLICY canil_eventos_reprodutivos_historico_select ON public.canil_eventos_reprodutivos_historico
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
DROP POLICY IF EXISTS canil_eventos_reprodutivos_historico_insert ON public.canil_eventos_reprodutivos_historico;
CREATE POLICY canil_eventos_reprodutivos_historico_insert ON public.canil_eventos_reprodutivos_historico
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));

REVOKE ALL ON public.canil_eventos_reprodutivos_historico FROM anon, authenticated;
GRANT SELECT ON public.canil_eventos_reprodutivos_historico TO authenticated;

COMMIT;
