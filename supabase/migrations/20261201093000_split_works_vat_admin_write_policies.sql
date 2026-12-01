-- Remove the redundant permissive SELECT path from the global-admin VAT write policy.
-- Reads remain available through obras_taxas_iva_read; writes remain restricted to Global Admin.
DROP POLICY IF EXISTS obras_taxas_iva_global_admin_write ON public.obras_taxas_iva;

CREATE POLICY obras_taxas_iva_global_admin_insert
  ON public.obras_taxas_iva
  FOR INSERT TO authenticated
  WITH CHECK (public.is_fkt_global_admin());

CREATE POLICY obras_taxas_iva_global_admin_update
  ON public.obras_taxas_iva
  FOR UPDATE TO authenticated
  USING (public.is_fkt_global_admin())
  WITH CHECK (public.is_fkt_global_admin());

CREATE POLICY obras_taxas_iva_global_admin_delete
  ON public.obras_taxas_iva
  FOR DELETE TO authenticated
  USING (public.is_fkt_global_admin());
