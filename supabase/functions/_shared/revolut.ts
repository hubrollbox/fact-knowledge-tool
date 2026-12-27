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

  const timestampMs = Number(timestamp);
  if (!Number.isSafeInteger(timestampMs) ||
      Math.abs(nowMs - timestampMs) > WEBHOOK_TOLERANCE_MS) return false;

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
