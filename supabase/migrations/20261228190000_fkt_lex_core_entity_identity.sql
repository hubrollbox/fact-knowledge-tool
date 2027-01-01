BEGIN;

-- Link reusable Lex clients to the canonical Core entity identity.
ALTER TABLE public.juridico_clientes
  ADD COLUMN core_entity_id uuid;

ALTER TABLE public.juridico_clientes
  ADD CONSTRAINT juridico_clientes_core_entity_workspace_fk
  FOREIGN KEY (core_entity_id, workspace_id)
  REFERENCES public.core_entities(id, workspace_id)
  ON DELETE NO ACTION;

CREATE UNIQUE INDEX juridico_clientes_workspace_core_entity_unique
  ON public.juridico_clientes(workspace_id, core_entity_id)
  WHERE core_entity_id IS NOT NULL;

-- A process participant may refer to any Core entity, whether or not it is a client.
ALTER TABLE public.juridico_partes
  ADD COLUMN core_entity_id uuid;

ALTER TABLE public.juridico_partes
  ADD CONSTRAINT juridico_partes_core_entity_workspace_fk
  FOREIGN KEY (core_entity_id, workspace_id)
  REFERENCES public.core_entities(id, workspace_id)
  ON DELETE NO ACTION;

CREATE INDEX juridico_partes_workspace_core_entity_idx
  ON public.juridico_partes(workspace_id, core_entity_id)
  WHERE core_entity_id IS NOT NULL;

-- Preserve existing client links if a client is already linked when this migration runs.
UPDATE public.juridico_partes p
   SET core_entity_id = c.core_entity_id
  FROM public.juridico_clientes c
 WHERE p.cliente_id = c.id
   AND p.workspace_id = c.workspace_id
   AND c.core_entity_id IS NOT NULL;

CREATE OR REPLACE FUNCTION private.fkt_lex_sync_party_core_entity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  _client_entity_id uuid;
BEGIN
  IF NEW.cliente_id IS NOT NULL THEN
    SELECT c.core_entity_id
      INTO _client_entity_id
      FROM public.juridico_clientes c
     WHERE c.id = NEW.cliente_id
       AND c.workspace_id = NEW.workspace_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Cliente não encontrado neste workspace.'
        USING ERRCODE = '23503';
    END IF;

    IF _client_entity_id IS NOT NULL THEN
      IF NEW.core_entity_id IS NULL THEN
        NEW.core_entity_id := _client_entity_id;
      ELSIF NEW.core_entity_id IS DISTINCT FROM _client_entity_id THEN
        RAISE EXCEPTION 'A entidade Core não corresponde ao cliente seleccionado.'
          USING ERRCODE = '23514';
      END IF;
    ELSIF NEW.core_entity_id IS NOT NULL THEN
      RAISE EXCEPTION 'O cliente ainda não está associado a uma entidade Core.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.fkt_lex_sync_party_core_entity()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER juridico_partes_sync_core_entity
  BEFORE INSERT OR UPDATE OF cliente_id, core_entity_id, workspace_id
  ON public.juridico_partes
  FOR EACH ROW
  EXECUTE FUNCTION private.fkt_lex_sync_party_core_entity();

-- When a legacy client is linked later, propagate the identity to its existing participants.
CREATE OR REPLACE FUNCTION private.fkt_lex_propagate_client_core_entity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.core_entity_id IS DISTINCT FROM OLD.core_entity_id THEN
    IF EXISTS (
      SELECT 1
        FROM public.juridico_partes p
       WHERE p.cliente_id = NEW.id
         AND p.workspace_id = NEW.workspace_id
         AND p.core_entity_id IS NOT NULL
         AND p.core_entity_id IS DISTINCT FROM NEW.core_entity_id
    ) THEN
      RAISE EXCEPTION 'Existem intervenientes associados a outra entidade Core.'
        USING ERRCODE = '23514';
    END IF;

    UPDATE public.juridico_partes
       SET core_entity_id = NEW.core_entity_id
     WHERE cliente_id = NEW.id
       AND workspace_id = NEW.workspace_id
       AND core_entity_id IS NULL;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.fkt_lex_propagate_client_core_entity()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER juridico_clientes_propagate_core_entity
  AFTER UPDATE OF core_entity_id ON public.juridico_clientes
  FOR EACH ROW
  EXECUTE FUNCTION private.fkt_lex_propagate_client_core_entity();

-- Atomic create/update of the Core identity and its Lex client extension.
-- The function runs with the caller's grants and RLS policies.
CREATE OR REPLACE FUNCTION public.save_fkt_lex_client_entity(
  p_workspace_id uuid,
  p_cliente_id uuid,
  p_entity_type text,
  p_nome text,
  p_nif text,
  p_email text,
  p_contacto text,
  p_notas text
)
RETURNS TABLE(cliente_id uuid, core_entity_id uuid)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  _client_id uuid;
  _entity_id uuid;
  _normalized_tax_id text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  IF p_workspace_id IS NULL
     OR NOT private.workspace_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Workspace não encontrado ou sem permissões de escrita.'
      USING ERRCODE = '42501';
  END IF;

  IF p_entity_type IS NULL OR p_entity_type NOT IN ('person', 'organization') THEN
    RAISE EXCEPTION 'Tipo de entidade inválido.' USING ERRCODE = '22023';
  END IF;

  IF p_nome IS NULL OR char_length(btrim(p_nome)) NOT BETWEEN 1 AND 180 THEN
    RAISE EXCEPTION 'O nome deve ter entre 1 e 180 caracteres.'
      USING ERRCODE = '22023';
  END IF;

  _normalized_tax_id := NULLIF(regexp_replace(upper(btrim(COALESCE(p_nif, ''))), '[^[:alnum:]]', '', 'g'), '');
  IF _normalized_tax_id IS NOT NULL THEN
    -- Serialize checks for the same workspace/tax identifier to avoid races.
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(p_workspace_id::text || ':' || _normalized_tax_id, 0)
    );
  END IF;

  IF p_cliente_id IS NULL THEN
    IF _normalized_tax_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.core_entities e
       WHERE e.workspace_id = p_workspace_id
         AND NULLIF(regexp_replace(upper(btrim(COALESCE(e.tax_id, ''))), '[^[:alnum:]]', '', 'g'), '') = _normalized_tax_id
    ) THEN
      RAISE EXCEPTION 'Já existe uma entidade neste workspace com o mesmo identificador fiscal.'
        USING ERRCODE = '23505';
    END IF;

    INSERT INTO public.core_entities (
      workspace_id, entity_type, name, tax_id, email, created_by
    ) VALUES (
      p_workspace_id, p_entity_type, btrim(p_nome),
      NULLIF(btrim(p_nif), ''), NULLIF(btrim(p_email), ''), auth.uid()
    )
    RETURNING id INTO _entity_id;

    INSERT INTO public.juridico_clientes (
      workspace_id, core_entity_id, nome, nif, contacto, email, notas, created_by
    ) VALUES (
      p_workspace_id, _entity_id, btrim(p_nome),
      NULLIF(btrim(p_nif), ''), NULLIF(btrim(p_contacto), ''),
      NULLIF(btrim(p_email), ''), NULLIF(btrim(p_notas), ''), auth.uid()
    )
    RETURNING id INTO _client_id;
  ELSE
    SELECT c.id, c.core_entity_id
      INTO _client_id, _entity_id
      FROM public.juridico_clientes c
     WHERE c.id = p_cliente_id
       AND c.workspace_id = p_workspace_id
     FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Cliente não encontrado ou sem permissões neste workspace.'
        USING ERRCODE = '42501';
    END IF;

    IF _normalized_tax_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.core_entities e
       WHERE e.workspace_id = p_workspace_id
         AND e.id IS DISTINCT FROM _entity_id
         AND NULLIF(regexp_replace(upper(btrim(COALESCE(e.tax_id, ''))), '[^[:alnum:]]', '', 'g'), '') = _normalized_tax_id
    ) THEN
      RAISE EXCEPTION 'Já existe uma entidade neste workspace com o mesmo identificador fiscal.'
        USING ERRCODE = '23505';
    END IF;

    IF _entity_id IS NULL THEN
      INSERT INTO public.core_entities (
        workspace_id, entity_type, name, tax_id, email, created_by
      ) VALUES (
        p_workspace_id, p_entity_type, btrim(p_nome),
        NULLIF(btrim(p_nif), ''), NULLIF(btrim(p_email), ''), auth.uid()
      )
      RETURNING id INTO _entity_id;
    ELSE
      UPDATE public.core_entities
         SET entity_type = p_entity_type,
             name = btrim(p_nome),
             tax_id = NULLIF(btrim(p_nif), ''),
             email = NULLIF(btrim(p_email), '')
       WHERE id = _entity_id
         AND workspace_id = p_workspace_id;
    END IF;

    UPDATE public.juridico_clientes
       SET core_entity_id = _entity_id,
           nome = btrim(p_nome),
           nif = NULLIF(btrim(p_nif), ''),
           email = NULLIF(btrim(p_email), ''),
           contacto = NULLIF(btrim(p_contacto), ''),
           notas = NULLIF(btrim(p_notas), '')
     WHERE id = _client_id
       AND workspace_id = p_workspace_id;
  END IF;

  RETURN QUERY SELECT _client_id, _entity_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.save_fkt_lex_client_entity(
  uuid, uuid, text, text, text, text, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_fkt_lex_client_entity(
  uuid, uuid, text, text, text, text, text, text
) TO authenticated;

COMMENT ON FUNCTION public.save_fkt_lex_client_entity(
  uuid, uuid, text, text, text, text, text, text
) IS 'Atomically creates or updates a Core entity and its FKT Lex client extension under caller RLS policies.';

COMMENT ON COLUMN public.juridico_clientes.core_entity_id IS
  'Identidade canónica em core_entities; nullable durante a migração gradual de clientes legados.';
COMMENT ON COLUMN public.juridico_partes.core_entity_id IS
  'Identidade transversal do interveniente; pode existir sem ficha de cliente Lex.';

COMMIT;
