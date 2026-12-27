import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  createRevolutCustomer,
  createRevolutSubscription,
  getRevolutBaseUrl,
  getRevolutPlanVariationId,
  retrieveRevolutOrder,
  retrieveRevolutSubscription,
  revolutRequest,
  verifyRevolutWebhookSignature,
} from "./revolut.ts";

async function sign(rawBody: string, timestamp: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bytes = new Uint8Array(await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`v1.${timestamp}.${rawBody}`),
  ));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `v1=${hex}`;
}

Deno.test("selects isolated Sandbox and Production API hosts", () => {
  assertEquals(getRevolutBaseUrl("sandbox"), "https://sandbox-merchant.revolut.com");
  assertEquals(getRevolutBaseUrl("production"), "https://merchant.revolut.com");
});

Deno.test("verifies a valid HMAC-SHA256 webhook signature", async () => {
  const body = '{"event":"ORDER_COMPLETED","order_id":"test-order"}';
  const timestamp = String(Date.now());
  const secret = "sandbox-signing-secret";
  const signature = await sign(body, timestamp, secret);
  assertEquals(await verifyRevolutWebhookSignature(
    body, timestamp, signature, secret,
  ), true);
});

Deno.test("accepts one valid signature among rotated signing secrets", async () => {
  const body = '{"event":"ORDER_COMPLETED"}';
  const timestamp = String(Date.now());
  const signature = await sign(body, timestamp, "current-secret");
  assertEquals(await verifyRevolutWebhookSignature(
    body, timestamp, `v1=${"0".repeat(64)},${signature}`, "current-secret",
  ), true);
});

Deno.test("rejects altered bodies, wrong secrets, and invalid signatures", async () => {
  const body = '{"event":"ORDER_COMPLETED"}';
  const timestamp = String(Date.now());
  const signature = await sign(body, timestamp, "correct-secret");
  assertEquals(await verifyRevolutWebhookSignature(
    ` ${body}`, timestamp, signature, "correct-secret",
  ), false);
  assertEquals(await verifyRevolutWebhookSignature(
    body, timestamp, signature, "wrong-secret",
  ), false);
  assertEquals(await verifyRevolutWebhookSignature(
    body, timestamp, "invalid", "correct-secret",
  ), false);
});

Deno.test("rejects stale timestamps and malformed headers", async () => {
  const body = '{"event":"ORDER_COMPLETED"}';
  const now = Date.now();
  const staleTimestamp = String(now - 5 * 60 * 1000 - 1);
  const signature = await sign(body, staleTimestamp, "secret");
  assertEquals(await verifyRevolutWebhookSignature(
    body, staleTimestamp, signature, "secret", now,
  ), false);
  assertEquals(await verifyRevolutWebhookSignature(
    body, "not-a-timestamp", signature, "secret", now,
  ), false);
  assertEquals(await verifyRevolutWebhookSignature(
    body, String(now), signature, "", now,
  ), false);
});

Deno.test("sends the API version and Sandbox credentials only to the Sandbox host", async () => {
  let requestedUrl = "";
  let authorization = "";
  let apiVersion = "";
  const result = await revolutRequest<{ id: string }>(
    "subscriptions",
    { method: "GET" },
    {
      environment: "sandbox",
      apiKey: "sandbox-test-key",
      fetcher: async (input, init) => {
        requestedUrl = String(input);
        authorization = new Headers(init?.headers).get("Authorization") ?? "";
        apiVersion = new Headers(init?.headers).get("Revolut-Api-Version") ?? "";
        return Response.json({ id: "sandbox-subscription" });
      },
    },
  );
  assertEquals(requestedUrl, "https://sandbox-merchant.revolut.com/api/subscriptions");
  assertEquals(authorization, "Bearer sandbox-test-key");
  assertEquals(apiVersion, "2026-10-06");
  assertEquals(result.id, "sandbox-subscription");
});


Deno.test("creates a Revolut customer using the supplied email and name", async () => {
  let requestUrl = "";
  let requestBody: Record<string, unknown> = {};
  let requestHeaders = new Headers();
  const customer = await createRevolutCustomer(
    { email: "billing@example.com", full_name: "FKT Test", idempotency_key: "fkt-customer-test" },
    {
      environment: "sandbox",
      apiKey: "sandbox-test-key",
      fetcher: async (input, init) => {
        requestUrl = String(input);
        requestBody = JSON.parse(String(init?.body));
        requestHeaders = new Headers(init?.headers);
        return Response.json({ id: "customer-123", email: "billing@example.com" });
      },
    },
  );
  assertEquals(requestUrl, "https://sandbox-merchant.revolut.com/api/customers");
  assertEquals(requestBody, { email: "billing@example.com", full_name: "FKT Test" });
  assertEquals(requestHeaders.get("Idempotency-Key"), "fkt-customer-test");
  assertEquals(customer.id, "customer-123");
});

Deno.test("rejects invalid customer email before calling Revolut", async () => {
  let called = false;
  try {
    await createRevolutCustomer(
      { email: "not-an-email" },
      {
        environment: "sandbox",
        apiKey: "sandbox-test-key",
        fetcher: async () => {
          called = true;
          return Response.json({});
        },
      },
    );
  } catch (error) {
    assertEquals((error as Error).message, "REVOLUT_CUSTOMER_EMAIL_INVALID");
  }
  assertEquals(called, false);
});

Deno.test("creates a pending subscription with idempotency and hosted checkout redirect", async () => {
  let requestUrl = "";
  let requestHeaders = new Headers();
  let requestBody: Record<string, unknown> = {};
  const subscription = await createRevolutSubscription(
    {
      customer_id: "customer-123",
      plan_variation_id: "variation-123",
      external_reference: "workspace-123:pro:monthly",
      setup_order_redirect_url: "https://app.example.com/billing/return",
      idempotency_key: "fkt-workspace-123-pro-monthly",
    },
    {
      environment: "sandbox",
      apiKey: "sandbox-test-key",
      fetcher: async (input, init) => {
        requestUrl = String(input);
        requestHeaders = new Headers(init?.headers);
        requestBody = JSON.parse(String(init?.body));
        return Response.json({
          id: "123e4567-e89b-42d3-a456-426614174000",
          state: "pending",
          setup_order_id: "223e4567-e89b-42d3-a456-426614174000",
        });
      },
    },
  );
  assertEquals(requestUrl, "https://sandbox-merchant.revolut.com/api/subscriptions");
  assertEquals(requestHeaders.get("Idempotency-Key"), "fkt-workspace-123-pro-monthly");
  assertEquals(requestBody, {
    customer_id: "customer-123",
    plan_variation_id: "variation-123",
    external_reference: "workspace-123:pro:monthly",
    setup_order_redirect_url: "https://app.example.com/billing/return",
  });
  assertEquals(subscription.state, "pending");
  assertEquals(subscription.setup_order_id, "223e4567-e89b-42d3-a456-426614174000");
});

Deno.test("rejects non-HTTPS subscription return URLs", async () => {
  let called = false;
  try {
    await createRevolutSubscription(
      {
        customer_id: "customer-123",
        plan_variation_id: "variation-123",
        external_reference: "workspace-123:pro:monthly",
        setup_order_redirect_url: "http://app.example.com/return",
        idempotency_key: "idempotency-key",
      },
      {
        environment: "sandbox",
        apiKey: "sandbox-test-key",
        fetcher: async () => {
          called = true;
          return Response.json({});
        },
      },
    );
  } catch (error) {
    assertEquals((error as Error).message, "REVOLUT_SUBSCRIPTION_REDIRECT_URL_INVALID");
  }
  assertEquals(called, false);
});

Deno.test("retrieves subscription state and setup order checkout URL", async () => {
  const requestedUrls: string[] = [];
  const fetcher: typeof fetch = async (input) => {
    requestedUrls.push(String(input));
    if (String(input).endsWith("/subscriptions/123e4567-e89b-42d3-a456-426614174000")) {
      return Response.json({ id: "123e4567-e89b-42d3-a456-426614174000", state: "active" });
    }
    return Response.json({
      id: "223e4567-e89b-42d3-a456-426614174000",
      state: "pending",
      checkout_url: "https://checkout.revolut.com/pay/223e4567-e89b-42d3-a456-426614174000",
    });
  };
  const options = { environment: "sandbox" as const, apiKey: "sandbox-test-key", fetcher };
  const subscription = await retrieveRevolutSubscription("123e4567-e89b-42d3-a456-426614174000", options);
  const order = await retrieveRevolutOrder("223e4567-e89b-42d3-a456-426614174000", options);
  assertEquals(subscription.state, "active");
  assertEquals(order.checkout_url, "https://checkout.revolut.com/pay/223e4567-e89b-42d3-a456-426614174000");
  assertEquals(requestedUrls, [
    "https://sandbox-merchant.revolut.com/api/subscriptions/123e4567-e89b-42d3-a456-426614174000",
    "https://sandbox-merchant.revolut.com/api/orders/223e4567-e89b-42d3-a456-426614174000",
  ]);
});


Deno.test("resolves only explicitly configured plan variation IDs", () => {
  const values: Record<string, string> = {
    REVOLUT_PLAN_VARIATION_SOLO_MONTHLY: "123e4567-e89b-42d3-a456-426614174000",
    REVOLUT_PLAN_VARIATION_PRO_ANNUAL: "223e4567-e89b-42d3-a456-426614174000",
  };
  assertEquals(
    getRevolutPlanVariationId("solo", "monthly", (name) => values[name]),
    values.REVOLUT_PLAN_VARIATION_SOLO_MONTHLY,
  );
  assertEquals(
    getRevolutPlanVariationId("pro", "annual", (name) => values[name]),
    values.REVOLUT_PLAN_VARIATION_PRO_ANNUAL,
  );
});

Deno.test("does not invent missing or malformed plan variation IDs", () => {
  let missingError = "";
  try {
    getRevolutPlanVariationId("enterprise", "monthly", () => undefined);
  } catch (error) {
    missingError = (error as Error).message;
  }
  assertEquals(missingError, "REVOLUT_PLAN_VARIATION_NOT_CONFIGURED_ENTERPRISE_MONTHLY");

  let invalidError = "";
  try {
    getRevolutPlanVariationId("solo", "annual", () => "not-a-revolut-id");
  } catch (error) {
    invalidError = (error as Error).message;
  }
  assertEquals(invalidError, "REVOLUT_PLAN_VARIATION_NOT_CONFIGURED_SOLO_ANNUAL");
});


Deno.test("accepts Revolut webhook timestamps expressed as Unix seconds", async () => {
  const body = '{"event":"SUBSCRIPTION_INITIATED"}';
  const now = 1_767_000_000_000;
  const timestamp = String(Math.floor(now / 1000));
  const signature = await sign(body, timestamp, "sandbox-signing-secret");
  assertEquals(await verifyRevolutWebhookSignature(
    body, timestamp, signature, "sandbox-signing-secret", now,
  ), true);
});


Deno.test("blocks all Revolut production API requests until explicitly enabled in a later release", async () => {
  let called = false;
  let errorMessage = "";
  try {
    await revolutRequest("customers", { method: "GET" }, {
      environment: "production",
      apiKey: "production-key-must-not-be-used",
      fetcher: async () => {
        called = true;
        return Response.json({});
      },
    });
  } catch (error) {
    errorMessage = (error as Error).message;
  }
  assertEquals(errorMessage, "REVOLUT_PRODUCTION_DISABLED");
  assertEquals(called, false);
});
