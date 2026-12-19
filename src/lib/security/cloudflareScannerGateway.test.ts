// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createScannerGateway, SCANNER_MAX_BYTES } from "./cloudflareScannerGateway";

const digest = "a".repeat(64);

function request(body = "sample", headers: Record<string, string> = {}) {
  return new Request("https://gateway.example/v1/scan", {
    method: "POST",
    headers: { "cf-access-jwt-assertion": "test-assertion", ...headers },
    body,
  });
}

async function consumeScannerRequest(init: RequestInit) {
  if (init.body) await new Response(init.body).arrayBuffer();
}

function scannerResponse(status = "clean") {
  return new Response(JSON.stringify({
    request_id: "opaque-request",
    status,
    sha256: digest,
    size_bytes: 6,
  }), { status: 200, headers: { "content-type": "application/json" } });
}

describe("Cloudflare scanner gateway contract prototype", () => {
  it("rejects requests without an Access assertion before calling the scanner", async () => {
    const fetchScanner = vi.fn();
    const gateway = createScannerGateway({
      scannerUrl: "https://private-scanner.example/v1/scan",
      verifyAccessAssertion: async () => true,
      fetchScanner,
    });

    const response = await gateway(new Request("https://gateway.example/v1/scan", {
      method: "POST",
      body: "sample",
    }));

    expect(response.status).toBe(401);
    expect(fetchScanner).not.toHaveBeenCalled();
  });

  it("rejects invalid or revoked assertions", async () => {
    const fetchScanner = vi.fn();
    const gateway = createScannerGateway({
      scannerUrl: "https://private-scanner.example/v1/scan",
      verifyAccessAssertion: async () => false,
      fetchScanner,
    });

    expect((await gateway(request())).status).toBe(401);
    expect(fetchScanner).not.toHaveBeenCalled();
  });

  it("forwards only to the configured scanner URL and returns a clean result", async () => {
    let forwardedUrl = "";
    const gateway = createScannerGateway({
      scannerUrl: "https://private-scanner.example/v1/scan",
      verifyAccessAssertion: async (assertion) => assertion === "test-assertion",
      fetchScanner: async (url, init) => {
        forwardedUrl = url;
        await consumeScannerRequest(init);
        return scannerResponse();
      },
    });

    const response = await gateway(request());
    expect(forwardedUrl).toBe("https://private-scanner.example/v1/scan");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "clean", request_id: "opaque-request" });
  });

  it("rejects a declared size above the configured limit", async () => {
    const fetchScanner = vi.fn();
    const gateway = createScannerGateway({
      scannerUrl: "https://private-scanner.example/v1/scan",
      verifyAccessAssertion: async () => true,
      fetchScanner,
      maxBytes: 4,
    });

    const response = await gateway(request("sample", { "content-length": "5" }));
    expect(response.status).toBe(413);
    expect(fetchScanner).not.toHaveBeenCalled();
  });

  it("rejects an oversized stream even when Content-Length is absent", async () => {
    const gateway = createScannerGateway({
      scannerUrl: "https://private-scanner.example/v1/scan",
      verifyAccessAssertion: async () => true,
      fetchScanner: async (_url, init) => {
        await new Response(init.body).arrayBuffer();
        return scannerResponse();
      },
      maxBytes: 4,
    });

    const response = await gateway(request("sample", { "content-length": "" }));
    expect(response.status).toBe(413);
  });

  it("fails closed when the scanner is unavailable or returns an invalid response", async () => {
    const unavailable = createScannerGateway({
      scannerUrl: "https://private-scanner.example/v1/scan",
      verifyAccessAssertion: async () => true,
      fetchScanner: async (_url, init) => {
        await consumeScannerRequest(init);
        return new Response("unavailable", { status: 503 });
      },
    });
    expect((await unavailable(request())).status).toBe(502);

    const malformed = createScannerGateway({
      scannerUrl: "https://private-scanner.example/v1/scan",
      verifyAccessAssertion: async () => true,
      fetchScanner: async (_url, init) => {
        await consumeScannerRequest(init);
        return new Response(JSON.stringify({ status: "clean" }), { status: 200 });
      },
    });
    expect((await malformed(request())).status).toBe(502);
  });

  it("fails closed when the scanner request times out", async () => {
    const gateway = createScannerGateway({
      scannerUrl: "https://private-scanner.example/v1/scan",
      verifyAccessAssertion: async () => true,
      timeoutMs: 1,
      fetchScanner: async (_url, init) => new Promise((_, reject) => {
        init.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
      }),
    });

    const response = await gateway(request());
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ status: "error", code: "SCANNER_UNAVAILABLE" });
  });

  it("does not convert unsupported or infected results into clean", async () => {
    for (const status of ["infected", "unsupported", "error"]) {
      const gateway = createScannerGateway({
        scannerUrl: "https://private-scanner.example/v1/scan",
        verifyAccessAssertion: async () => true,
        fetchScanner: async (_url, init) => {
          await consumeScannerRequest(init);
          return scannerResponse(status);
        },
      });
      const response = await gateway(request());
      expect((await response.json()).status).toBe(status);
    }
  });

  it("keeps the production size ceiling at 25 MiB", () => {
    expect(SCANNER_MAX_BYTES).toBe(25 * 1024 * 1024);
  });
});
