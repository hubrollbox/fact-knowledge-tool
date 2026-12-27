const REVOLUT_API_VERSION = "2026-10-06";
const DEFAULT_SANDBOX_URL = "https://sandbox-merchant.revolut.com";
const DEFAULT_PRODUCTION_URL = "https://merchant.revolut.com";
const WEBHOOK_TOLERANCE_MS = 5 * 60 * 1000;

export type RevolutEnvironment = "sandbox" | "production";

export function getRevolutBaseUrl(environment: RevolutEnvironment): string {
  return environment === "sandbox" ? DEFAULT_SANDBOX_URL : DEFAULT_PRODUCTION_URL;
}

export type RevolutRequestOptions = {
  environment?: RevolutEnvironment;
  apiKey?: string;
  fetcher?: typeof fetch;
};

export async function revolutRequest<T>(
  path: string,
  init: RequestInit = {},
  options: RevolutRequestOptions = {},
): Promise<T> {
  const environment = options.environment ??
    (Deno.env.get("REVOLUT_ENVIRONMENT") === "production" ? "production" : "sandbox");
  if (environment === "production") {
    throw new Error("REVOLUT_PRODUCTION_DISABLED");
  }
  const apiKey = options.apiKey ?? Deno.env.get("REVOLUT_API_KEY") ?? "";
  if (!apiKey) throw new Error("REVOLUT_API_KEY_NOT_CONFIGURED");

  const baseUrl = getRevolutBaseUrl(environment);
  const url = new URL(path.replace(/^\/+/, ""), `${baseUrl}/api/`);
  if (url.origin !== new URL(baseUrl).origin || !url.pathname.startsWith("/api/")) {
    throw new Error("REVOLUT_API_PATH_INVALID");
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${apiKey}`);
  headers.set("Revolut-Api-Version", REVOLUT_API_VERSION);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const fetcher = options.fetcher ?? fetch;
  const response = await fetcher(url, {
    ...init,
    headers,
    signal: init.signal ?? AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    // Do not expose Revolut response bodies: they may contain customer/payment data.
    throw new Error(`REVOLUT_API_REQUEST_FAILED_${response.status}`);
  }
  return await response.json() as T;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

export async function verifyRevolutWebhookSignature(
  rawBody: string,
  timestamp: string | null,
  signatureHeader: string | null,
  signingSecret: string,
  nowMs = Date.now(),
): Promise<boolean> {
  if (!timestamp || !/^\d{10,16}$/.test(timestamp) ||
      !signatureHeader || !signingSecret) return false;

  const timestampValue = Number(timestamp);
  if (!Number.isSafeInteger(timestampValue)) return false;
  // Revolut examples use Unix seconds; accept milliseconds as well for
  // compatibility with gateways that forward millisecond timestamps.
  const timestampMs = timestampValue < 100_000_000_000
    ? timestampValue * 1000
    : timestampValue;
  if (Math.abs(nowMs - timestampMs) > WEBHOOK_TOLERANCE_MS) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(signingSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const payload = `v1.${timestamp}.${rawBody}`;
  const digest = toHex(new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(payload)),
  ));
  const expected = `v1=${digest}`;

  return signatureHeader.split(",").some((candidate) =>
    constantTimeEqual(candidate.trim(), expected)
  );
}


export type RevolutCustomer = {
  id: string;
  email: string;
  full_name?: string;
};

export type RevolutSubscription = {
  id: string;
  state: string;
  setup_order_id?: string;
  customer_id?: string;
  plan_variation_id?: string;
};

export type RevolutOrder = {
  id: string;
  state?: string;
  checkout_url?: string;
};

export async function createRevolutCustomer(
  input: { email: string; full_name?: string; idempotency_key?: string },
  options: RevolutRequestOptions = {},
): Promise<RevolutCustomer> {
  const email = input.email.trim();
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("REVOLUT_CUSTOMER_EMAIL_INVALID");
  }
  const fullName = input.full_name?.trim();
  if (fullName && fullName.length > 200) {
    throw new Error("REVOLUT_CUSTOMER_NAME_INVALID");
  }
  return await revolutRequest<RevolutCustomer>(
    "customers",
    {
      method: "POST",
      ...(input.idempotency_key
        ? { headers: { "Idempotency-Key": input.idempotency_key } }
        : {}),
      body: JSON.stringify({
        email,
        ...(fullName ? { full_name: fullName } : {}),
      }),
    },
    options,
  );
}

export async function createRevolutSubscription(
  input: {
    customer_id: string;
    plan_variation_id: string;
    external_reference: string;
    setup_order_redirect_url: string;
    idempotency_key: string;
  },
  options: RevolutRequestOptions = {},
): Promise<RevolutSubscription> {
  for (const [field, value] of Object.entries(input)) {
    if (typeof value !== "string" || !value.trim() || value.length > 512) {
      throw new Error(`REVOLUT_SUBSCRIPTION_${field.toUpperCase()}_INVALID`);
    }
  }
  const redirect = new URL(input.setup_order_redirect_url);
  if (redirect.protocol !== "https:") {
    throw new Error("REVOLUT_SUBSCRIPTION_REDIRECT_URL_INVALID");
  }
  return await revolutRequest<RevolutSubscription>(
    "subscriptions",
    {
      method: "POST",
      headers: { "Idempotency-Key": input.idempotency_key },
      body: JSON.stringify({
        customer_id: input.customer_id,
        plan_variation_id: input.plan_variation_id,
        external_reference: input.external_reference,
        setup_order_redirect_url: redirect.toString(),
      }),
    },
    options,
  );
}

export async function retrieveRevolutSubscription(
  subscriptionId: string,
  options: RevolutRequestOptions = {},
): Promise<RevolutSubscription> {
  if (!/^[0-9a-f-]{16,64}$/i.test(subscriptionId)) {
    throw new Error("REVOLUT_SUBSCRIPTION_ID_INVALID");
  }
  return await revolutRequest<RevolutSubscription>(
    `subscriptions/${encodeURIComponent(subscriptionId)}`,
    { method: "GET" },
    options,
  );
}

export async function retrieveRevolutOrder(
  orderId: string,
  options: RevolutRequestOptions = {},
): Promise<RevolutOrder> {
  if (!/^[0-9a-f-]{16,64}$/i.test(orderId)) {
    throw new Error("REVOLUT_ORDER_ID_INVALID");
  }
  return await revolutRequest<RevolutOrder>(
    `orders/${encodeURIComponent(orderId)}`,
    { method: "GET" },
    options,
  );
}


export type RevolutBasePlan = "solo" | "pro" | "enterprise";
export type RevolutBillingInterval = "monthly" | "annual";

const PLAN_VARIATION_ENV: Record<
  RevolutBasePlan,
  Record<RevolutBillingInterval, string>
> = {
  solo: {
    monthly: "REVOLUT_PLAN_VARIATION_SOLO_MONTHLY",
    annual: "REVOLUT_PLAN_VARIATION_SOLO_ANNUAL",
  },
  pro: {
    monthly: "REVOLUT_PLAN_VARIATION_PRO_MONTHLY",
    annual: "REVOLUT_PLAN_VARIATION_PRO_ANNUAL",
  },
  enterprise: {
    monthly: "REVOLUT_PLAN_VARIATION_ENTERPRISE_MONTHLY",
    annual: "REVOLUT_PLAN_VARIATION_ENTERPRISE_ANNUAL",
  },
};

export function getRevolutPlanVariationId(
  plan: RevolutBasePlan,
  interval: RevolutBillingInterval,
  getEnv: (name: string) => string | undefined = (name) => Deno.env.get(name),
): string {
  const variable = PLAN_VARIATION_ENV[plan][interval];
  const variationId = getEnv(variable)?.trim();
  if (!variationId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(variationId)) {
    throw new Error(`REVOLUT_PLAN_VARIATION_NOT_CONFIGURED_${plan.toUpperCase()}_${interval.toUpperCase()}`);
  }
  return variationId;
}
