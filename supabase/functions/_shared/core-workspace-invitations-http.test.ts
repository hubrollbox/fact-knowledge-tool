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

Deno.test("workspace invitation handler rejects oversized request bodies before Supabase access", async () => {
  const response = await handleRequest(new Request("http://localhost/functions/v1/core-workspace-invitations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "list", padding: "x".repeat(17 * 1024) }),
  }));
  assertEquals(response.status, 413);
  assertEquals(await response.json(), { error: "Pedido demasiado grande." });
});

Deno.test("workspace invitation handler rejects malformed JSON before Supabase access", async () => {
  const response = await handleRequest(new Request("http://localhost/functions/v1/core-workspace-invitations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{invalid",
  }));
  assertEquals(response.status, 400);
  assertEquals(await response.json(), { error: "Pedido JSON inválido." });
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

function createAuthenticatedDependencies(options: {
  userId: string;
  isGlobalAdmin: boolean;
  accountAccess?: boolean;
  envOverrides?: Record<string, string>;
  rpcResponse?: { data: unknown; error: { code: string; message: string } | null };
  inviteLookup?: {
    workspace_id: string;
    id?: string;
    invited_email?: string;
    role?: string;
    status?: string;
    expires_at?: string;
  } | null;
}) {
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
      if (name === "fkt_account_access_status") return { data: { status: "approved" }, error: null };
      if (name === "manage_core_workspace_admin_operation") {
        return options.rpcResponse ?? { data: { id: "c7090000-0000-4000-8000-000000000001", status: "revoked", role: "viewer", user_id: "a7090000-0000-4000-8000-000000000003" }, error: null };
      }
      return { data: null, error: null };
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
        const query = {
          eq: () => query,
          order: async () => ({ data: [], error: null }),
          maybeSingle: async () => ({ data: options.inviteLookup ?? null, error: null }),
        };
        return { select: () => query };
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
    hasAccountAccess: async () => options.accountAccess ?? true,
    getEnv: (name: string) => ({
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_ANON_KEY: "anon-test-key",
      SUPABASE_SERVICE_ROLE_KEY: "service-test-key",
    } as Record<string, string>)[name] ?? options.envOverrides?.[name],
  };
  return { dependencies, calls };
}

async function postAction(
  body: Record<string, unknown>,
  dependencies: ReturnType<typeof createAuthenticatedDependencies>["dependencies"],
) {
  return await handleRequest(new Request("http://localhost/functions/v1/core-workspace-invitations", {
    method: "POST",
    headers: { Authorization: "Bearer valid-test-token", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }), dependencies);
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


const INVITE_ID = "c7090000-0000-4000-8000-000000000001";
const MEMBER_ID = "a7090000-0000-4000-8000-000000000003";

Deno.test("workspace invitation handler sends revoke through the authenticated caller RPC", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: OWNER_ID,
    isGlobalAdmin: false,
    rpcResponse: { data: { id: INVITE_ID, status: "revoked", role: "viewer" }, error: null },
  });
  const response = await postAction({ action: "revoke", workspace_id: WORKSPACE_ID, invite_id: INVITE_ID }, dependencies);
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { invite: { id: INVITE_ID, status: "revoked", role: "viewer" } });
  const mutation = calls.find((call) => call.name === "manage_core_workspace_admin_operation");
  assertEquals(mutation?.client, "user");
  assertEquals(mutation?.args, {
    _workspace_id: WORKSPACE_ID,
    _action: "revoke",
    _payload: { invite_id: INVITE_ID },
  });
});

Deno.test("workspace invitation handler changes invitation role only to Editor or Viewer through caller RPC", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: OWNER_ID,
    isGlobalAdmin: false,
    rpcResponse: { data: { id: INVITE_ID, status: "pending", role: "editor" }, error: null },
  });
  const response = await postAction({ action: "set_role", workspace_id: WORKSPACE_ID, invite_id: INVITE_ID, role: "editor" }, dependencies);
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { invite: { id: INVITE_ID, status: "pending", role: "editor" } });
  const mutation = calls.find((call) => call.name === "manage_core_workspace_admin_operation");
  assertEquals(mutation?.client, "user");
  assertEquals(mutation?.args, {
    _workspace_id: WORKSPACE_ID,
    _action: "set_invite_role",
    _payload: { invite_id: INVITE_ID, role: "editor" },
  });
});

Deno.test("workspace invitation handler rejects unsupported invitation roles before mutation", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({ userId: OWNER_ID, isGlobalAdmin: false });
  const response = await postAction({ action: "set_role", workspace_id: WORKSPACE_ID, invite_id: INVITE_ID, role: "admin" }, dependencies);
  assertEquals(response.status, 400);
  assertEquals(calls.some((call) => call.name === "manage_core_workspace_admin_operation"), false);
});

Deno.test("workspace invitation handler changes a member role through caller RPC", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: OWNER_ID,
    isGlobalAdmin: false,
    rpcResponse: { data: { user_id: MEMBER_ID, role: "viewer" }, error: null },
  });
  const response = await postAction({ action: "set_member_role", workspace_id: WORKSPACE_ID, member_user_id: MEMBER_ID, role: "viewer" }, dependencies);
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { member: { user_id: MEMBER_ID, role: "viewer" } });
  const mutation = calls.find((call) => call.name === "manage_core_workspace_admin_operation");
  assertEquals(mutation?.client, "user");
  assertEquals(mutation?.args, {
    _workspace_id: WORKSPACE_ID,
    _action: "set_member_role",
    _payload: { member_user_id: MEMBER_ID, role: "viewer" },
  });
});

Deno.test("workspace invitation handler prevents removing the workspace Owner before mutation", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({ userId: OWNER_ID, isGlobalAdmin: false });
  const response = await postAction({ action: "remove_member", workspace_id: WORKSPACE_ID, member_user_id: OWNER_ID }, dependencies);
  assertEquals(response.status, 403);
  assertEquals(calls.some((call) => call.name === "manage_core_workspace_admin_operation"), false);
});

Deno.test("workspace invitation handler removes a member through caller RPC", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: OWNER_ID,
    isGlobalAdmin: false,
    rpcResponse: { data: { user_id: MEMBER_ID }, error: null },
  });
  const response = await postAction({ action: "remove_member", workspace_id: WORKSPACE_ID, member_user_id: MEMBER_ID }, dependencies);
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { removed: true, user_id: MEMBER_ID });
  const mutation = calls.find((call) => call.name === "manage_core_workspace_admin_operation");
  assertEquals(mutation?.client, "user");
  assertEquals(mutation?.args, {
    _workspace_id: WORKSPACE_ID,
    _action: "remove_member",
    _payload: { member_user_id: MEMBER_ID },
  });
});

Deno.test("workspace invitation handler accepts a verified invitee through caller RPC", async () => {
  const rawToken = "test-token-with-43-characters-0123456789abc";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawToken));
  const tokenHash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: "a7090000-0000-4000-8000-000000000002",
    isGlobalAdmin: false,
    inviteLookup: { workspace_id: WORKSPACE_ID },
    rpcResponse: { data: { accepted: true, workspace_id: WORKSPACE_ID }, error: null },
  });
  const response = await postAction({ action: "accept", token: rawToken }, dependencies);
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { workspace_id: WORKSPACE_ID, accepted: true });
  const mutation = calls.find((call) => call.name === "manage_core_workspace_admin_operation");
  assertEquals(mutation?.client, "user");
  assertEquals(mutation?.args, {
    _workspace_id: WORKSPACE_ID,
    _action: "accept",
    _payload: { token_hash: tokenHash, actor_email: "actor@example.test" },
  });
});


Deno.test("workspace invitation handler maps an invitee identity rejection to HTTP 403", async () => {
  const rawToken = "test-token-with-43-characters-0123456789abc";
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: "a7090000-0000-4000-8000-000000000002",
    isGlobalAdmin: false,
    inviteLookup: { workspace_id: WORKSPACE_ID },
    rpcResponse: { data: null, error: { code: "42501", message: "O endereço de email não corresponde ao convite" } },
  });
  const response = await postAction({ action: "accept", token: rawToken }, dependencies);
  assertEquals(response.status, 403);
  assertEquals(await response.json(), { error: "O endereço de email não corresponde ao convite" });
  assertEquals(calls.some((call) => call.name === "manage_core_workspace_admin_operation"), true);
});

Deno.test("workspace invitation handler explains revocation after issuer authority loss", async () => {
  const rawToken = "test-token-with-43-characters-0123456789abc";
  const { dependencies } = createAuthenticatedDependencies({
    userId: "a7090000-0000-4000-8000-000000000002",
    isGlobalAdmin: false,
    inviteLookup: { workspace_id: WORKSPACE_ID },
    rpcResponse: {
      data: { accepted: false, workspace_id: null, revoked: true, reason: "issuer_authority_lost" },
      error: null,
    },
  });
  const response = await postAction({ action: "accept", token: rawToken }, dependencies);
  assertEquals(response.status, 410);
  assertEquals(await response.json(), {
    error: "Este convite foi invalidado porque quem o emitiu já não tem autoridade para o gerir.",
  });
});

Deno.test("workspace invitation handler maps an expired or unavailable invite to HTTP 410", async () => {
  const rawToken = "test-token-with-43-characters-0123456789abc";
  const { dependencies } = createAuthenticatedDependencies({
    userId: "a7090000-0000-4000-8000-000000000002",
    isGlobalAdmin: false,
    inviteLookup: { workspace_id: WORKSPACE_ID },
    rpcResponse: { data: null, error: { code: "P0002", message: "Convite inválido, expirado ou já utilizado" } },
  });
  const response = await postAction({ action: "accept", token: rawToken }, dependencies);
  assertEquals(response.status, 410);
  assertEquals(await response.json(), { error: "Convite inválido, expirado ou já utilizado" });
});


Deno.test("workspace invitation handler rejects an unapproved account before workspace access", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: OWNER_ID,
    isGlobalAdmin: false,
    accountAccess: false,
  });
  const response = await postAction({ action: "list", workspace_id: WORKSPACE_ID }, dependencies);
  assertEquals(response.status, 403);
  assertEquals(await response.json(), { error: "A conta não está autorizada a utilizar o FKT." });
  assertEquals(calls.some((call) => call.name === "from:workspaces"), false);
});

Deno.test("workspace invitation handler rejects Editor member mutations before caller RPC", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: MEMBER_ID,
    isGlobalAdmin: false,
  });
  const response = await postAction({
    action: "remove_member",
    workspace_id: WORKSPACE_ID,
    member_user_id: "a7090000-0000-4000-8000-000000000002",
  }, dependencies);
  assertEquals(response.status, 403);
  assertEquals(await response.json(), {
    error: "Só o titular ou o administrador global pode gerir os convites deste workspace.",
  });
  assertEquals(calls.some((call) => call.name === "manage_core_workspace_admin_operation"), false);
});

Deno.test("workspace invitation handler allows Global Admin mutation while preserving caller identity", async () => {
  const globalAdminId = "a7090000-0000-4000-8000-000000000004";
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: globalAdminId,
    isGlobalAdmin: true,
    rpcResponse: { data: { id: INVITE_ID, status: "revoked", role: "viewer" }, error: null },
  });
  const response = await postAction({
    action: "revoke",
    workspace_id: WORKSPACE_ID,
    invite_id: INVITE_ID,
  }, dependencies);
  assertEquals(response.status, 200);
  const mutation = calls.find((call) => call.name === "manage_core_workspace_admin_operation");
  assertEquals(mutation?.client, "user");
  assertEquals(calls.some((call) => call.client === "admin" && call.name === "manage_core_workspace_admin_operation"), false);
});


Deno.test("workspace invitation handler reports unavailable email configuration without creating a token", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: OWNER_ID,
    isGlobalAdmin: false,
  });
  const response = await postAction({
    action: "resend",
    workspace_id: WORKSPACE_ID,
    invite_id: INVITE_ID,
  }, dependencies);
  assertEquals(response.status, 503);
  assertEquals(await response.json(), { error: "O serviço de envio de email não está configurado." });
  assertEquals(calls.some((call) => call.name === "manage_core_workspace_admin_operation"), false);
});

Deno.test("workspace invitation handler does not send setup confirmation on behalf of Global Admin", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: "a7090000-0000-4000-8000-000000000004",
    isGlobalAdmin: true,
  });
  const response = await postAction({
    action: "send_setup_confirmation",
    workspace_id: WORKSPACE_ID,
  }, dependencies);
  assertEquals(response.status, 403);
  assertEquals(await response.json(), {
    error: "Só o titular pode concluir a configuração deste workspace.",
  });
  assertEquals(calls.some((call) => call.name === "manage_core_workspace_admin_operation"), false);
});

Deno.test("workspace invitation handler rejects resend for an invitation outside the selected workspace", async () => {
  const { dependencies } = createAuthenticatedDependencies({
    userId: OWNER_ID,
    isGlobalAdmin: false,
    envOverrides: {
      RESEND_API_KEY: "test-resend-key",
      INVITATIONS_FROM_EMAIL: "FKT <no-reply@example.test>",
      APP_URL: "https://fkt.example.test",
    },
    inviteLookup: null,
  });
  const response = await postAction({
    action: "resend",
    workspace_id: WORKSPACE_ID,
    invite_id: INVITE_ID,
  }, dependencies);
  assertEquals(response.status, 404);
  assertEquals(await response.json(), { error: "Convite pendente de envio não encontrado." });
});


Deno.test("workspace invitation handler expires an overdue pending-delivery invite during resend", async () => {
  const { dependencies, calls } = createAuthenticatedDependencies({
    userId: OWNER_ID,
    isGlobalAdmin: false,
    envOverrides: {
      RESEND_API_KEY: "test-resend-key",
      INVITATIONS_FROM_EMAIL: "FKT <no-reply@example.test>",
      APP_URL: "https://fkt.example.test",
    },
    inviteLookup: {
      workspace_id: WORKSPACE_ID,
      id: INVITE_ID,
      invited_email: "invitee@example.test",
      role: "editor",
      status: "pending_delivery",
      expires_at: "2000-01-01T00:00:00.000Z",
    },
    rpcResponse: { data: { id: INVITE_ID, status: "expired" }, error: null },
  });
  const response = await postAction({
    action: "resend",
    workspace_id: WORKSPACE_ID,
    invite_id: INVITE_ID,
  }, dependencies);
  assertEquals(response.status, 410);
  assertEquals(await response.json(), { error: "O convite expirou. Crie um novo convite." });
  const mutation = calls.find((call) => call.name === "manage_core_workspace_admin_operation");
  assertEquals(mutation?.client, "user");
  assertEquals(mutation?.args, {
    _workspace_id: WORKSPACE_ID,
    _action: "expire",
    _payload: { invite_id: INVITE_ID },
  });
});
