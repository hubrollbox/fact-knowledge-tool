-- FKT Vet: puppy identity, immutable activity history, growth records and atomic conversion.
BEGIN;

ALTER TABLE public.canil_cachorros
  ADD COLUMN IF NOT EXISTS identificador_provisorio text,
  ADD COLUMN IF NOT EXISTS observacoes text;

CREATE UNIQUE INDEX IF NOT EXISTS canil_cachorros_workspace_id_id_uidx
  ON public.canil_cachorros (workspace_id, id);

DO $vet$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM public.canil_cachorros
     WHERE animal_id IS NOT NULL
     GROUP BY workspace_id, animal_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'FKT Vet migration stopped: duplicate puppy-to-animal links must be reconciled before adding uniqueness';
  END IF;
END;
$vet$;

CREATE UNIQUE INDEX IF NOT EXISTS canil_cachorros_workspace_animal_uidx
  ON public.canil_cachorros (workspace_id, animal_id)
  WHERE animal_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.canil_cachorro_pesagens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  cachorro_id uuid NOT NULL,
  data_registo date NOT NULL DEFAULT current_date,
  peso_gramas integer NOT NULL CHECK (peso_gramas > 0),
  observacoes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT canil_cachorro_pesagens_workspace_cachorro_fkey
    FOREIGN KEY (workspace_id, cachorro_id)
    REFERENCES public.canil_cachorros (workspace_id, id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_canil_cachorro_pesagens_workspace_cachorro_data
  ON public.canil_cachorro_pesagens (workspace_id, cachorro_id, data_registo DESC);

CREATE TABLE IF NOT EXISTS public.canil_cachorro_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  cachorro_id uuid NOT NULL,
  evento text NOT NULL CHECK (evento IN ('created', 'updated')),
  valores_anteriores jsonb,
  valores_novos jsonb NOT NULL,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT canil_cachorro_historico_workspace_cachorro_fkey
    FOREIGN KEY (workspace_id, cachorro_id)
    REFERENCES public.canil_cachorros (workspace_id, id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_canil_cachorro_historico_workspace_cachorro
  ON public.canil_cachorro_historico (workspace_id, cachorro_id, created_at DESC);

ALTER TABLE public.canil_cachorro_pesagens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canil_cachorro_historico ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS canil_cachorro_pesagens_select ON public.canil_cachorro_pesagens;
CREATE POLICY canil_cachorro_pesagens_select
  ON public.canil_cachorro_pesagens FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));

DROP POLICY IF EXISTS canil_cachorro_pesagens_insert ON public.canil_cachorro_pesagens;
CREATE POLICY canil_cachorro_pesagens_insert
  ON public.canil_cachorro_pesagens FOR INSERT TO authenticated
  WITH CHECK (private.workspace_can_write(workspace_id));

DROP POLICY IF EXISTS canil_cachorro_historico_select ON public.canil_cachorro_historico;
CREATE POLICY canil_cachorro_historico_select
  ON public.canil_cachorro_historico FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));

REVOKE ALL ON TABLE public.canil_cachorro_pesagens, public.canil_cachorro_historico FROM anon, PUBLIC;
REVOKE ALL ON TABLE public.canil_cachorro_pesagens, public.canil_cachorro_historico FROM authenticated;
GRANT SELECT, INSERT ON TABLE public.canil_cachorro_pesagens TO authenticated;
GRANT SELECT ON TABLE public.canil_cachorro_historico TO authenticated;

CREATE OR REPLACE FUNCTION public.canil_log_cachorro_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.canil_cachorro_historico
      (workspace_id, cachorro_id, evento, valores_novos, actor_id)
    VALUES
      (NEW.workspace_id, NEW.id, 'created', to_jsonb(NEW), auth.uid());
    RETURN NEW;
  END IF;

  IF to_jsonb(OLD) IS DISTINCT FROM to_jsonb(NEW) THEN
    INSERT INTO public.canil_cachorro_historico
      (workspace_id, cachorro_id, evento, valores_anteriores, valores_novos, actor_id)
    VALUES
      (NEW.workspace_id, NEW.id, 'updated', to_jsonb(OLD), to_jsonb(NEW), auth.uid());
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.canil_log_cachorro_history() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS canil_cachorro_history_insert ON public.canil_cachorros;
CREATE TRIGGER canil_cachorro_history_insert
  AFTER INSERT ON public.canil_cachorros
  FOR EACH ROW EXECUTE FUNCTION public.canil_log_cachorro_history();

DROP TRIGGER IF EXISTS canil_cachorro_history_update ON public.canil_cachorros;
CREATE TRIGGER canil_cachorro_history_update
  AFTER UPDATE ON public.canil_cachorros
  FOR EACH ROW EXECUTE FUNCTION public.canil_log_cachorro_history();

CREATE OR REPLACE FUNCTION public.canil_validate_cachorro_state_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.estado IS NOT DISTINCT FROM OLD.estado THEN
    RETURN NEW;
  END IF;

  IF OLD.estado = 'disponivel' AND NEW.estado IN ('reservado', 'vendido', 'obito') THEN
    RETURN NEW;
  END IF;

  IF OLD.estado = 'reservado' AND NEW.estado IN ('disponivel', 'vendido', 'obito') THEN
    RETURN NEW;
  END IF;

  IF OLD.estado = 'vendido' AND NEW.estado = 'disponivel' THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Transição de estado não permitida: % → %', OLD.estado, NEW.estado
    USING ERRCODE = '23514';
END;
$$;

REVOKE ALL ON FUNCTION public.canil_validate_cachorro_state_transition() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS canil_cachorro_validate_state_transition ON public.canil_cachorros;
CREATE TRIGGER canil_cachorro_validate_state_transition
  BEFORE UPDATE OF estado ON public.canil_cachorros
  FOR EACH ROW EXECUTE FUNCTION public.canil_validate_cachorro_state_transition();

CREATE OR REPLACE FUNCTION public.canil_converter_cachorro_em_animal(
  p_cachorro_id uuid,
  p_nome text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  _cachorro public.canil_cachorros%ROWTYPE;
  _animal_id uuid;
BEGIN
  IF nullif(btrim(p_nome), '') IS NULL THEN
    RAISE EXCEPTION 'O nome do animal é obrigatório'
      USING ERRCODE = '23514';
  END IF;

  SELECT *
    INTO _cachorro
    FROM public.canil_cachorros
   WHERE id = p_cachorro_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cachorro não encontrado ou sem acesso'
      USING ERRCODE = 'P0002';
  END IF;

  IF _cachorro.animal_id IS NOT NULL THEN
    RETURN _cachorro.animal_id;
  END IF;

  INSERT INTO public.canil_animais
    (workspace_id, nome, sexo, observacoes)
  VALUES
    (_cachorro.workspace_id, btrim(p_nome), _cachorro.sexo, _cachorro.observacoes)
  RETURNING id INTO _animal_id;

  UPDATE public.canil_cachorros
     SET animal_id = _animal_id
   WHERE id = p_cachorro_id
     AND workspace_id = _cachorro.workspace_id;

  RETURN _animal_id;
END;
$$;

REVOKE ALL ON FUNCTION public.canil_converter_cachorro_em_animal(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.canil_converter_cachorro_em_animal(uuid, text) TO authenticated;

COMMIT;
