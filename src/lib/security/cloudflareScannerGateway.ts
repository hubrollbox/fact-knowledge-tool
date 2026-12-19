export const SCANNER_MAX_BYTES = 25 * 1024 * 1024;
const SCAN_PATH = "/v1/scan";
const ALLOWED_STATUSES = new Set(["clean", "infected", "unsupported", "error"]);

export interface ScannerGatewayDependencies {
  scannerUrl: string;
  verifyAccessAssertion: (assertion: string) => Promise<boolean>;
  /** Must consume the request body as fetch does before resolving with the scanner response. */
  fetchScanner: (url: string, init: RequestInit) => Promise<Response>;
  maxBytes?: number;
  timeoutMs?: number;
}

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function countedStream(
  source: ReadableStream<Uint8Array>,
  maxBytes: number,
  onTooLarge: () => void,
): ReadableStream<Uint8Array> {
  let total = 0;
  const reader = source.getReader();

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        total += value.byteLength;
        if (total > maxBytes) {
          onTooLarge();
          void reader.cancel("scanner request exceeds configured limit");
          controller.error(new Error("PAYLOAD_TOO_LARGE"));
          return;
        }
        controller.enqueue(value);
      } catch {
        controller.error(new Error("SCANNER_INPUT_STREAM_FAILED"));
      }
    },
    async cancel(reason) {
      await reader.cancel(reason);
    },
  });
}

/**
 * Isolated gateway contract. The injected verifier must validate Access JWT
 * signature, issuer, audience and expiry against the account's Access JWKS.
 */
export function createScannerGateway(deps: ScannerGatewayDependencies) {
  const maxBytes = deps.maxBytes ?? SCANNER_MAX_BYTES;
  const timeoutMs = deps.timeoutMs ?? 60_000;

  return async function handle(request: Request): Promise<Response> {
    const incomingUrl = new URL(request.url);
    if (request.method !== "POST" || incomingUrl.pathname !== SCAN_PATH) {
      return json(404, { status: "error", code: "NOT_FOUND" });
    }

    const assertion = request.headers.get("cf-access-jwt-assertion");
    if (!assertion) return json(401, { status: "error", code: "UNAUTHENTICATED" });

    let authenticated = false;
    try {
      authenticated = await deps.verifyAccessAssertion(assertion);
    } catch {
      authenticated = false;
    }
    if (!authenticated) return json(401, { status: "error", code: "UNAUTHENTICATED" });
    if (!request.body) return json(400, { status: "error", code: "EMPTY_BODY" });

    const declaredLength = request.headers.get("content-length");
    if (declaredLength !== null && declaredLength.trim() !== "") {
      if (!/^\d+$/.test(declaredLength)) return json(400, { status: "error", code: "INVALID_LENGTH" });
      if (Number(declaredLength) > maxBytes) return json(413, { status: "error", code: "PAYLOAD_TOO_LARGE" });
    }

    const headers = new Headers();
    for (const name of ["content-type", "x-request-id", "x-expected-sha256", "x-expected-size"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }

    let payloadTooLarge = false;
    try {
      const scannerResponse = await deps.fetchScanner(deps.scannerUrl, {
        method: "POST",
        headers,
        body: countedStream(request.body, maxBytes, () => { payloadTooLarge = true; }),
        signal: AbortSignal.timeout(timeoutMs),
        duplex: "half",
      } as RequestInit);
      if (!scannerResponse.ok) return json(502, { status: "error", code: "SCANNER_UNAVAILABLE" });

      const result: unknown = await scannerResponse.json();
      if (
        typeof result !== "object" ||
        result === null ||
        !("status" in result) ||
        typeof result.status !== "string" ||
        !ALLOWED_STATUSES.has(result.status) ||
        !("request_id" in result) ||
        typeof result.request_id !== "string" ||
        !("sha256" in result) ||
        typeof result.sha256 !== "string" ||
        !/^[a-f0-9]{64}$/i.test(result.sha256) ||
        !("size_bytes" in result) ||
        typeof result.size_bytes !== "number" ||
        !Number.isSafeInteger(result.size_bytes) ||
        result.size_bytes < 0 ||
        result.size_bytes > maxBytes
      ) {
        return json(502, { status: "error", code: "INVALID_SCANNER_RESPONSE" });
      }

      return json(200, {
        request_id: result.request_id,
        status: result.status,
        sha256: result.sha256,
        size_bytes: result.size_bytes,
      });
    } catch {
      if (payloadTooLarge) return json(413, { status: "error", code: "PAYLOAD_TOO_LARGE" });
      return json(502, { status: "error", code: "SCANNER_UNAVAILABLE" });
    }
  };
}
