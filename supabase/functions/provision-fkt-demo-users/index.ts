import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

// "admin" is a stable internal Demo persona key for the Inspect Manager actor.
 // It is provisioned as Core Editor; it is not a workspace-admin permission.
const ACCOUNTS = [
  { email: "demo.owner@fkt.test", role: "owner" },
  { email: "demo.admin@fkt.test", role: "admin" },
  { email: "demo.editor@fkt.test", role: "editor" },
  { email: "demo.viewer@fkt.test", role: "viewer" },
] as const;
const WORKSPACE_NAME = "FKT Demo Workspace";
const PRIMARY_MODULE = "obras";
const DEMO_MODULES = ["obras", "inspect"] as const;
const ALLOWED_ORIGINS = new Set([
  "https://fact-knowledge-tool.lovable.app",
  "https://v0-fact-knowledge-tool.vercel.app",
  "https://fkt-fact-knowledge-tool-git-main-rollbox.vercel.app",
  "https://fkt-fact-knowledge-tool-rollbox.vercel.app",
  "http://localhost:5173",
  "http://localhost:3000",
]);

function json(body: unknown, status: number, origin: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}


async function listAllUsers(admin: SupabaseClient) {
  const users = [];
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 1000) return users;
  }
  throw new Error("Não foi possível concluir a pesquisa paginada das contas Demo.");
}

// Derive stable per-account demo credentials from the private service-role key.
async function stableDemoPassword(email: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`fkt-demo-v2:${email}`),
  );
  const encoded = btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/g, "");
  return `FKT-${encoded}-Demo!`;
}

Deno.serve(async (req: Request) => {
  const requestOrigin = req.headers.get("Origin") ?? "";
  if (!ALLOWED_ORIGINS.has(requestOrigin)) return json({ error: "Origem não autorizada." }, 403, "https://fact-knowledge-tool.lovable.app");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: {
    "Access-Control-Allow-Origin": requestOrigin,
    "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  } });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405, requestOrigin);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Sessão inválida." }, 401, requestOrigin);

    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceRoleKey) throw new Error("Configuração Supabase incompleta.");

    const caller = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: callerData, error: callerError } = await caller.auth.getUser();
    if (callerError || !callerData.user) return json({ error: "Sessão inválida ou expirada." }, 401, requestOrigin);

    const { data: isGlobalAdmin, error: adminCheckError } = await caller.rpc("is_fkt_global_admin");
    if (adminCheckError) throw adminCheckError;
    if (isGlobalAdmin !== true) return json({ error: "Apenas o Administrador Global FKT pode provisionar contas demo." }, 403, requestOrigin);

    const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const listedUsers = await listAllUsers(admin);

    // Validate all collisions before changing any Auth account.
    const existingByEmail = new Map<string, (typeof listedUsers)[number]>();
    for (const account of ACCOUNTS) {
      const existing = listedUsers.find((item) => item.email?.toLowerCase() === account.email);
      if (existing && existing.app_metadata?.fkt_demo !== true) {
        return json({ error: `A conta ${account.email} já existe e não está marcada como demo. Não foi alterada.` }, 409, requestOrigin);
      }
      if (existing) existingByEmail.set(account.email, existing);
    }

    const credentials: Array<{ id: string; email: string; role: string; password: string; passwordStatus: "created" | "reset" | "initialized"; updatePassword: boolean; fingerprint: string }> = [];
    for (const account of ACCOUNTS) {
      const password = await stableDemoPassword(account.email, serviceRoleKey);
      const fingerprintBytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password)));
      const fingerprint = Array.from(fingerprintBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
      const existing = existingByEmail.get(account.email);
      if (existing) {
        const credentialsMatch = existing.app_metadata?.fkt_demo_credentials_fingerprint === fingerprint;
        credentials.push({
          id: existing.id,
          email: account.email,
          role: account.role,
          password,
          passwordStatus: credentialsMatch ? "initialized" : "reset",
          updatePassword: !credentialsMatch,
          fingerprint,
        });
      } else {
        const { data, error } = await admin.auth.admin.createUser({
          email: account.email,
          password,
          email_confirm: true,
          app_metadata: { fkt_demo: true, fkt_demo_role: account.role },
        });
        if (error) throw error;
        credentials.push({ id: data.user.id, email: account.email, role: account.role, password, passwordStatus: "created", updatePassword: false, fingerprint });
      }
    }

    const owner = credentials.find((item) => item.role === "owner")!;
    const { data: ownerRecord, error: ownerRecordError } = await admin.auth.admin.getUserById(owner.id);
    if (ownerRecordError) throw ownerRecordError;

    let workspaceId = ownerRecord.user.app_metadata?.fkt_demo_workspace_id as string | undefined;
    if (workspaceId) {
      const { data: workspace, error } = await admin.from("workspaces")
        .select("id, user_id, name").eq("id", workspaceId).maybeSingle();
      if (error) throw error;
      if (!workspace || workspace.user_id !== owner.id || workspace.name !== WORKSPACE_NAME) {
        throw new Error("O workspace referenciado pela conta demo não corresponde ao workspace esperado.");
      }
    } else {
      const { data: existingWorkspaces, error } = await admin.from("workspaces")
        .select("id, user_id, name").eq("user_id", owner.id).eq("name", WORKSPACE_NAME);
      if (error) throw error;
      if ((existingWorkspaces ?? []).length > 1) throw new Error("Foram encontrados vários workspaces demo; intervenção manual necessária.");
      if (existingWorkspaces?.[0]) {
        workspaceId = existingWorkspaces[0].id;
      } else {
        const { data: created, error: createError } = await admin.from("workspaces")
          .insert({ user_id: owner.id, modulo: PRIMARY_MODULE, name: WORKSPACE_NAME })
          .select("id").single();
        if (createError) throw createError;
        workspaceId = created.id;
      }
      const { error: metadataError } = await admin.auth.admin.updateUserById(owner.id, {
        app_metadata: { ...ownerRecord.user.app_metadata, fkt_demo: true, fkt_demo_workspace_id: workspaceId },
      });
      if (metadataError) throw metadataError;
    }

    const { data: currentModules, error: currentModulesError } = await admin.from("workspace_modules")
      .select("module_slug,is_active").eq("workspace_id", workspaceId);
    if (currentModulesError) throw currentModulesError;
    const unsupportedActiveModules = (currentModules ?? [])
      .filter((item) => item.is_active && !DEMO_MODULES.includes(item.module_slug as typeof DEMO_MODULES[number]))
      .map((item) => item.module_slug);
    if (unsupportedActiveModules.length > 0) {
      throw new Error(`O workspace Demo tem módulos activos fora do piloto (${unsupportedActiveModules.join(", ")}). Intervenção explícita necessária; não foram alterados.`);
    }
    for (const moduleSlug of DEMO_MODULES) {
      const current = (currentModules ?? []).find((item) => item.module_slug === moduleSlug);
      if (current?.is_active === true) continue;
      if (current?.is_active === false) {
        throw new Error(`O módulo ${moduleSlug} está explicitamente inactivo no workspace Demo. Não foi reactivado automaticamente.`);
      }
      const { error: moduleError } = await admin.from("workspace_modules").insert({
        workspace_id: workspaceId,
        module_slug: moduleSlug,
        is_active: true,
        activated_by: owner.id,
      });
      if (moduleError) throw moduleError;
    }

    const { error: onboardingError } = await admin.from("workspace_module_onboarding").upsert({
      workspace_id: workspaceId, module_slug: PRIMARY_MODULE, status: "in_progress",
      current_step: "first_record", started_at: new Date().toISOString(),
    }, { onConflict: "workspace_id,module_slug", ignoreDuplicates: true });
    if (onboardingError) throw onboardingError;

    for (const account of credentials) {
      if (account.role !== "owner") {
        const { error } = await admin.from("workspace_members").upsert({
          workspace_id: workspaceId, user_id: account.id, role: account.role === "admin" ? "editor" : account.role,
        }, { onConflict: "workspace_id,user_id" });
        if (error) throw error;
      }

      const { error: preferenceError } = await admin.from("user_workspace_preferences").upsert({
        workspace_id: workspaceId, user_id: account.id, active_module_slug: PRIMARY_MODULE,
      }, { onConflict: "workspace_id,user_id" });
      if (preferenceError) throw preferenceError;

      const { data: authRecord, error: authRecordError } = await admin.auth.admin.getUserById(account.id);
      if (authRecordError) throw authRecordError;
      const update: {
        password?: string;
        app_metadata: Record<string, unknown>;
      } = {
        app_metadata: {
          ...authRecord.user.app_metadata,
          fkt_demo: true,
          fkt_demo_workspace_id: workspaceId,
          fkt_demo_role: account.role,
          fkt_demo_credentials_initialized: true,
          fkt_demo_credentials_version: 2,
          fkt_demo_credentials_fingerprint: account.fingerprint,
        },
      };
      if (account.updatePassword) update.password = account.password;
      const { error: metadataError } = await admin.auth.admin.updateUserById(account.id, update);
      if (metadataError) throw metadataError;
    }

    return json({
      workspace: { id: workspaceId, name: WORKSPACE_NAME, module: PRIMARY_MODULE },
      modules: DEMO_MODULES,
      credentials: credentials.map(({ email, role, password, passwordStatus }) => ({
        email,
        role,
        displayRole: role === "admin" ? "Editor Core · Gerente Inspect" : role === "owner" ? "Owner" : role === "editor" ? "Editor" : "Viewer",
        password,
        passwordStatus,
      })),
      warning: "As credenciais são estáveis e exclusivas das contas fictícias FKT Demo. Não são enviadas por email. Use estas contas apenas com dados fictícios.",
    }, 200, requestOrigin);
  } catch (error) {
    console.error("FKT demo provisioning failed:", error);
    return json({ error: "Não foi possível concluir o provisionamento demo. Consulta os logs da Edge Function." }, 500, requestOrigin);
  }
});
