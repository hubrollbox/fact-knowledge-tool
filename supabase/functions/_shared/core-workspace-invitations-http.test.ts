import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handleRequest } from "../core-workspace-invitations/index.ts";

Deno.test("workspace invitation handler answers OPTIONS without Supabase configuration", async () => {
  const response = await handleRequest(new Request("http://localhost/functions/v1/core-workspace-invitations", {
    method: "OPTIONS",
  }));
  assertEquals(response.status, 200);
  assertEquals(await response.text(), "ok");
  assertEquals(response.headers.get("Access-Control-Allow-Methods"), "POST, OPTIONS");
});

Deno.test("workspace invitation handler rejects unsupported methods before Supabase access", async () => {
  const response = await handleRequest(new Request("http://localhost/functions/v1/core-workspace-invitations", {
    method: "GET",
  }));
  assertEquals(response.status, 405);
  assertEquals(await response.json(), { error: "Método não permitido." });
});

Deno.test("workspace invitation handler rejects a missing Bearer token before Supabase access", async () => {
  const response = await handleRequest(new Request("http://localhost/functions/v1/core-workspace-invitations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "list", workspace_id: "b7090000-0000-4000-8000-000000000001" }),
  }));
  assertEquals(response.status, 401);
  assertEquals(await response.json(), { error: "Sessão inválida." });
});
