// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { type Env } from "./worker";

const issuer = "https://fkt-test.cloudflareaccess.com";
const audience = "test-access-audience";
const kid = "test-key-1";
const digest = "a".repeat(64);

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=+$/g, "").replaceAll("+", "-").replaceAll("/", "_");
}

function encodeJson(value: unknown): string {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

async function makeAccessToken(options: {
  claims?: Record<string, unknown>;
  header?: Record<string, unknown>;
} = {}) {
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  );
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const publicJwk = { ...jwk, kid, alg: "RS256", use: "sig", key_ops: ["verify"] };
  const header = encodeJson({ alg: "RS256", typ: "JWT", kid, ...options.header });
  const now = Math.floor(Date.now() / 1000);
  const payload = encodeJson({
    iss: issuer,
    aud: audience,
    iat: now,
    exp: now + 300,
    ...options.claims,
  });
  const signingInput = `${header}.${payload}`;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    pair.privateKey,
    new TextEncoder().encode(signingInput),
  );
  return { token: `${signingInput}.${base64Url(new Uint8Array(signature))}`, publicJwk };
}

function scannerResponse(status = "clean", overrides: Record<string, unknown> = {}) {
  return Response.json({
    request_id: "opaque-request",
    status,
    sha256: digest,
    size_bytes: 6,
    detected_type: "text/plain",
    engine: "ClamAV",
    engine_version: "1.4.2",
    signature_version: "20261219",
    ...overrides,
  });
}

function makeEnv(scannerFetch: Env["SCANNER"]["fetch"]): Env {
  return {
    ACCESS_TEAM_DOMAIN: issuer,
    ACCESS_AUD: audience,
    SCANNER_ORIGIN: "https://scanner-123456789012.us-central1.run.app",
    SCANNER: { fetch: scannerFetch },
  };
}

function requestHeaders(token: string, extra: Record<string, string> = {}) {
  return {
    "cf-access-jwt-assertion": token,
    "x-request-id": "opaque-request",
    "x-expected-sha256": digest,
    "x-expected-size": "6",
    "content-type": "application/pdf",
    "x-file-mime": "application/pdf",
    ...extra,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("isolated Cloudflare scanner Worker", () => {
  it("rejects invalid Access claims and algorithms before calling the scanner", async () => {
    const now = Math.floor(Date.now() / 1000);
    const invalidTokens = [
      { claims: { iss: "https://attacker.cloudflareaccess.com" } },
      { claims: { aud: "different-audience" } },
      { claims: { exp: now - 1 } },
      { claims: { iat: now + 120 } },
      { claims: { iat: undefined } },
      { claims: { nbf: now + 120 } },
      { header: { alg: "none" } },
    ];

    for (const options of invalidTokens) {
      const { token, publicJwk } = await makeAccessToken(options);
      vi.stubGlobal("fetch", vi.fn(async () => Response.json({ keys: [publicJwk] })));
      const scannerFetch = vi.fn();
      const response = await worker.fetch(
        new Request("https://worker.example/v1/scan", {
          method: "POST",
          headers: requestHeaders(token),
          body: "sample",
        }),
        makeEnv(scannerFetch),
      );
      expect(response.status).toBe(401);
      expect(scannerFetch).not.toHaveBeenCalled();
    }
  });

  it("rejects signing keys not authorised for RS256 signature verification", async () => {
    const { token, publicJwk } = await makeAccessToken();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({
      keys: [{ ...publicJwk, use: "enc", key_ops: ["encrypt"] }],
    })));
    const scannerFetch = vi.fn();
    const response = await worker.fetch(
      new Request("https://worker.example/v1/scan", {
        method: "POST",
        headers: requestHeaders(token),
        body: "sample",
      }),
      makeEnv(scannerFetch),
    );
    expect(response.status).toBe(401);
    expect(scannerFetch).not.toHaveBeenCalled();
  });

  it("rejects requests without Access JWT before calling the scanner", async () => {
    const scannerFetch = vi.fn();
    const response = await worker.fetch(
      new Request("https://worker.example/v1/scan", { method: "POST", body: "sample" }),
      makeEnv(scannerFetch),
    );
    expect(response.status).toBe(401);
    expect(scannerFetch).not.toHaveBeenCalled();
  });

  it("verifies the Access signature, issuer and audience before forwarding", async () => {
    const { token, publicJwk } = await makeAccessToken();
    const globalFetch = vi.fn(async () => Response.json({ keys: [publicJwk] }));
    vi.stubGlobal("fetch", globalFetch);
    const scannerFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.body) await new Response(init.body).arrayBuffer();
      return scannerResponse();
    });

    const response = await worker.fetch(
      new Request("https://worker.example/v1/scan", {
        method: "POST",
        headers: { ...requestHeaders(token), authorization: "must-not-forward" },
        body: "sample",
      }),
      makeEnv(scannerFetch),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "clean",
      request_id: "opaque-request",
      sha256: digest,
      size_bytes: 6,
      detected_type: "text/plain",
      engine: "ClamAV",
      engine_version: "1.4.2",
      signature_version: "20261219",
    });
    expect(globalFetch).toHaveBeenCalledOnce();
    expect(scannerFetch).toHaveBeenCalledOnce();
    const [target] = scannerFetch.mock.calls[0];
    expect(target).toBeInstanceOf(Request);
    const forwarded = target as Request;
    expect(forwarded.url).toBe("https://scanner-123456789012.us-central1.run.app/v1/scan");
    expect(forwarded.headers.has("authorization")).toBe(false);
    expect(forwarded.headers.get("x-request-id")).toBe("opaque-request");
    expect(forwarded.headers.get("x-file-mime")).toBe("application/pdf");
    expect(await forwarded.text()).toBe("sample");
  });

  it("rejects scanner origins outside the Cloud Run target domain", async () => {
    const { token, publicJwk } = await makeAccessToken();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ keys: [publicJwk] })));
    const scannerFetch = vi.fn();
    const env = makeEnv(scannerFetch);
    env.SCANNER_ORIGIN = "https://attacker.example";
    const response = await worker.fetch(
      new Request("https://worker.example/v1/scan", {
        method: "POST",
        headers: requestHeaders(token),
        body: "sample",
      }),
      env,
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({
      status: "error",
      code: "INVALID_SCANNER_CONFIGURATION",
    });
    expect(scannerFetch).not.toHaveBeenCalled();
  });

  it("preserves infected and unsupported scanner outcomes", async () => {
    const { token, publicJwk } = await makeAccessToken();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ keys: [publicJwk] })));

    for (const status of ["infected", "unsupported"]) {
      const scannerFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.body) await new Response(init.body).arrayBuffer();
        return scannerResponse(status);
      });
      const response = await worker.fetch(
        new Request("https://worker.example/v1/scan", {
          method: "POST",
          headers: requestHeaders(token),
          body: "sample",
        }),
        makeEnv(scannerFetch),
      );
      expect((await response.json()).status).toBe(status);
    }
  });

  it("rejects malformed scanner responses and fails closed", async () => {
    const { token, publicJwk } = await makeAccessToken();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ keys: [publicJwk] })));
    const response = await worker.fetch(
      new Request("https://worker.example/v1/scan", {
        method: "POST",
        headers: requestHeaders(token),
        body: "sample",
      }),
      makeEnv(async (_input, init) => {
        if (init?.body) await new Response(init.body).arrayBuffer();
        return Response.json({ status: "clean" });
      }),
    );
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ status: "error", code: "INVALID_SCANNER_RESPONSE" });
  });

  it("rejects a scanner result whose hash or size differs from the submitted file", async () => {
    const { token, publicJwk } = await makeAccessToken();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ keys: [publicJwk] })));

    for (const overrides of [
      { sha256: "b".repeat(64) },
      { size_bytes: 5 },
      { request_id: "different-request" },
    ]) {
      const scannerFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.body) await new Response(init.body).arrayBuffer();
        return scannerResponse("clean", overrides);
      });
      const response = await worker.fetch(
        new Request("https://worker.example/v1/scan", {
          method: "POST",
          headers: requestHeaders(token),
          body: "sample",
        }),
        makeEnv(scannerFetch),
      );
      expect(response.status).toBe(502);
      expect(await response.json()).toMatchObject({
        status: "error",
        code: "SCANNER_INTEGRITY_MISMATCH",
      });
    }
  });

  it("rejects scanner metadata omissions, including engine and signature versions", async () => {
    const { token, publicJwk } = await makeAccessToken();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ keys: [publicJwk] })));
    const scannerFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.body) await new Response(init.body).arrayBuffer();
      return scannerResponse("clean", { signature_version: undefined });
    });
    const response = await worker.fetch(
      new Request("https://worker.example/v1/scan", {
        method: "POST",
        headers: requestHeaders(token),
        body: "sample",
      }),
      makeEnv(scannerFetch),
    );
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({
      status: "error",
      code: "INVALID_SCANNER_RESPONSE",
    });
  });

  it("rejects zero-byte files, mismatched declared lengths and oversized request ids", async () => {
    const { token, publicJwk } = await makeAccessToken();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ keys: [publicJwk] })));

    const cases = [
      { headers: requestHeaders(token, { "x-expected-size": "0" }), body: "sample", expected: "INVALID_EXPECTED_SIZE" },
      { headers: requestHeaders(token, { "content-length": "5" }), body: "sample", expected: "CONTENT_LENGTH_MISMATCH" },
      { headers: requestHeaders(token, { "x-request-id": "x".repeat(129) }), body: "sample", expected: "INVALID_REQUEST_ID" },
      { headers: (() => { const headers: Record<string, string> = requestHeaders(token); delete headers["x-file-mime"]; return headers; })(), body: "sample", expected: "INVALID_FILE_MIME" },
    ];

    for (const testCase of cases) {
      const scannerFetch = vi.fn();
      const response = await worker.fetch(
        new Request("https://worker.example/v1/scan", {
          method: "POST",
          headers: testCase.headers,
          body: testCase.body,
        }),
        makeEnv(scannerFetch),
      );
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ status: "error", code: testCase.expected });
      expect(scannerFetch).not.toHaveBeenCalled();
    }
  });

  it("rejects requests without expected digest and size before calling the scanner", async () => {
    const { token, publicJwk } = await makeAccessToken();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ keys: [publicJwk] })));
    const scannerFetch = vi.fn();
    const response = await worker.fetch(
      new Request("https://worker.example/v1/scan", {
        method: "POST",
        headers: { "cf-access-jwt-assertion": token },
        body: "sample",
      }),
      makeEnv(scannerFetch),
    );
    expect(response.status).toBe(400);
    expect(scannerFetch).not.toHaveBeenCalled();
  });
});
