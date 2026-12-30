-- FKT Vet: workspace-scoped accommodation facilities, spaces and transactional capacity.
BEGIN;

CREATE TABLE public.canil_instalacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  nome text NOT NULL CHECK (length(trim(nome)) > 0),
  descricao text,
  activo boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT canil_instalacoes_workspace_id_unique UNIQUE (workspace_id, id)
);

CREATE TABLE public.canil_espacos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  instalacao_id uuid NOT NULL,
  nome text NOT NULL CHECK (length(trim(nome)) > 0),
  capacidade integer NOT NULL DEFAULT 1 CHECK (capacidade > 0),
  estado text NOT NULL DEFAULT 'operacional'
    CHECK (estado IN ('operacional', 'manutencao', 'inactivo')),
  descricao text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT canil_espacos_instalacao_fkey
    FOREIGN KEY (workspace_id, instalacao_id)
    REFERENCES public.canil_instalacoes(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT canil_espacos_workspace_id_unique UNIQUE (workspace_id, id)
);

ALTER TABLE public.canil_reservas
  ADD COLUMN espaco_id uuid;

ALTER TABLE public.canil_reservas
  ADD CONSTRAINT canil_reservas_espaco_fkey
  FOREIGN KEY (workspace_id, espaco_id)
  REFERENCES public.canil_espacos(workspace_id, id) ON DELETE RESTRICT;

CREATE INDEX idx_canil_instalacoes_workspace_activo
  ON public.canil_instalacoes(workspace_id, activo);
CREATE INDEX idx_canil_espacos_workspace_instalacao
  ON public.canil_espacos(workspace_id, instalacao_id, estado);
CREATE INDEX idx_canil_reservas_workspace_espaco_periodo
  ON public.canil_reservas(workspace_id, espaco_id, data_entrada, data_saida)
  WHERE espaco_id IS NOT NULL AND estado NOT IN ('cancelada', 'checkout');

CREATE TABLE public.canil_reservas_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  reserva_id uuid NOT NULL REFERENCES public.canil_reservas(id) ON DELETE RESTRICT,
  evento text NOT NULL CHECK (evento IN ('criada', 'alterada')),
  valores_anteriores jsonb,
  valores_novos jsonb NOT NULL,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_canil_reservas_historico_reserva
  ON public.canil_reservas_historico(workspace_id, reserva_id, occurred_at DESC);

CREATE OR REPLACE FUNCTION public.canil_validate_reserva_espaco()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  _capacidade integer;
  _ocupacao_maxima integer;
BEGIN
  IF NEW.data_saida <= NEW.data_entrada THEN
    RAISE EXCEPTION 'A data de saída tem de ser posterior à data de entrada'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.espaco_id IS NULL THEN
    IF TG_OP = 'UPDATE' THEN
      IF OLD.espaco_id IS NOT NULL THEN
        RAISE EXCEPTION 'Não é permitido retirar o espaço de uma reserva já associada';
      END IF;
    ELSIF EXISTS (
      SELECT 1
      FROM public.canil_espacos e
      JOIN public.canil_instalacoes i
        ON i.workspace_id = e.workspace_id AND i.id = e.instalacao_id
      WHERE e.workspace_id = NEW.workspace_id
        AND e.estado = 'operacional'
        AND i.activo = true
    ) THEN
      RAISE EXCEPTION 'É obrigatório seleccionar um espaço de alojamento quando existem espaços operacionais'
        USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.estado IN ('cancelada', 'checkout') THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.workspace_id::text || ':' || NEW.espaco_id::text, 0));

  SELECT e.capacidade
    INTO _capacidade
  FROM public.canil_espacos e
  JOIN public.canil_instalacoes i
    ON i.workspace_id = e.workspace_id AND i.id = e.instalacao_id
  WHERE e.workspace_id = NEW.workspace_id
    AND e.id = NEW.espaco_id
    AND e.estado = 'operacional'
    AND i.activo = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'O espaço não existe, não está operacional ou pertence a outra instalação/workspace'
      USING ERRCODE = '23503';
  END IF;

  WITH eventos AS (
    SELECT GREATEST(r.data_entrada, NEW.data_entrada) AS data, 1 AS delta
    FROM public.canil_reservas r
    WHERE r.workspace_id = NEW.workspace_id
      AND r.espaco_id = NEW.espaco_id
      AND r.estado NOT IN ('cancelada', 'checkout')
      AND r.data_entrada < NEW.data_saida
      AND r.data_saida > NEW.data_entrada
      AND r.id IS DISTINCT FROM NEW.id
    UNION ALL
    SELECT LEAST(r.data_saida, NEW.data_saida) AS data, -1 AS delta
    FROM public.canil_reservas r
    WHERE r.workspace_id = NEW.workspace_id
      AND r.espaco_id = NEW.espaco_id
      AND r.estado NOT IN ('cancelada', 'checkout')
      AND r.data_entrada < NEW.data_saida
      AND r.data_saida > NEW.data_entrada
      AND r.id IS DISTINCT FROM NEW.id
  ), por_data AS (
    SELECT data, sum(delta) AS delta
    FROM eventos
    GROUP BY data
  ), ocupacao AS (
    SELECT sum(delta) OVER (ORDER BY data ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS total
    FROM por_data
  )
  SELECT COALESCE(max(total), 0)::integer
    INTO _ocupacao_maxima
  FROM ocupacao;

  IF _ocupacao_maxima >= _capacidade THEN
    RAISE EXCEPTION 'O espaço não tem capacidade disponível para o período seleccionado (capacidade: %, ocupação máxima: %)',
      _capacidade, _ocupacao_maxima
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS canil_reservas_validate_espaco ON public.canil_reservas;
CREATE TRIGGER canil_reservas_validate_espaco
BEFORE INSERT OR UPDATE OF workspace_id, espaco_id, data_entrada, data_saida, estado
ON public.canil_reservas
FOR EACH ROW EXECUTE FUNCTION public.canil_validate_reserva_espaco();

CREATE OR REPLACE FUNCTION public.canil_log_reserva_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  INSERT INTO public.canil_reservas_historico
    (workspace_id, reserva_id, evento, valores_anteriores, valores_novos, actor_id)
  VALUES (
    NEW.workspace_id,
    NEW.id,
    CASE WHEN TG_OP = 'INSERT' THEN 'criada' ELSE 'alterada' END,
    CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END,
    to_jsonb(NEW),
    auth.uid()
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS canil_reservas_history ON public.canil_reservas;
CREATE TRIGGER canil_reservas_history
AFTER INSERT OR UPDATE ON public.canil_reservas
FOR EACH ROW EXECUTE FUNCTION public.canil_log_reserva_history();

CREATE OR REPLACE FUNCTION public.canil_set_accommodation_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER canil_instalacoes_updated_at
BEFORE UPDATE ON public.canil_instalacoes
FOR EACH ROW EXECUTE FUNCTION public.canil_set_accommodation_updated_at();
CREATE TRIGGER canil_espacos_updated_at
BEFORE UPDATE ON public.canil_espacos
FOR EACH ROW EXECUTE FUNCTION public.canil_set_accommodation_updated_at();

CREATE OR REPLACE FUNCTION public.canil_validate_espaco_capacity_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  _ocupacao_maxima integer;
BEGIN
  IF NEW.capacidade IS NOT DISTINCT FROM OLD.capacidade THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.workspace_id::text || ':' || NEW.id::text, 0));

  WITH eventos AS (
    SELECT data_entrada AS data, 1 AS delta
    FROM public.canil_reservas
    WHERE workspace_id = NEW.workspace_id
      AND espaco_id = NEW.id
      AND estado NOT IN ('cancelada', 'checkout')
    UNION ALL
    SELECT data_saida AS data, -1 AS delta
    FROM public.canil_reservas
    WHERE workspace_id = NEW.workspace_id
      AND espaco_id = NEW.id
      AND estado NOT IN ('cancelada', 'checkout')
  ), por_data AS (
    SELECT data, sum(delta) AS delta
    FROM eventos
    GROUP BY data
  ), ocupacao AS (
    SELECT sum(delta) OVER (ORDER BY data ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS total
    FROM por_data
  )
  SELECT COALESCE(max(total), 0)::integer INTO _ocupacao_maxima FROM ocupacao;

  IF _ocupacao_maxima > NEW.capacidade THEN
    RAISE EXCEPTION 'A capacidade não pode ser reduzida abaixo da ocupação já reservada (ocupação máxima: %, nova capacidade: %)',
      _ocupacao_maxima, NEW.capacidade
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER canil_espacos_capacity_guard
BEFORE UPDATE OF capacidade ON public.canil_espacos
FOR EACH ROW EXECUTE FUNCTION public.canil_validate_espaco_capacity_change();

CREATE OR REPLACE FUNCTION public.canil_prevent_accommodation_workspace_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id THEN
    RAISE EXCEPTION 'Não é permitido mover instalações ou espaços entre workspaces';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER canil_instalacoes_workspace_immutable
BEFORE UPDATE OF workspace_id ON public.canil_instalacoes
FOR EACH ROW EXECUTE FUNCTION public.canil_prevent_accommodation_workspace_change();
CREATE TRIGGER canil_espacos_workspace_immutable
BEFORE UPDATE OF workspace_id ON public.canil_espacos
FOR EACH ROW EXECUTE FUNCTION public.canil_prevent_accommodation_workspace_change();

ALTER TABLE public.canil_instalacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canil_espacos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canil_reservas_historico ENABLE ROW LEVEL SECURITY;

CREATE POLICY canil_instalacoes_select ON public.canil_instalacoes
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY canil_instalacoes_insert ON public.canil_instalacoes
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_instalacoes_update ON public.canil_instalacoes
  FOR UPDATE TO authenticated USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

CREATE POLICY canil_espacos_select ON public.canil_espacos
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY canil_espacos_insert ON public.canil_espacos
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_espacos_update ON public.canil_espacos
  FOR UPDATE TO authenticated USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

CREATE POLICY canil_reservas_historico_select ON public.canil_reservas_historico
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));

REVOKE ALL ON FUNCTION public.canil_validate_reserva_espaco() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.canil_log_reserva_history() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.canil_prevent_accommodation_workspace_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.canil_set_accommodation_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.canil_validate_espaco_capacity_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.canil_instalacoes, public.canil_espacos, public.canil_reservas_historico FROM anon, PUBLIC;
GRANT SELECT, INSERT, UPDATE ON public.canil_instalacoes, public.canil_espacos TO authenticated;
GRANT SELECT ON public.canil_reservas_historico TO authenticated;

COMMIT;
