import { createClient } from "npm:@supabase/supabase-js@2";

const EMAILS = [
  { email: "demo.owner@fkt.test", role: "owner" as const },
  { email: "demo.admin@fkt.test", role: "admin" as const },
  { email: "demo.editor@fkt.test", role: "editor" as const },
  { email: "demo.viewer@fkt.test", role: "viewer" as const },
] as const;
const WORKSPACE_NAME = "FKT Demo Workspace";
const MODULE = "obras";
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://fact-knowledge-tool.lovable.app",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function response(body: unknown, status = 200, origin = "https://fact-knowledge-tool.lovable.app"): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function generatePassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%_-";
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  const allowedOrigins = new Set([
    "https://fact-knowledge-tool.lovable.app",
    "https://v0-fact-knowledge-tool.vercel.app",
    "http://localhost:5173",
  ]);
  const headers = { ...corsHeaders, "Access-Control-Allow-Origin": allowedOrigins.has(origin ?? "") ? origin! : "https://fact-knowledge-tool.lovable.app" };
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405, headers["Access-Control-Allow-Origin"]);
  if (!allowedOrigins.has(origin ?? "")) return response({ error: "Origem não autorizada." }, 403);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return response({ error: "Sessão inválida." }, 401, headers["Access-Control-Allow-Origin"]);

    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceRoleKey) throw new Error("Configuração Supabase incompleta.");

    const callerClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: callerData, error: callerError } = await callerClient.auth.getUser();
    if (callerError || !callerData.user) return response({ error: "Sessão inválida ou expirada." }, 401, headers["Access-Control-Allow-Origin"]);

    const { data: isGlobalAdmin, error: adminCheckError } = await callerClient.rpc("is_fkt_global_admin");
    if (adminCheckError) throw adminCheckError;
    if (isGlobalAdmin !== true) return response({ error: "Apenas o Administrador Global FKT pode provisionar as contas demo." }, 403, headers["Access-Control-Allow-Origin"]);

    const admin = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const demoUsers: Array<{ id: string; email: string; role: string; password: string }> = [];
    for (const account of EMAILS) {
      const { data: listed, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (listError) throw listError;
      const existing = listed.users.find((item) => item.email?.toLowerCase() === account.email);
      const password = generatePassword();
      let userId: string;

      if (existing) {
        if (existing.app_metadata?.fkt_demo !== true) {
          return response({ error: `A conta ${account.email} já existe e não está marcada como conta demo. Não foi alterada.` }, 409);
        }
        const { data, error } = await admin.auth.admin.updateUserById(existing.id, {
          password,
          email_confirm: true,
          app_metadata: { ...existing.app_metadata, fkt_demo: true },
        });
        if (error) throw error;
        userId = data.user.id;
      } else {
        const { data, error } = await admin.auth.admin.createUser({
          email: account.email,
          password,
          email_confirm: true,
          app_metadata: { ...existing.app_metadata, fkt_demo: true },
        });
        if (error) throw error;
        userId = data.user.id;
      }
      demoUsers.push({ id: userId, email: account.email, role: account.role, password });
    }

    const owner = demoUsers.find((item) => item.role === "owner")!;
    const { data: ownerAuth, error: ownerAuthError } = await admin.auth.admin.getUserById(owner.id);
    if (ownerAuthError) throw ownerAuthError;

    let workspaceId = ownerAuth.user.app_metadata?.fkt_demo_workspace_id as string | undefined;
    if (workspaceId) {
      const { data: workspace, error } = await admin.from("workspaces").select("id, user_id, name").eq("id", workspaceId).maybeSingle();
      if (error) throw error;
      if (!workspace || workspace.user_id !== owner.id || workspace.name !== WORKSPACE_NAME) {
        throw new Error("O identificador do workspace demo guardado na conta owner não corresponde ao workspace esperado.");
      }
    } else {
      const { data: existingWorkspaces, error } = await admin.from("workspaces")
        .select("id, user_id, name").eq("user_id", owner.id).eq("name", WORKSPACE_NAME);
      if (error) throw error;
      if ((existingWorkspaces ?? []).length > 1) throw new Error("Existem vários workspaces demo para a conta owner; intervenção manual necessária.");
      if (existingWorkspaces?.[0]) {
        workspaceId = existingWorkspaces[0].id;
      } else {
        const { data: created, error: createError } = await admin.from("workspaces")
          .insert({ user_id: owner.id, modulo: MODULE, name: WORKSPACE_NAME })
          .select("id").single();
        if (createError) throw createError;
        workspaceId = created.id;
      }
      const { error: metadataError } = await admin.auth.admin.updateUserById(owner.id, {
        app_metadata: { ...ownerAuth.user.app_metadata, fkt_demo: true, fkt_demo_workspace_id: workspaceId },
      });
      if (metadataError) throw metadataError;
    }

    const { error: moduleError } = await admin.from("workspace_modules").upsert({
      workspace_id: workspaceId, module_slug: MODULE, is_active: true, activated_by: owner.id,
    }, { onConflict: "workspace_id,module_slug" });
    if (moduleError) throw moduleError;

    const { error: onboardingError } = await admin.from("workspace_module_onboarding").upsert({
      workspace_id: workspaceId, module_slug: MODULE, status: "in_progress",
      current_step: "first_record", started_at: new Date().toISOString(),
    }, { onConflict: "workspace_id,module_slug", ignoreDuplicates: true });
    if (onboardingError) throw onboardingError;

    for (const account of demoUsers) {
      if (account.role !== "owner") {
        const { error } = await admin.from("workspace_members").upsert({
          workspace_id: workspaceId, user_id: account.id, role: account.role,
        }, { onConflict: "workspace_id,user_id" });
        if (error) throw error;
      }
      const { error } = await admin.from("user_workspace_preferences").upsert({
        workspace_id: workspaceId, user_id: account.id, active_module_slug: MODULE,
      }, { onConflict: "workspace_id,user_id" });
      if (error) throw error;
      const { error: metadataError } = await admin.auth.admin.updateUserById(account.id, {
        app_metadata: { ...(await admin.auth.admin.getUserById(account.id)).data.user.app_metadata, fkt_demo: true, fkt_demo_workspace_id: workspaceId, fkt_demo_role: account.role },
      });
      if (metadataError) throw metadataError;
    }

    return response({
      workspace: { id: workspaceId, name: WORKSPACE_NAME, module: MODULE },
      credentials: demoUsers.map(({ email, role, password }) => ({ email, role, password })),
      warning: "As palavras-passe são apresentadas nesta resposta uma única vez. Guarda-as num gestor de palavras-passe. As contas estão confirmadas e não recebem mensagens de email.",
    });
  } catch (error) {
    console.error("FKT demo provisioning failed:", error);
    return response({ error: "Não foi possível concluir o provisionamento demo. Consulta os logs da Edge Function." }, 500, headers["Access-Control-Allow-Origin"]);
  }
});
