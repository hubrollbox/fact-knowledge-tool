import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handleRequest as provision } from "../provision-fkt-demo-users/index.ts";
import { handleRequest as seedWorks } from "../seed-fkt-demo-works/index.ts";
import { handleRequest as seedInspect } from "../seed-fkt-demo-inspect/index.ts";
import { handleRequest as seedPerito } from "../seed-fkt-demo-perito/index.ts";

const handlers = [
  ["provision-fkt-demo-users", provision],
  ["seed-fkt-demo-works", seedWorks],
  ["seed-fkt-demo-inspect", seedInspect],
  ["seed-fkt-demo-perito", seedPerito],
] as const;

Deno.test("Demo Edge Function handlers return HTTP 401 before any Supabase client/network call when Bearer is absent", async () => {
  const keys = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"] as const;
  const previous = new Map<string, string | undefined>();
  for (const key of keys) {
    previous.set(key, Deno.env.get(key));
    Deno.env.set(key, key === "SUPABASE_URL" ? "https://127.0.0.1:9" : "test-only-not-a-secret");
  }

  try {
    const workspaceId = "f7d28b62-97f1-446c-9366-c682c2f8859a";
    const password = "FKT-ThisIsAnUnusableTestCredentialOnly-1234567890-Demo!";
    const requestBodies: Record<string, unknown> = {
      "provision-fkt-demo-users": {
        action: "prepare",
        credentials: [
          { email: "demo.owner@fkt.test", role: "owner", password },
          { email: "demo.editor@fkt.test", role: "editor", password },
          { email: "demo.viewer@fkt.test", role: "viewer", password },
        ],
      },
      "seed-fkt-demo-works": { workspaceId },
      "seed-fkt-demo-inspect": { workspaceId },
      "seed-fkt-demo-perito": {},
    };

    for (const [name, handler] of handlers) {
      const response = await handler(new Request("http://localhost:5173/functions/v1/" + name, {
        method: "POST",
        headers: { Origin: "http://localhost:5173", "Content-Type": "application/json" },
        body: JSON.stringify(requestBodies[name]),
      }));
      assertEquals(response.status, 401, name + " should reject a missing Bearer token");
      assertEquals(await response.json(), { error: "Sessão inválida." }, name + " response body");
      assertEquals(response.headers.get("Cache-Control"), "no-store");
    }
  } finally {
    for (const key of keys) {
      const value = previous.get(key);
      if (value === undefined) Deno.env.delete(key);
      else Deno.env.set(key, value);
    }
  }
});

Deno.test("Demo Edge Function handlers reject unsupported origins before authorization", async () => {
  for (const [name, handler] of handlers) {
    const response = await handler(new Request("https://example.test/functions/v1/" + name, {
      method: "POST",
      headers: { Origin: "https://untrusted.example" },
      body: "{}",
    }));
    assertEquals(response.status, 403, name + " should reject an unsupported origin");
  }
});
