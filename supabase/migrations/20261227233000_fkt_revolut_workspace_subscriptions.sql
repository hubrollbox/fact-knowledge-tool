-- FKT Core billing through Revolut Merchant API.
-- Candidate migration only. Do not apply remotely before migration-ledger reconciliation.
BEGIN;

CREATE TABLE public.fkt_revolut_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  revolut_customer_id text NOT NULL UNIQUE,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fkt_revolut_customers_provider_id_nonempty
    CHECK (length(btrim(revolut_customer_id)) BETWEEN 1 AND 255),
  CONSTRAINT fkt_revolut_customers_email_nonempty
    CHECK (length(btrim(email)) BETWEEN 3 AND 254)
);

CREATE TABLE public.fkt_workspace_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  plan_slug text NOT NULL CHECK (plan_slug IN ('solo', 'pro', 'enterprise')),
  billing_interval text NOT NULL CHECK (billing_interval IN ('monthly', 'annual')),
  status text NOT NULL DEFAULT 'checkout_pending'
    CHECK (status IN ('checkout_pending', 'pending', 'active', 'overdue', 'paused', 'cancelled', 'finished', 'failed')),
  provider_status text,
  revolut_customer_id text NOT NULL REFERENCES public.fkt_revolut_customers(revolut_customer_id) ON DELETE RESTRICT,
  revolut_subscription_id text UNIQUE,
  revolut_setup_order_id text UNIQUE,
  plan_variation_id text NOT NULL,
  external_reference text NOT NULL UNIQUE,
  idempotency_key text NOT NULL UNIQUE,
  checkout_url text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fkt_workspace_subscriptions_plan_variation_nonempty
    CHECK (length(btrim(plan_variation_id)) BETWEEN 1 AND 255),
  CONSTRAINT fkt_workspace_subscriptions_external_reference_nonempty
    CHECK (length(btrim(external_reference)) BETWEEN 1 AND 512),
  CONSTRAINT fkt_workspace_subscriptions_idempotency_key_nonempty
    CHECK (length(btrim(idempotency_key)) BETWEEN 1 AND 255),
  CONSTRAINT fkt_workspace_subscriptions_period_valid
    CHECK (current_period_end IS NULL OR current_period_start IS NULL OR current_period_end > current_period_start)
);

CREATE UNIQUE INDEX fkt_workspace_subscriptions_one_current_per_workspace
  ON public.fkt_workspace_subscriptions (workspace_id)
  WHERE status IN ('checkout_pending', 'pending', 'active', 'overdue', 'paused');

CREATE INDEX fkt_workspace_subscriptions_status_period_idx
  ON public.fkt_workspace_subscriptions (status, current_period_end);

CREATE TABLE public.fkt_revolut_webhook_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  payload_sha256 text NOT NULL,
  processing_status text NOT NULL DEFAULT 'processing'
    CHECK (processing_status IN ('processing', 'processed', 'failed')),
  attempts integer NOT NULL DEFAULT 1 CHECK (attempts > 0),
  last_error text,
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  processing_started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  processed_at timestamptz,
  CONSTRAINT fkt_revolut_webhook_event_id_nonempty
    CHECK (length(btrim(event_id)) BETWEEN 1 AND 255),
  CONSTRAINT fkt_revolut_webhook_event_type_nonempty
    CHECK (length(btrim(event_type)) BETWEEN 1 AND 255),
  CONSTRAINT fkt_revolut_webhook_payload_hash_valid
    CHECK (payload_sha256 ~ '^[0-9a-f]{64}$')
);

CREATE INDEX fkt_revolut_webhook_events_status_received_idx
  ON public.fkt_revolut_webhook_events (processing_status, received_at);

ALTER TABLE public.fkt_revolut_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fkt_workspace_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fkt_revolut_webhook_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.fkt_revolut_customers FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.fkt_workspace_subscriptions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.fkt_revolut_webhook_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.fkt_revolut_customers TO service_role;
GRANT ALL ON public.fkt_workspace_subscriptions TO service_role;
GRANT ALL ON public.fkt_revolut_webhook_events TO service_role;

CREATE OR REPLACE FUNCTION private.fkt_revolut_claim_event(
  _event_id text,
  _event_type text,
  _payload_sha256 text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _claimed boolean;
BEGIN
  IF _event_id IS NULL OR length(btrim(_event_id)) = 0 OR length(_event_id) > 255
     OR _event_type IS NULL OR length(btrim(_event_type)) = 0 OR length(_event_type) > 255
     OR _payload_sha256 IS NULL OR _payload_sha256 !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid Revolut event identity' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.fkt_revolut_webhook_events
    (event_id, event_type, payload_sha256)
  VALUES (_event_id, _event_type, _payload_sha256)
  ON CONFLICT (event_id) DO UPDATE
    SET event_type = EXCLUDED.event_type,
        payload_sha256 = EXCLUDED.payload_sha256,
        processing_status = 'processing',
        attempts = public.fkt_revolut_webhook_events.attempts + 1,
        last_error = NULL,
        processed_at = NULL,
        received_at = clock_timestamp(),
        processing_started_at = clock_timestamp()
    WHERE public.fkt_revolut_webhook_events.processing_status = 'failed'
       OR (
         public.fkt_revolut_webhook_events.processing_status = 'processing'
         AND public.fkt_revolut_webhook_events.processing_started_at
           < clock_timestamp() - interval '5 minutes'
       )
  RETURNING true INTO _claimed;

  RETURN coalesce(_claimed, false);
END;
$function$;

REVOKE ALL ON FUNCTION private.fkt_revolut_claim_event(text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.fkt_revolut_claim_event(text, text, text)
  TO service_role;

CREATE OR REPLACE FUNCTION public.fkt_revolut_claim_event(
  _event_id text,
  _event_type text,
  _payload_sha256 text
)
RETURNS boolean
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.fkt_revolut_claim_event(_event_id, _event_type, _payload_sha256);
$function$;

REVOKE ALL ON FUNCTION public.fkt_revolut_claim_event(text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_revolut_claim_event(text, text, text)
  TO service_role;

COMMENT ON TABLE public.fkt_revolut_customers IS
  'Associação entre workspace FKT e cliente Revolut; acesso exclusivo a funções de servidor.';
COMMENT ON TABLE public.fkt_workspace_subscriptions IS
  'Histórico e estado da subscrição base Solo, Pro ou Enterprise do workspace, sincronizado pela Revolut Merchant API.';
COMMENT ON TABLE public.fkt_revolut_webhook_events IS
  'Registo idempotente dos eventos Revolut; guarda hash do payload, não o payload com dados pessoais.';

COMMIT;
