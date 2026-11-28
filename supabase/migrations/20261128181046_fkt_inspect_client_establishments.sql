-- FKT Inspect — Phase 2: temporal client / establishment relations.
-- Local/CI validation only. Do not apply remotely without explicit approval.

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

-- Make the extension's UUID GiST operator classes visible while defining
-- the exclusion constraint. The extension remains installed in extensions.
SET search_path TO public, extensions;

CREATE TABLE public.inspect_client_establishments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  client_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  valid_from timestamptz NOT NULL DEFAULT clock_timestamp(),
  valid_until timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,

  CONSTRAINT inspect_client_establishments_client_org_fk
    FOREIGN KEY (client_id, inspect_organisation_id)
    REFERENCES public.inspect_clients (id, inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_client_establishments_establishment_org_fk
    FOREIGN KEY (establishment_id, inspect_organisation_id)
    REFERENCES public.inspect_establishments (id, inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_client_establishments_valid_period_check
    CHECK (valid_until IS NULL OR valid_until > valid_from),
  CONSTRAINT inspect_client_establishments_no_overlap
    EXCLUDE USING gist (
      inspect_organisation_id WITH =,
      client_id WITH =,
      establishment_id WITH =,
      tstzrange(valid_from, valid_until, '[)') WITH &&
    )
);

RESET search_path;

CREATE INDEX inspect_client_establishments_client_history_idx
  ON public.inspect_client_establishments
    (inspect_organisation_id, client_id, valid_from DESC);
CREATE INDEX inspect_client_establishments_establishment_history_idx
  ON public.inspect_client_establishments
    (inspect_organisation_id, establishment_id, valid_from DESC);

-- The relation's identity and start time are immutable. An active relation
-- can only be ended once; the official end timestamp is generated server-side.
CREATE OR REPLACE FUNCTION private.inspect_guard_client_establishment_period()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.valid_from := clock_timestamp();
    NEW.valid_until := NULL;
    RETURN NEW;
  END IF;

  IF OLD.valid_until IS NOT NULL THEN
    RAISE EXCEPTION 'Uma relação terminada é imutável'
      USING ERRCODE = 'check_violation';
  END IF;

  IF (to_jsonb(NEW) - ARRAY['valid_until', 'updated_at', 'updated_by'])
     IS DISTINCT FROM
     (to_jsonb(OLD) - ARRAY['valid_until', 'updated_at', 'updated_by']) THEN
    RAISE EXCEPTION 'A identidade e o início da relação são imutáveis'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.valid_until IS NULL THEN
    RAISE EXCEPTION 'A única alteração permitida é terminar a relação'
      USING ERRCODE = 'check_violation';
  END IF;

  NEW.valid_until := clock_timestamp();
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_guard_client_establishment_period()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER inspect_client_establishments_00_temporal_guard
  BEFORE INSERT OR UPDATE ON public.inspect_client_establishments
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_client_establishment_period();

-- Reuse the Phase 1 server-side authorship trigger.
CREATE TRIGGER inspect_client_establishments_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_client_establishments
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();

-- Deny by default until Phase 3 installs reviewed grants and RLS policies.
REVOKE ALL ON TABLE public.inspect_client_establishments
  FROM PUBLIC, anon, authenticated;
ALTER TABLE public.inspect_client_establishments ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.inspect_client_establishments IS
  'Relações temporais entre clientes e estabelecimentos Inspect; histórico preservado e acesso fechado até à Fase 3.';
