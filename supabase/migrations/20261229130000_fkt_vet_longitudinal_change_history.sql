-- FKT Vet: append-only history for animal and clinical-record changes.
-- Local/CI only; do not apply remotely without explicit approval.
BEGIN;

CREATE TABLE IF NOT EXISTS public.canil_eventos_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  animal_id uuid NOT NULL,
  entidade text NOT NULL CHECK (entidade IN ('animal', 'registo_clinico')),
  entidade_id uuid NOT NULL,
  evento text NOT NULL CHECK (evento IN ('created', 'updated', 'archived', 'restored', 'deleted')),
  valores_anteriores jsonb,
  valores_novos jsonb,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_canil_eventos_historico_animal
  ON public.canil_eventos_historico (workspace_id, animal_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_canil_eventos_historico_entity
  ON public.canil_eventos_historico (workspace_id, entidade, entidade_id, occurred_at DESC);

ALTER TABLE public.canil_eventos_historico ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS canil_eventos_historico_select ON public.canil_eventos_historico;
CREATE POLICY canil_eventos_historico_select
  ON public.canil_eventos_historico FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));

REVOKE ALL ON TABLE public.canil_eventos_historico FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.canil_eventos_historico TO authenticated;

CREATE OR REPLACE FUNCTION public.canil_registar_alteracao_longitudinal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  _animal_id uuid;
  _workspace_id uuid;
  _entity_id uuid;
  _old jsonb;
  _new jsonb;
  _event text;
  _entity text := TG_ARGV[0];
BEGIN
  IF TG_OP = 'DELETE' THEN
    _old := to_jsonb(OLD);
    _entity_id := (_old ->> 'id')::uuid;
    _workspace_id := (_old ->> 'workspace_id')::uuid;
    _animal_id := CASE WHEN _entity = 'animal' THEN _entity_id ELSE (_old ->> 'animal_id')::uuid END;
    _event := 'deleted';
  ELSIF TG_OP = 'INSERT' THEN
    _new := to_jsonb(NEW);
    _entity_id := (_new ->> 'id')::uuid;
    _workspace_id := (_new ->> 'workspace_id')::uuid;
    _animal_id := CASE WHEN _entity = 'animal' THEN _entity_id ELSE (_new ->> 'animal_id')::uuid END;
    _event := 'created';
    IF _entity = 'animal' AND coalesce((_new ->> 'activo')::boolean, true) = false THEN
      _event := 'archived';
    END IF;
  ELSE
    _old := to_jsonb(OLD);
    _new := to_jsonb(NEW);
    _entity_id := (_new ->> 'id')::uuid;
    _workspace_id := (_new ->> 'workspace_id')::uuid;
    _animal_id := CASE WHEN _entity = 'animal' THEN _entity_id ELSE (_new ->> 'animal_id')::uuid END;
    _event := 'updated';
    IF _entity = 'animal' AND (_old ->> 'activo') IS DISTINCT FROM (_new ->> 'activo') THEN
      _event := CASE WHEN (_new ->> 'activo')::boolean THEN 'restored' ELSE 'archived' END;
    END IF;
    IF _old IS NOT DISTINCT FROM _new THEN
      RETURN NEW;
    END IF;
  END IF;

  INSERT INTO public.canil_eventos_historico
    (workspace_id, animal_id, entidade, entidade_id, evento, valores_anteriores, valores_novos, actor_id)
  VALUES
    (_workspace_id, _animal_id, _entity, _entity_id, _event, _old, _new, auth.uid());

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.canil_registar_alteracao_longitudinal() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS canil_animais_longitudinal_insert ON public.canil_animais;
CREATE TRIGGER canil_animais_longitudinal_insert
  AFTER INSERT ON public.canil_animais
  FOR EACH ROW EXECUTE FUNCTION public.canil_registar_alteracao_longitudinal('animal');

DROP TRIGGER IF EXISTS canil_animais_longitudinal_update ON public.canil_animais;
CREATE TRIGGER canil_animais_longitudinal_update
  AFTER UPDATE ON public.canil_animais
  FOR EACH ROW EXECUTE FUNCTION public.canil_registar_alteracao_longitudinal('animal');

DROP TRIGGER IF EXISTS canil_animais_longitudinal_delete ON public.canil_animais;
CREATE TRIGGER canil_animais_longitudinal_delete
  AFTER DELETE ON public.canil_animais
  FOR EACH ROW EXECUTE FUNCTION public.canil_registar_alteracao_longitudinal('animal');

DROP TRIGGER IF EXISTS canil_clinico_longitudinal_insert ON public.canil_registos_clinicos;
CREATE TRIGGER canil_clinico_longitudinal_insert
  AFTER INSERT ON public.canil_registos_clinicos
  FOR EACH ROW EXECUTE FUNCTION public.canil_registar_alteracao_longitudinal('registo_clinico');

DROP TRIGGER IF EXISTS canil_clinico_longitudinal_update ON public.canil_registos_clinicos;
CREATE TRIGGER canil_clinico_longitudinal_update
  AFTER UPDATE ON public.canil_registos_clinicos
  FOR EACH ROW EXECUTE FUNCTION public.canil_registar_alteracao_longitudinal('registo_clinico');

DROP TRIGGER IF EXISTS canil_clinico_longitudinal_delete ON public.canil_registos_clinicos;
CREATE TRIGGER canil_clinico_longitudinal_delete
  AFTER DELETE ON public.canil_registos_clinicos
  FOR EACH ROW EXECUTE FUNCTION public.canil_registar_alteracao_longitudinal('registo_clinico');

COMMENT ON TABLE public.canil_eventos_historico IS
  'Histórico append-only de criação, alteração, arquivo, restauro e eliminação de animais e registos clínicos.';

COMMIT;
