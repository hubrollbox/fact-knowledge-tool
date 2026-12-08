-- Veterinary records are paid module data: workspace membership alone is not sufficient.
-- Keep existing rows intact; only change the SELECT boundary.
BEGIN;

DROP POLICY IF EXISTS canil_animais_select ON public.canil_animais;
CREATE POLICY canil_animais_select
ON public.canil_animais
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  AND private.workspace_module_is_active(workspace_id, 'canil')
);

DROP POLICY IF EXISTS canil_clinico_select ON public.canil_registos_clinicos;
CREATE POLICY canil_clinico_select
ON public.canil_registos_clinicos
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  AND private.workspace_module_is_active(workspace_id, 'canil')
);

DROP POLICY IF EXISTS canil_ninhadas_select ON public.canil_ninhadas;
CREATE POLICY canil_ninhadas_select
ON public.canil_ninhadas
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  AND private.workspace_module_is_active(workspace_id, 'canil')
);

DROP POLICY IF EXISTS canil_cachorros_select ON public.canil_cachorros;
CREATE POLICY canil_cachorros_select
ON public.canil_cachorros
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  AND private.workspace_module_is_active(workspace_id, 'canil')
);

DROP POLICY IF EXISTS canil_reservas_select ON public.canil_reservas;
CREATE POLICY canil_reservas_select
ON public.canil_reservas
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  AND private.workspace_module_is_active(workspace_id, 'canil')
);

COMMENT ON POLICY canil_animais_select ON public.canil_animais IS
  'Veterinary animal records require workspace read access and active Vet module subscription.';
COMMENT ON POLICY canil_clinico_select ON public.canil_registos_clinicos IS
  'Veterinary clinical records require workspace read access and active Vet module subscription.';
COMMENT ON POLICY canil_ninhadas_select ON public.canil_ninhadas IS
  'Veterinary litter records require workspace read access and active Vet module subscription.';
COMMENT ON POLICY canil_cachorros_select ON public.canil_cachorros IS
  'Veterinary puppy records require workspace read access and active Vet module subscription.';
COMMENT ON POLICY canil_reservas_select ON public.canil_reservas IS
  'Veterinary reservation records require workspace read access and active Vet module subscription.';

COMMIT;
