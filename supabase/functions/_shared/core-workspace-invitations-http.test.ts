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

const OWNER_ID = "a7090000-0000-4000-8000-000000000001";
const WORKSPACE_ID = "b7090000-0000-4000-8000-000000000001";

function createAuthenticatedDependencies(options: { userId: string; isGlobalAdmin: boolean }) {
  const calls: Array<{ client: "user" | "admin"; name: string; args?: unknown }> = [];
  const userClient = {
    auth: {
      getUser: async (token: string) => {
        calls.push({ client: "user", name: "auth.getUser", args: token });
        return {
          data: { user: { id: options.userId, email: "actor@example.test", email_confirmed_at: "2026-01-01T00:00:00Z" } },
          error: null,
        };
      },
    },
    rpc: async (name: string, args?: unknown) => {
      calls.push({ client: "user", name, args });
      if (name === "is_fkt_global_admin") return { data: options.isGlobalAdmin, error: null };
      return { data: { status: "approved" }, error: null };
    },
  };
  const adminClient = {
    from: (table: string) => {
      calls.push({ client: "admin", name: `from:${table}` });
      if (table === "workspaces") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: WORKSPACE_ID, user_id: OWNER_ID, name: "Workspace de teste" },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "workspace_invites") {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({ data: [], error: null }),
            }),
          }),
        };
      }
      throw new Error(`Tabela inesperada: ${table}`);
    },
  };
  const dependencies = {
    createClient: ((url: string, key: string, config?: unknown) => {
      calls.push({ client: key === "anon-test-key" ? "user" : "admin", name: "createClient", args: config });
      return key === "anon-test-key" ? userClient : adminClient;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }) as (...args: any[]) => any,
    hasAccountAccess: async () => true,
    getEnv: (name: string) => ({
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_ANON_KEY: "anon-test-key",
      SUPABASE_SERVICE_ROLE_KEY: "service-test-key",
    } as Record<string, string>)[name],
  };
  return { dependencies, calls };
}

async function postListRequest() {
  return await handleRequest(new Request("http://localhost/functions/v1/core-workspace-invitations", {
    method: "POST",
    headers: { Authorization: "Bearer valid-test-token", "Content-Type": "application/json" },
    body: JSON.stringify({ action: "list", workspace_id: WORKSPACE_ID }),
  }));
}

Deno.test("workspace invitation handler allows the authenticated workspace Owner and uses the caller RPC client", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({ userId: OWNER_ID, isGlobalAdmin: false });
  const response = await handleRequest(new Request("http://localhost/functions/v1/core-workspace-invitations", {
    method: "POST",
    headers: { Authorization: "Bearer valid-test-token", "Content-Type": "application/json" },
    body: JSON.stringify({ action: "list", workspace_id: WORKSPACE_ID }),
  }), dependencies);
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { invites: [] });
  assertEquals(calls.some((call) => call.client === "admin" && call.name === "from:workspace_invites"), true);
  assertEquals(calls.some((call) => call.client === "user" && call.name === "is_fkt_global_admin"), true);
});

Deno.test("workspace invitation handler allows Global Admin without workspace ownership", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: "a7090000-0000-4000-8000-000000000004",
    isGlobalAdmin: true,
  });
  const response = await handleRequest(new Request("http://localhost/functions/v1/core-workspace-invitations", {
    method: "POST",
    headers: { Authorization: "Bearer valid-test-token", "Content-Type": "application/json" },
    body: JSON.stringify({ action: "list", workspace_id: WORKSPACE_ID }),
  }), dependencies);
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { invites: [] });
  assertEquals(calls.some((call) => call.client === "admin" && call.name === "from:workspace_invites"), true);
});

Deno.test("workspace invitation handler rejects an authenticated non-owner who is not Global Admin", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: "a7090000-0000-4000-8000-000000000003",
    isGlobalAdmin: false,
  });
  const response = await handleRequest(new Request("http://localhost/functions/v1/core-workspace-invitations", {
    method: "POST",
    headers: { Authorization: "Bearer valid-test-token", "Content-Type": "application/json" },
    body: JSON.stringify({ action: "list", workspace_id: WORKSPACE_ID }),
  }), dependencies);
  assertEquals(response.status, 403);
  assertEquals(await response.json(), {
    error: "Só o titular ou o administrador global pode gerir os convites deste workspace.",
  });
  assertEquals(calls.some((call) => call.client === "admin" && call.name === "from:workspace_invites"), false);
});
