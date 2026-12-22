-- Per-Global-Administrator read state for newly received support tickets.
BEGIN;

CREATE TABLE IF NOT EXISTS public.fkt_support_admin_reads (
  admin_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  last_read_at timestamptz NOT NULL DEFAULT '-infinity'
);

ALTER TABLE public.fkt_support_admin_reads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fkt_support_admin_reads FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.fkt_support_admin_reads TO authenticated;

CREATE POLICY fkt_support_admin_reads_select
  ON public.fkt_support_admin_reads FOR SELECT TO authenticated
  USING (admin_id = (SELECT auth.uid()) AND private.is_fkt_global_admin());

CREATE POLICY fkt_support_admin_reads_insert
  ON public.fkt_support_admin_reads FOR INSERT TO authenticated
  WITH CHECK (admin_id = (SELECT auth.uid()) AND private.is_fkt_global_admin());

CREATE POLICY fkt_support_admin_reads_update
  ON public.fkt_support_admin_reads FOR UPDATE TO authenticated
  USING (admin_id = (SELECT auth.uid()) AND private.is_fkt_global_admin())
  WITH CHECK (admin_id = (SELECT auth.uid()) AND private.is_fkt_global_admin());

COMMIT;
