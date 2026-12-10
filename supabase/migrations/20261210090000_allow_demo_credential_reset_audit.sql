-- Allow the explicitly audited reset of the fixed FKT demo credentials.
ALTER TABLE public.fkt_demo_provision_audit
  DROP CONSTRAINT IF EXISTS fkt_demo_provision_audit_action_check;

ALTER TABLE public.fkt_demo_provision_audit
  ADD CONSTRAINT fkt_demo_provision_audit_action_check
  CHECK (action IN ('prepare', 'reset_credentials'));
