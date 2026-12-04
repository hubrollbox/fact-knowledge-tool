-- FKT Inspect: expose only the current actor's lot-operation capabilities to the UI.
-- The RPC derives tenant scope from the lot and reuses the same server-side
-- authorization helpers and role sets as the corresponding write/read RPCs.

CREATE OR REPLACE FUNCTION public.inspect_get_lot_capabilities(_lot_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_lot public.inspect_lots%ROWTYPE;
  v_can_read boolean;
  v_active boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501';
  END IF;

  SELECT l.*
    INTO v_lot
  FROM public.inspect_lots l
  WHERE l.id = _lot_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lote não encontrado' USING ERRCODE = 'P0002';
  END IF;

  v_can_read :=
    private.inspect_can_read_establishment_history(
      v_lot.inspect_organisation_id, v_lot.establishment_id
    )
    OR private.inspect_has_active_establishment_role(
      v_lot.inspect_organisation_id, v_lot.establishment_id,
      ARRAY['staff']::text[]
    );

  IF NOT v_can_read THEN
    RAISE EXCEPTION 'Sem acesso ao histórico deste lote' USING ERRCODE = '42501';
  END IF;

  v_active := v_lot.status = 'active';

  RETURN jsonb_build_object(
    'can_read_traceability', true,
    'can_record_used',
      v_active AND private.inspect_has_active_establishment_role(
        v_lot.inspect_organisation_id, v_lot.establishment_id,
        ARRAY['manager','haccp_responsible','staff']::text[]
      ),
    'can_record_returned',
      v_active
      AND v_lot.origin_type = 'supplier'
      AND v_lot.supplier_id IS NOT NULL
      AND private.inspect_has_active_establishment_role(
        v_lot.inspect_organisation_id, v_lot.establishment_id,
        ARRAY['manager','haccp_responsible']::text[]
      ),
    'can_record_discarded',
      v_active AND private.inspect_has_active_establishment_role(
        v_lot.inspect_organisation_id, v_lot.establishment_id,
        ARRAY['manager','haccp_responsible']::text[]
      ),
    'can_open_package',
      v_active AND private.inspect_has_active_establishment_role(
        v_lot.inspect_organisation_id, v_lot.establishment_id,
        ARRAY['manager','haccp_responsible','staff']::text[]
      )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.inspect_get_lot_capabilities(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inspect_get_lot_capabilities(uuid) TO authenticated;

COMMENT ON FUNCTION public.inspect_get_lot_capabilities(uuid)
  IS 'Devolve apenas capacidades booleanas do actor autenticado para um lote; não expõe memberships e não substitui a autorização das RPCs de escrita.';
