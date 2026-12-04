-- FKT module billing: Stripe subscription state and webhook idempotency.
-- Candidate migration only. Do not apply to production before ledger reconciliation.
BEGIN;

CREATE TABLE IF NOT EXISTS public.fkt_module_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  module_slug text NOT NULL CHECK (module_slug IN ('obras', 'inspect', 'perito', 'juridico', 'canil')),
  status text NOT NULL DEFAULT 'checkout_pending'
    CHECK (status IN ('checkout_pending', 'incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused')),
  stripe_customer_id text,
  stripe_subscription_id text UNIQUE,
  stripe_checkout_session_id text UNIQUE,
  stripe_price_id text NOT NULL,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fkt_module_subscriptions_workspace_module_key UNIQUE (workspace_id, module_slug)
);

CREATE INDEX IF NOT EXISTS fkt_module_subscriptions_status_idx
  ON public.fkt_module_subscriptions (status, current_period_end);

ALTER TABLE public.fkt_module_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fkt_module_subscriptions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.fkt_module_subscriptions TO service_role;

CREATE TABLE IF NOT EXISTS public.fkt_stripe_webhook_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  processing_status text NOT NULL DEFAULT 'processing'
    CHECK (processing_status IN ('processing', 'processed', 'failed')),
  last_error text,
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  processed_at timestamptz
);

ALTER TABLE public.fkt_stripe_webhook_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fkt_stripe_webhook_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.fkt_stripe_webhook_events TO service_role;

COMMENT ON TABLE public.fkt_module_subscriptions IS
  'Estado comercial das subscrições de módulos FKT, sincronizado exclusivamente por funções de servidor.';
COMMENT ON TABLE public.fkt_stripe_webhook_events IS
  'Registo idempotente dos eventos recebidos do Stripe; acesso exclusivo a service_role.';

COMMIT;
