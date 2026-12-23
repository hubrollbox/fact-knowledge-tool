export interface ScannerBinding {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface Env {
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  SCANNER_ORIGIN: string;
  SCANNER: ScannerBinding;
}

const MAX_BYTES = 25 * 1024 * 1024;
const SCAN_PATH = "/v1/scan";
const SCANNER_STATUSES = new Set(["clean", "infected", "unsupported", "error"]);
const JWKS_TIMEOUT_MS = 5_000;
const SCAN_TIMEOUT_MS = 60_000;
const MAX_ACCESS_TOKEN_LENGTH = 8_192;
const ACCESS_CLOCK_SKEW_SECONDS = 60;

type AccessClaims = {
  iss?: unknown;
  aud?: unknown;
  exp?: unknown;
  iat?: unknown;
  nbf?: unknown;
};

type ScannerResult = {
  request_id: string;
  status: string;
  sha256: string;
  size_bytes: number;
  detected_type: string;
  engine: string;
  engine_version: string;
  signature_version: string;
};

function json(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

function decodeBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function decodeJsonSegment<T>(segment: string): T {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(segment))) as T;
}

function validTeamDomain(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.pathname !== "/" || url.search || url.hash) return null;
    return url;
  } catch {
    return null;
  }
}

async function verifyAccessJwt(token: string, env: Env): Promise<boolean> {
  const teamDomain = validTeamDomain(env.ACCESS_TEAM_DOMAIN);
  if (!teamDomain || !env.ACCESS_AUD || token.length > MAX_ACCESS_TOKEN_LENGTH) return false;

  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((part) => part.length === 0 || part.length > 6_000)) return false;

  try {
    const header = decodeJsonSegment<{ alg?: unknown; kid?: unknown }>(parts[0]);
    const claims = decodeJsonSegment<AccessClaims>(parts[1]);
    if (
      header.alg !== "RS256" ||
      typeof header.kid !== "string" ||
      header.kid.length === 0 ||
      header.kid.length > 128
    ) return false;

    const issuer = teamDomain.origin;
    const audience = claims.aud;
    const audienceMatches = Array.isArray(audience)
      ? audience.includes(env.ACCESS_AUD)
      : audience === env.ACCESS_AUD;
    const now = Math.floor(Date.now() / 1000);
    const issuedAt = claims.iat;
    const notBefore = claims.nbf;

    if (
      claims.iss !== issuer ||
      !audienceMatches ||
      typeof claims.exp !== "number" ||
      !Number.isSafeInteger(claims.exp) ||
      claims.exp <= now ||
      typeof issuedAt !== "number" ||
      !Number.isSafeInteger(issuedAt) ||
      issuedAt > now + ACCESS_CLOCK_SKEW_SECONDS ||
      claims.exp <= issuedAt ||
      (notBefore !== undefined && (
        typeof notBefore !== "number" ||
        !Number.isSafeInteger(notBefore) ||
        notBefore > now + ACCESS_CLOCK_SKEW_SECONDS
      ))
    ) return false;

    const certsUrl = new URL("/cdn-cgi/access/certs", issuer);
    const certsResponse = await fetch(certsUrl, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(JWKS_TIMEOUT_MS),
      cf: { cacheTtl: 0, cacheEverything: false },
    } as RequestInit);
    if (!certsResponse.ok) return false;

    const jwks = await certsResponse.json() as { keys?: JsonWebKey[] };
    const jwk = jwks.keys?.find((key) => (key as JsonWebKey & { kid?: string }).kid === header.kid);
    const keyMetadata = jwk as (JsonWebKey & { alg?: string; use?: string; key_ops?: string[] }) | undefined;
    if (
      !keyMetadata ||
      keyMetadata.kty !== "RSA" ||
      (keyMetadata.alg !== undefined && keyMetadata.alg !== "RS256") ||
      (keyMetadata.use !== undefined && keyMetadata.use !== "sig") ||
      (keyMetadata.key_ops !== undefined && !keyMetadata.key_ops.includes("verify"))
    ) return false;

    const publicKey = await crypto.subtle.importKey(
      "jwk",
      keyMetadata,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    return crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      publicKey,
      decodeBase64Url(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    );
  } catch {
    return false;
  }
}

function limitedStream(
  source: ReadableStream<Uint8Array>,
  onTooLarge: () => void,
): ReadableStream<Uint8Array> {
  const reader = source.getReader();
  let total = 0;

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        total += value.byteLength;
        if (total > MAX_BYTES) {
          onTooLarge();
          void reader.cancel("payload exceeds scanner limit");
          controller.error(new Error("PAYLOAD_TOO_LARGE"));
          return;
        }
        controller.enqueue(value);
      } catch {
        controller.error(new Error("REQUEST_STREAM_FAILED"));
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
}

function validScannerResult(value: unknown): value is ScannerResult {
  if (typeof value !== "object" || value === null) return false;
  const result = value as Record<string, unknown>;
  return (
    typeof result.request_id === "string" &&
    result.request_id.length > 0 &&
    typeof result.status === "string" &&
    SCANNER_STATUSES.has(result.status) &&
    typeof result.sha256 === "string" &&
    /^[a-f0-9]{64}$/i.test(result.sha256) &&
    typeof result.size_bytes === "number" &&
    Number.isSafeInteger(result.size_bytes) &&
    result.size_bytes >= 0 &&
    result.size_bytes <= MAX_BYTES &&
    typeof result.detected_type === "string" &&
    result.detected_type.length > 0 &&
    typeof result.engine === "string" &&
    result.engine.length > 0 &&
    typeof result.engine_version === "string" &&
    result.engine_version.length > 0 &&
    typeof result.signature_version === "string" &&
    result.signature_version.length > 0
  );
}

function scannerEndpoint(originValue: string): URL | null {
  try {
    const origin = new URL(originValue);
    if (
      origin.protocol !== "https:" ||
      !origin.hostname.endsWith(".run.app") ||
      origin.username ||
      origin.password ||
      origin.port ||
      origin.pathname !== "/" ||
      origin.search ||
      origin.hash
    ) return null;
    return new URL(SCAN_PATH, origin);
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const incoming = new URL(request.url);
    if (request.method !== "POST" || incoming.pathname !== SCAN_PATH || incoming.search) {
      return json(404, { status: "error", code: "NOT_FOUND" });
    }

    const assertion = request.headers.get("cf-access-jwt-assertion");
    if (!assertion || !(await verifyAccessJwt(assertion, env))) {
      return json(401, { status: "error", code: "UNAUTHENTICATED" });
    }
    if (!request.body) return json(400, { status: "error", code: "EMPTY_BODY" });

    const endpoint = scannerEndpoint(env.SCANNER_ORIGIN);
    if (!endpoint) return json(500, { status: "error", code: "INVALID_SCANNER_CONFIGURATION" });

    const requestId = request.headers.get("x-request-id");
    const expectedSha256 = request.headers.get("x-expected-sha256");
    const expectedSizeHeader = request.headers.get("x-expected-size");
    const fileMime = request.headers.get("x-file-mime");
    if (!requestId || requestId.trim() === "" || requestId.length > 128 || /[\r\n\0]/.test(requestId)) {
      return json(400, { status: "error", code: "INVALID_REQUEST_ID" });
    }
    if (!expectedSha256 || !/^[a-f0-9]{64}$/i.test(expectedSha256)) {
      return json(400, { status: "error", code: "INVALID_EXPECTED_SHA256" });
    }
    if (!fileMime || fileMime.trim() === "" || fileMime.length > 128 || /[\r\n\0]/.test(fileMime)) {
      return json(400, { status: "error", code: "INVALID_FILE_MIME" });
    }
    if (!expectedSizeHeader || !/^\d+$/.test(expectedSizeHeader)) {
      return json(400, { status: "error", code: "INVALID_EXPECTED_SIZE" });
    }
    const expectedSize = Number(expectedSizeHeader);
    if (!Number.isSafeInteger(expectedSize) || expectedSize < 1 || expectedSize > MAX_BYTES) {
      return json(400, { status: "error", code: "INVALID_EXPECTED_SIZE" });
    }

    const declaredLength = request.headers.get("content-length");
    if (declaredLength !== null && declaredLength.trim() !== "") {
      if (!/^\d+$/.test(declaredLength)) return json(400, { status: "error", code: "INVALID_LENGTH" });
      const contentLength = Number(declaredLength);
      if (contentLength > MAX_BYTES) return json(413, { status: "error", code: "PAYLOAD_TOO_LARGE" });
      if (!Number.isSafeInteger(contentLength) || contentLength !== expectedSize) {
        return json(400, { status: "error", code: "CONTENT_LENGTH_MISMATCH" });
      }
    }

    const headers = new Headers();
    for (const name of ["content-type", "x-file-mime", "x-request-id", "x-expected-sha256", "x-expected-size"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }

    let payloadTooLarge = false;
    try {
      const scannerResponse = await env.SCANNER.fetch(new Request(endpoint, {
        method: "POST",
        headers,
        body: limitedStream(request.body, () => { payloadTooLarge = true; }),
        signal: AbortSignal.timeout(SCAN_TIMEOUT_MS),
        // Cloudflare Workers supports streaming request bodies.
        duplex: "half",
      } as RequestInit));

      if (!scannerResponse.ok) return json(payloadTooLarge ? 413 : 502, {
        status: "error",
        code: payloadTooLarge ? "PAYLOAD_TOO_LARGE" : "SCANNER_UNAVAILABLE",
      });

      const result: unknown = await scannerResponse.json();
      if (!validScannerResult(result)) return json(502, { status: "error", code: "INVALID_SCANNER_RESPONSE" });
      if (result.request_id !== requestId || result.sha256.toLowerCase() !== expectedSha256.toLowerCase() || result.size_bytes !== expectedSize) {
        return json(502, { status: "error", code: "SCANNER_INTEGRITY_MISMATCH" });
      }

      return json(200, {
        request_id: result.request_id,
        status: result.status,
        sha256: result.sha256,
        size_bytes: result.size_bytes,
        detected_type: result.detected_type,
        engine: result.engine,
        engine_version: result.engine_version,
        signature_version: result.signature_version,
      });
    } catch {
      return json(payloadTooLarge ? 413 : 502, {
        status: "error",
        code: payloadTooLarge ? "PAYLOAD_TOO_LARGE" : "SCANNER_UNAVAILABLE",
      });
    }
  },
};
