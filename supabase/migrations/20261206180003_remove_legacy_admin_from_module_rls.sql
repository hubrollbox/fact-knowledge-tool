-- Remove legacy Core role 'admin' from active module RLS policies.
-- All operational writes resolve through the central Core role helper, which
-- admits only the workspace Owner and Editor after the role-boundary migration.
BEGIN;

DROP POLICY IF EXISTS alertas_delete ON public.alertas;
CREATE POLICY alertas_delete
  ON public.alertas FOR DELETE TO authenticated
  USING (
    ((user_id IS NULL) OR user_id = auth.uid())
    AND private.workspace_can_write(workspace_id)
  );

DROP POLICY IF EXISTS alertas_insert ON public.alertas;
CREATE POLICY alertas_insert
  ON public.alertas FOR INSERT TO authenticated
  WITH CHECK (private.workspace_can_write(workspace_id));

DROP POLICY IF EXISTS alertas_select_recipient ON public.alertas;
CREATE POLICY alertas_select_recipient
  ON public.alertas FOR SELECT TO authenticated
  USING (
    ((user_id IS NULL) OR user_id = auth.uid())
    AND private.workspace_can_read(workspace_id)
  );

DROP POLICY IF EXISTS alertas_update ON public.alertas;
CREATE POLICY alertas_update
  ON public.alertas FOR UPDATE TO authenticated
  USING (
    (user_id = auth.uid() AND private.workspace_can_read(workspace_id))
    OR (user_id IS NULL AND private.workspace_can_write(workspace_id))
  )
  WITH CHECK (
    (user_id = auth.uid() AND private.workspace_can_read(workspace_id))
    OR (user_id IS NULL AND private.workspace_can_write(workspace_id))
  );

-- FKT Vet
DROP POLICY IF EXISTS "canil_animais_select" ON public.canil_animais;
CREATE POLICY "canil_animais_select" ON public.canil_animais
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));

DROP POLICY IF EXISTS canil_animais_delete ON public.canil_animais;
CREATE POLICY canil_animais_delete ON public.canil_animais
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS canil_animais_insert ON public.canil_animais;
CREATE POLICY canil_animais_insert ON public.canil_animais
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS canil_animais_update ON public.canil_animais;
CREATE POLICY canil_animais_update ON public.canil_animais
  FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

DROP POLICY IF EXISTS "canil_cachorros_select" ON public.canil_cachorros;
CREATE POLICY "canil_cachorros_select" ON public.canil_cachorros
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));

DROP POLICY IF EXISTS canil_cachorros_delete ON public.canil_cachorros;
CREATE POLICY canil_cachorros_delete ON public.canil_cachorros
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS canil_cachorros_insert ON public.canil_cachorros;
CREATE POLICY canil_cachorros_insert ON public.canil_cachorros
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS canil_cachorros_update ON public.canil_cachorros;
CREATE POLICY canil_cachorros_update ON public.canil_cachorros
  FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

DROP POLICY IF EXISTS "canil_ninhadas_select" ON public.canil_ninhadas;
CREATE POLICY "canil_ninhadas_select" ON public.canil_ninhadas
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));

DROP POLICY IF EXISTS canil_ninhadas_delete ON public.canil_ninhadas;
CREATE POLICY canil_ninhadas_delete ON public.canil_ninhadas
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS canil_ninhadas_insert ON public.canil_ninhadas;
CREATE POLICY canil_ninhadas_insert ON public.canil_ninhadas
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS canil_ninhadas_update ON public.canil_ninhadas;
CREATE POLICY canil_ninhadas_update ON public.canil_ninhadas
  FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

DROP POLICY IF EXISTS "canil_clinico_select" ON public.canil_registos_clinicos;
CREATE POLICY "canil_clinico_select" ON public.canil_registos_clinicos
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));

DROP POLICY IF EXISTS canil_clinico_delete ON public.canil_registos_clinicos;
CREATE POLICY canil_clinico_delete ON public.canil_registos_clinicos
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS canil_clinico_insert ON public.canil_registos_clinicos;
CREATE POLICY canil_clinico_insert ON public.canil_registos_clinicos
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS canil_clinico_update ON public.canil_registos_clinicos;
CREATE POLICY canil_clinico_update ON public.canil_registos_clinicos
  FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

DROP POLICY IF EXISTS "canil_reservas_select" ON public.canil_reservas;
CREATE POLICY "canil_reservas_select" ON public.canil_reservas
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));

DROP POLICY IF EXISTS canil_reservas_delete ON public.canil_reservas;
CREATE POLICY canil_reservas_delete ON public.canil_reservas
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS canil_reservas_insert ON public.canil_reservas;
CREATE POLICY canil_reservas_insert ON public.canil_reservas
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS canil_reservas_update ON public.canil_reservas;
CREATE POLICY canil_reservas_update ON public.canil_reservas
  FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

-- FKT Dev
DROP POLICY IF EXISTS "Members can view adrs in their workspace" ON public.dev_adrs;
CREATE POLICY "Members can view adrs in their workspace" ON public.dev_adrs
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));

DROP POLICY IF EXISTS dev_adrs_delete ON public.dev_adrs;
CREATE POLICY dev_adrs_delete ON public.dev_adrs
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS dev_adrs_insert ON public.dev_adrs;
CREATE POLICY dev_adrs_insert ON public.dev_adrs
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS dev_adrs_update ON public.dev_adrs;
CREATE POLICY dev_adrs_update ON public.dev_adrs
  FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

DROP POLICY IF EXISTS "Members can view issues in their workspace" ON public.dev_issues;
CREATE POLICY "Members can view issues in their workspace" ON public.dev_issues
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));

DROP POLICY IF EXISTS dev_issues_delete ON public.dev_issues;
CREATE POLICY dev_issues_delete ON public.dev_issues
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS dev_issues_insert ON public.dev_issues;
CREATE POLICY dev_issues_insert ON public.dev_issues
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS dev_issues_update ON public.dev_issues;
CREATE POLICY dev_issues_update ON public.dev_issues
  FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

DROP POLICY IF EXISTS "Members can view projectos in their workspace" ON public.dev_projectos;
CREATE POLICY "Members can view projectos in their workspace" ON public.dev_projectos
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));

DROP POLICY IF EXISTS dev_projectos_delete ON public.dev_projectos;
CREATE POLICY dev_projectos_delete ON public.dev_projectos
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS dev_projectos_insert ON public.dev_projectos;
CREATE POLICY dev_projectos_insert ON public.dev_projectos
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
DROP POLICY IF EXISTS dev_projectos_update ON public.dev_projectos;
CREATE POLICY dev_projectos_update ON public.dev_projectos
  FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

-- Inspect: the Core Owner may administer the organisation; establishment
-- history is separately governed by active Inspect assignments + valid Core role.
DROP POLICY IF EXISTS inspect_establishment_memberships_select ON public.inspect_establishment_memberships;
CREATE POLICY inspect_establishment_memberships_select
  ON public.inspect_establishment_memberships FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_establishment_memberships.inspect_organisation_id
        AND (
          private.workspace_role_for_current_user(io.workspace_id) = 'owner'
          OR private.inspect_can_read_establishment_history(
            inspect_establishment_memberships.inspect_organisation_id,
            inspect_establishment_memberships.establishment_id
          )
        )
    )
  );

DROP POLICY IF EXISTS inspect_organisations_update ON public.inspect_organisations;
CREATE POLICY inspect_organisations_update
  ON public.inspect_organisations FOR UPDATE TO authenticated
  USING (private.workspace_role_for_current_user(workspace_id) = 'owner')
  WITH CHECK (private.workspace_role_for_current_user(workspace_id) = 'owner');

-- Keep Works trigger and RPC validation aligned with the same Core roles.
DO $remove_legacy_admin_from_works$
DECLARE
  signature regprocedure;
  original text;
  definition text;
BEGIN
  FOREACH signature IN ARRAY ARRAY[
    'private.notificar_comentario_obras_acao()'::regprocedure,
    'private.validar_obras_actividade()'::regprocedure,
    'private.validar_responsavel_obras_acao()'::regprocedure,
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  ]
  LOOP
    original := pg_get_functiondef(signature);
    IF position('wm.role IN (''admin'',''editor'')' IN original) > 0
       OR position('wm.role IN (''owner'', ''admin'', ''editor'')' IN original) > 0 THEN
      definition := replace(original, 'wm.role IN (''admin'',''editor'')', 'wm.role = ''editor''');
      definition := replace(definition, 'wm.role IN (''owner'', ''admin'', ''editor'')', 'wm.role = ''editor''');

      IF position('wm.role IN (''admin'',''editor'')' IN definition) > 0
         OR position('wm.role IN (''owner'', ''admin'', ''editor'')' IN definition) > 0 THEN
        RAISE EXCEPTION 'Não foi possível remover o papel admin legado de %', signature;
      END IF;

      EXECUTE definition;
    END IF;
  END LOOP;
END $remove_legacy_admin_from_works$;

COMMIT;
