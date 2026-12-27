import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  getRevolutBaseUrl,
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
