BEGIN;

-- A Core Viewer may be assigned to Inspect for read-only access. This role is
-- intentionally excluded from every operational write predicate.
ALTER TABLE public.inspect_establishment_memberships
  DROP CONSTRAINT IF EXISTS inspect_establishment_memberships_role_check;
ALTER TABLE public.inspect_establishment_memberships
  ADD CONSTRAINT inspect_establishment_memberships_role_check
  CHECK (role = ANY (ARRAY['manager'::text, 'haccp_responsible'::text, 'staff'::text, 'viewer'::text]));
COMMENT ON CONSTRAINT inspect_establishment_memberships_role_check
  ON public.inspect_establishment_memberships
  IS 'Inspect roles: manager and HACCP responsible manage controls; staff performs assigned tasks; viewer has read-only access.';

CREATE OR REPLACE FUNCTION private.inspect_can_read_establishment_history(
  _organisation_id uuid,
  _establishment_id uuid
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth'
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_establishment_memberships m
      JOIN public.inspect_organisations io
        ON io.id = m.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id = m.establishment_id
       AND e.inspect_organisation_id = m.inspect_organisation_id
      JOIN public.workspaces w
        ON w.id = io.workspace_id
      WHERE m.inspect_organisation_id = _organisation_id
        AND m.establishment_id = _establishment_id
        AND m.user_id = (SELECT auth.uid())
        AND m.role IN ('manager', 'haccp_responsible', 'viewer')
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
        AND (
          w.user_id = m.user_id
          OR EXISTS (
            SELECT 1
            FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = m.user_id
          )
        )
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_manage_establishment_membership(
  _organisation_id uuid,
  _establishment_id uuid,
  _target_user_id uuid,
  _target_role text,
  _operation text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth', 'private'
AS $function$
DECLARE
  _workspace_id uuid;
  _actor_id uuid := (SELECT auth.uid());
  _core_role text;
BEGIN
  IF _actor_id IS NULL
    OR _target_user_id IS NULL
    OR _target_user_id = _actor_id
    OR _operation IS NULL
    OR _operation NOT IN ('grant', 'revoke')
    OR _target_role IS NULL
    OR _target_role NOT IN ('manager', 'haccp_responsible', 'staff', 'viewer') THEN
    RETURN false;
  END IF;

  SELECT io.workspace_id
    INTO _workspace_id
  FROM public.inspect_organisations io
  JOIN public.inspect_establishments e
    ON e.inspect_organisation_id = io.id
  WHERE io.id = _organisation_id
    AND e.id = _establishment_id
    AND (
      _operation = 'revoke'
      OR (io.status = 'active' AND e.status = 'active')
    );

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  PERFORM 1
  FROM public.inspect_establishments e
  WHERE e.id = _establishment_id
    AND e.inspect_organisation_id = _organisation_id
  FOR UPDATE;

  _core_role := private.workspace_role_for_current_user(_workspace_id);

  IF _operation = 'grant' THEN
    IF NOT (
      EXISTS (
        SELECT 1 FROM public.workspaces w
        WHERE w.id = _workspace_id AND w.user_id = _target_user_id
      )
      OR EXISTS (
        SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = _workspace_id
          AND wm.user_id = _target_user_id
      )
    ) THEN
      RETURN false;
    END IF;

    IF _target_role = 'manager' THEN
      RETURN _core_role IN ('owner', 'admin')
        AND NOT EXISTS (
          SELECT 1
          FROM public.inspect_establishment_memberships m
          WHERE m.inspect_organisation_id = _organisation_id
            AND m.establishment_id = _establishment_id
            AND m.role = 'manager'
            AND m.valid_from <= clock_timestamp()
            AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
            AND EXISTS (
              SELECT 1
              FROM public.workspaces w
              WHERE w.id = _workspace_id
                AND (
                  w.user_id = m.user_id
                  OR EXISTS (
                    SELECT 1 FROM public.workspace_members wm
                    WHERE wm.workspace_id = w.id AND wm.user_id = m.user_id
                  )
                )
            )
        );
    END IF;

    RETURN private.inspect_has_active_establishment_role(
      _organisation_id, _establishment_id, ARRAY['manager']::text[]
    );
  END IF;

  IF _target_role = 'manager' THEN
    RETURN _core_role IN ('owner', 'admin');
  END IF;

  -- Only an active Inspect manager may revoke lower roles. This check is
  -- intentionally independent of organisation/establishment status.
  RETURN EXISTS (
    SELECT 1
    FROM public.inspect_establishment_memberships m
    JOIN public.inspect_organisations io ON io.id = m.inspect_organisation_id
    JOIN public.workspaces w ON w.id = io.workspace_id
    WHERE m.inspect_organisation_id = _organisation_id
      AND m.establishment_id = _establishment_id
      AND m.user_id = _actor_id
      AND m.role = 'manager'
      AND m.valid_from <= clock_timestamp()
      AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
      AND (
        w.user_id = _actor_id
        OR EXISTS (
          SELECT 1 FROM public.workspace_members wm
          WHERE wm.workspace_id = w.id AND wm.user_id = _actor_id
        )
      )
  );
END;
$function$;

-- Managers/HACCP responsible and Inspect viewers can read these catalogues;
-- staff retains its established operational access.
DROP POLICY IF EXISTS inspect_food_products_select ON public.inspect_food_products;
CREATE POLICY inspect_food_products_select
  ON public.inspect_food_products
  FOR SELECT
  TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
    )
  );

DROP POLICY IF EXISTS inspect_suppliers_select ON public.inspect_suppliers;
CREATE POLICY inspect_suppliers_select
  ON public.inspect_suppliers
  FOR SELECT
  TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
    )
  );

-- Traceability is a read operation. A viewer can inspect the complete lot
-- lineage without receiving the staff role or any operational write ability.
CREATE OR REPLACE FUNCTION public.inspect_get_lot_traceability(_lot_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_org uuid;
  v_establishment uuid;
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
  END IF;

  SELECT l.inspect_organisation_id,l.establishment_id
    INTO v_org,v_establishment
  FROM public.inspect_lots l
  WHERE l.id=_lot_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lote não encontrado' USING ERRCODE='P0002';
  END IF;

  IF NOT private.inspect_can_read_establishment_history(v_org,v_establishment)
    AND NOT private.inspect_has_active_establishment_role(
      v_org,v_establishment,ARRAY['staff']::text[]
    ) THEN
    RAISE EXCEPTION 'Sem acesso ao histórico deste lote' USING ERRCODE='42501';
  END IF;

  WITH RECURSIVE connected(lot_id,path,depth) AS (
    SELECT _lot_id,ARRAY[_lot_id]::uuid[],0
    UNION ALL
    SELECT edge.next_lot_id,c.path||edge.next_lot_id,c.depth+1
    FROM connected c
    CROSS JOIN LATERAL (
      SELECT t.output_lot_id AS next_lot_id
      FROM public.inspect_lot_transformation_inputs i
      JOIN public.inspect_lot_transformations t
        ON t.id=i.transformation_id
       AND t.inspect_organisation_id=i.inspect_organisation_id
       AND t.establishment_id=i.establishment_id
      WHERE i.input_lot_id=c.lot_id
        AND i.inspect_organisation_id=v_org
        AND i.establishment_id=v_establishment
      UNION
      SELECT i.input_lot_id AS next_lot_id
      FROM public.inspect_lot_transformations t
      JOIN public.inspect_lot_transformation_inputs i
        ON i.transformation_id=t.id
       AND i.inspect_organisation_id=t.inspect_organisation_id
       AND i.establishment_id=t.establishment_id
      WHERE t.output_lot_id=c.lot_id
        AND t.inspect_organisation_id=v_org
        AND t.establishment_id=v_establishment
    ) edge
    WHERE c.depth<64
      AND NOT edge.next_lot_id=ANY(c.path)
  ),
  lot_ids AS (
    SELECT DISTINCT lot_id FROM connected
  ),
  lot_data AS (
    SELECT l.id,l.internal_lot_code,l.supplier_lot_code,l.origin_type,
      l.food_product_id,fp.name AS product_name,l.supplier_id,s.display_name AS supplier_name,
      l.received_on,l.prepared_at,l.expiry_date,l.status,l.quantity,l.unit_code,l.notes,
      l.created_at,l.created_by
    FROM lot_ids x
    JOIN public.inspect_lots l ON l.id=x.lot_id
      AND l.inspect_organisation_id=v_org AND l.establishment_id=v_establishment
    JOIN public.inspect_food_products fp ON fp.id=l.food_product_id
      AND fp.inspect_organisation_id=l.inspect_organisation_id
      AND fp.establishment_id=l.establishment_id
    LEFT JOIN public.inspect_suppliers s ON s.id=l.supplier_id
      AND s.inspect_organisation_id=l.inspect_organisation_id
      AND s.establishment_id=l.establishment_id
  ),
  event_data AS (
    SELECT e.lot_id,jsonb_agg(jsonb_build_object(
      'id',e.id,'type',e.event_type,'occurred_at',e.event_at,'actor_id',e.actor_id,'payload',e.payload
    ) ORDER BY e.event_at,e.id) AS events
    FROM public.inspect_lot_events e
    JOIN lot_ids x ON x.lot_id=e.lot_id
    WHERE e.inspect_organisation_id=v_org AND e.establishment_id=v_establishment
    GROUP BY e.lot_id
  ),
  receipt_data AS (
    SELECT li.lot_id,jsonb_agg(jsonb_build_object(
      'receipt_id',r.id,'receipt_item_id',ri.id,'supplier_id',r.supplier_id,
      'supplier_name',s.display_name,'received_at',r.received_at,
      'delivery_reference',r.delivery_reference,'receipt_status',r.overall_status,
      'item_status',ri.condition_status,'quantity',li.quantity,'unit_code',li.unit_code,
      'temperature_value',ri.temperature_value,'temperature_unit',ri.temperature_unit
    ) ORDER BY r.received_at,ri.id) AS receipts
    FROM public.inspect_lot_receipt_items li
    JOIN lot_ids x ON x.lot_id=li.lot_id
    JOIN public.inspect_receipt_items ri ON ri.id=li.receipt_item_id
      AND ri.inspect_organisation_id=li.inspect_organisation_id
      AND ri.establishment_id=li.establishment_id
    JOIN public.inspect_receipts r ON r.id=ri.receipt_id
      AND r.inspect_organisation_id=ri.inspect_organisation_id
      AND r.establishment_id=ri.establishment_id
    JOIN public.inspect_suppliers s ON s.id=r.supplier_id
      AND s.inspect_organisation_id=r.inspect_organisation_id
      AND s.establishment_id=r.establishment_id
    WHERE li.inspect_organisation_id=v_org AND li.establishment_id=v_establishment
    GROUP BY li.lot_id
  ),
  transformation_data AS (
    SELECT t.id,t.output_lot_id,t.performed_at,t.performed_by,t.description,
      t.procedure_reference,t.procedure_version,
      jsonb_agg(jsonb_build_object(
        'lot_id',i.input_lot_id,'lot_code',input_lot.internal_lot_code,
        'product_name',input_product.name,'quantity',i.quantity,'unit_code',i.unit_code
      ) ORDER BY input_lot.internal_lot_code) AS inputs
    FROM public.inspect_lot_transformations t
    JOIN public.inspect_lot_transformation_inputs i
      ON i.transformation_id=t.id
     AND i.inspect_organisation_id=t.inspect_organisation_id
     AND i.establishment_id=t.establishment_id
    JOIN public.inspect_lots input_lot ON input_lot.id=i.input_lot_id
      AND input_lot.inspect_organisation_id=i.inspect_organisation_id
      AND input_lot.establishment_id=i.establishment_id
    JOIN public.inspect_food_products input_product ON input_product.id=input_lot.food_product_id
      AND input_product.inspect_organisation_id=input_lot.inspect_organisation_id
      AND input_product.establishment_id=input_lot.establishment_id
    WHERE t.inspect_organisation_id=v_org AND t.establishment_id=v_establishment
      AND (EXISTS(SELECT 1 FROM lot_ids x WHERE x.lot_id=t.output_lot_id)
        OR EXISTS(SELECT 1 FROM lot_ids x WHERE x.lot_id=i.input_lot_id))
    GROUP BY t.id
  )
  SELECT jsonb_build_object(
    'root_lot',(SELECT to_jsonb(d) FROM lot_data d WHERE d.id=_lot_id),
    'related_lots',coalesce((
      SELECT jsonb_agg(to_jsonb(d)-'created_by' ORDER BY d.internal_lot_code)
      FROM lot_data d WHERE d.id<>_lot_id
    ),'[]'::jsonb),
    'events',coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'lot_id',d.id,'lot_code',d.internal_lot_code,'event',e.events
      ) ORDER BY d.internal_lot_code)
      FROM lot_data d
      JOIN event_data e ON e.lot_id=d.id
    ),'[]'::jsonb),
    'receipts',coalesce((
      SELECT jsonb_agg(jsonb_build_object('lot_id',r.lot_id,'lot_code',d.internal_lot_code,'receipt',r.receipts)
        ORDER BY d.internal_lot_code)
      FROM receipt_data r JOIN lot_data d ON d.id=r.lot_id
    ),'[]'::jsonb),
    'transformations',coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id',t.id,'output_lot_id',t.output_lot_id,'performed_at',t.performed_at,
        'performed_by',t.performed_by,'description',t.description,
        'procedure_reference',t.procedure_reference,'procedure_version',t.procedure_version,
        'inputs',t.inputs
      ) ORDER BY t.performed_at,t.id)
      FROM transformation_data t
    ),'[]'::jsonb),
    'related_lot_count',(SELECT count(*)-1 FROM lot_data)
  )
  INTO v_result;

  RETURN v_result;
END;
$function$;

COMMENT ON FUNCTION public.inspect_get_lot_traceability(uuid)
  IS 'Read-only lot lineage query; active Inspect viewer membership is sufficient, while write RPCs continue to require operational roles.';

COMMIT;
