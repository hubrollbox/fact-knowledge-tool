import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { authorizeDemoRequest } from "../_shared/demo-edge-auth.ts";

// Demo accounts use only the approved Core roles. Inspect Manager is a functional
// establishment role assigned to the Core Editor by the Inspect seed.
const ACCOUNTS = [
  { email: "demo.owner@fkt.test", role: "owner" },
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
  "https://fkt-fact-knowledge-tool-git-fix-576-reconcile-gl-78267a-rollbox.vercel.app",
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


Deno.serve(async (req: Request) => {
  let actorUserId: string | null = null;
  let auditWorkspaceId: string | null = null;
  let adminClient: SupabaseClient | null = null;
  const createdAccountEmails: string[] = [];
  let provisioningCompleted = false;
  const credentials: Array<{ id: string; email: string; role: string; password: string | null; passwordStatus: "created" | "initialized" | "reset" }> = [];
  let auditAction: "prepare" | "reset_credentials" = "prepare";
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
    const requestBody = await req.json().catch(() => null) as {
      action?: string;
      credentials?: Array<{ email: string; role: string; password: string }>;
    } | null;
    const requestedAction = requestBody?.action;
    if (!requestBody || (requestedAction !== "prepare" && requestedAction !== "reset_credentials")) {
      return json({ error: "É necessária uma acção explícita de preparação ou reposição de credenciais." }, 400, requestOrigin);
    }
    auditAction = requestedAction;
    const submittedCredentials = requestBody.credentials;
    if (!Array.isArray(submittedCredentials) || submittedCredentials.length !== ACCOUNTS.length) {
      return json({ error: "É necessário fornecer as credenciais pré-geradas para as três contas Demo." }, 400, requestOrigin);
    }
    const submittedByEmail = new Map(submittedCredentials.map((item) => [item.email, item]));
    for (const account of ACCOUNTS) {
      const submitted = submittedByEmail.get(account.email);
      if (!submitted || submitted.role !== account.role || typeof submitted.password !== "string" ||
          submitted.password.length < 40 || submitted.password.length > 100 ||
          !/^FKT-[A-Za-z0-9_-]+-Demo!$/.test(submitted.password)) {
        return json({ error: `Credenciais inválidas para a conta Demo ${account.email}.` }, 400, requestOrigin);
      }
    }
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ") || authorization.length <= "Bearer ".length) {
      return json({ error: "Sessão inválida." }, 401, requestOrigin);
    }
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceRoleKey) throw new Error("Configuração Supabase incompleta.");

    let caller: SupabaseClient | null = null;
    const authorizationResult = await authorizeDemoRequest(
      authorization,
      async (token) => {
        const callerClient = createClient(url, anonKey, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: { headers: { Authorization: token } },
        });
        caller = callerClient;
        const { data, error } = await callerClient.auth.getUser();
        return { userId: data.user?.id ?? null, error };
      },
      async () => {
        const callerClient = caller;
        if (!callerClient) throw new Error("Cliente de sessão indisponível.");
        const { data, error } = await callerClient.rpc("is_fkt_global_admin");
        return { isGlobalAdmin: data, error };
      },
    );
    if (!authorizationResult.authorized) {
      return json({ error: authorizationResult.error }, authorizationResult.status, requestOrigin);
    }
    actorUserId = authorizationResult.userId;

    const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    adminClient = admin;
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

    if (requestedAction === "reset_credentials") {
      const existingAccounts = ACCOUNTS.map((account) => ({ account, existing: existingByEmail.get(account.email) }));
      if (existingAccounts.some(({ existing }) => !existing)) {
        return json({ error: "As três contas Demo têm de existir antes de repor as credenciais. Nenhuma palavra-passe foi alterada." }, 409, requestOrigin);
      }
      for (const { account, existing } of existingAccounts) {
        if (existing!.app_metadata?.fkt_demo_role !== account.role) {
          return json({ error: `A conta ${account.email} não tem o papel Demo esperado. Nenhuma palavra-passe foi alterada.` }, 409, requestOrigin);
        }
      }
      const ownerAccount = existingAccounts.find(({ account }) => account.role === "owner")!.existing!;
      const workspaceId = ownerAccount.app_metadata?.fkt_demo_workspace_id;
      if (typeof workspaceId !== "string" || !workspaceId || existingAccounts.some(({ existing }) => existing!.app_metadata?.fkt_demo_workspace_id !== workspaceId)) {
        return json({ error: "As contas Demo não partilham o mesmo workspace reservado. Nenhuma palavra-passe foi alterada." }, 409, requestOrigin);
      }
      const { data: workspace, error: workspaceError } = await admin.from("workspaces")
        .select("id,user_id,name").eq("id", workspaceId).eq("user_id", ownerAccount.id).eq("name", WORKSPACE_NAME).maybeSingle();
      if (workspaceError) throw workspaceError;
      if (!workspace) return json({ error: "O workspace reservado não corresponde à conta Owner. Nenhuma palavra-passe foi alterada." }, 409, requestOrigin);
      auditWorkspaceId = workspaceId;
      for (const { account, existing } of existingAccounts) {
        const password = submittedByEmail.get(account.email)!.password;
        const { error: passwordError } = await admin.auth.admin.updateUserById(existing!.id, { password });
        if (passwordError) throw new Error(`Não foi possível repor a palavra-passe de ${account.email}: ${passwordError.message}`);
        credentials.push({ id: existing!.id, email: account.email, role: account.role, password, passwordStatus: "reset" });
      }
      provisioningCompleted = true;
      const { error: auditError } = await admin.from("fkt_demo_provision_audit").insert({
        actor_user_id: actorUserId,
        action: "reset_credentials",
        status: "succeeded",
        target_emails: ACCOUNTS.map((account) => account.email),
        created_accounts: [],
        workspace_id: workspaceId,
      });
      if (auditError) throw new Error(`As palavras-passe foram repostas, mas a auditoria falhou: ${auditError.message}`);
      return json({
        workspace: { id: workspaceId, name: WORKSPACE_NAME, module: PRIMARY_MODULE },
        modules: DEMO_MODULES,
        credentials: credentials.map(({ email, role, password, passwordStatus }) => ({
          email, role,
          displayRole: role === "owner" ? "Owner" : role === "editor" ? "Editor Core · Gestor Inspect" : "Viewer",
          password, passwordStatus,
        })),
        warning: "As três palavras-passe foram substituídas. Guarde as novas credenciais; são apresentadas uma única vez e não são enviadas por email.",
      }, 200, requestOrigin);
    }

    for (const account of ACCOUNTS) {
      const existing = existingByEmail.get(account.email);
      if (existing) {
        credentials.push({ id: existing.id, email: account.email, role: account.role, password: null, passwordStatus: "initialized" });
      } else {
        const password = submittedByEmail.get(account.email)!.password;
        const { data, error } = await admin.auth.admin.createUser({
          email: account.email,
          password,
          email_confirm: true,
          app_metadata: { fkt_demo: true, fkt_demo_role: account.role },
        });
        if (error) throw error;
        createdAccountEmails.push(account.email);
        credentials.push({ id: data.user.id, email: account.email, role: account.role, password, passwordStatus: "created" });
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

    if (!workspaceId) throw new Error("Não foi possível determinar o workspace Demo.");
    auditWorkspaceId = workspaceId;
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
        activated_by: actorUserId,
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
        const { data: membership, error: membershipError } = await admin.from("workspace_members")
          .select("role").eq("workspace_id", workspaceId).eq("user_id", account.id).maybeSingle();
        if (membershipError) throw membershipError;
        if (membership && membership.role !== account.role) {
          throw new Error(`A conta demo ${account.email} já tem o papel ${membership.role} neste workspace. Não foi alterado.`);
        }
        if (!membership) {
          const { error } = await admin.from("workspace_members").insert({
            workspace_id: workspaceId, user_id: account.id, role: account.role,
          });
          if (error) throw error;
        }
      }

      const { data: preference, error: preferenceReadError } = await admin.from("user_workspace_preferences")
        .select("active_module_slug").eq("workspace_id", workspaceId).eq("user_id", account.id).maybeSingle();
      if (preferenceReadError) throw preferenceReadError;
      if (!preference) {
        const { error: preferenceInsertError } = await admin.from("user_workspace_preferences").insert({
          workspace_id: workspaceId, user_id: account.id, active_module_slug: PRIMARY_MODULE,
        });
        if (preferenceInsertError) throw preferenceInsertError;
      }

      const { data: authRecord, error: authRecordError } = await admin.auth.admin.getUserById(account.id);
      if (authRecordError) throw authRecordError;
      const metadata = authRecord.user.app_metadata ?? {};
      if (metadata.fkt_demo_workspace_id && metadata.fkt_demo_workspace_id !== workspaceId) {
        throw new Error(`A conta demo ${account.email} está associada a outro workspace. Intervenção manual necessária.`);
      }
      if (metadata.fkt_demo_role && metadata.fkt_demo_role !== account.role) {
        throw new Error(`A conta demo ${account.email} tem um papel de demonstração divergente. Não foi alterado.`);
      }
      const update = {
        app_metadata: {
          ...metadata,
          fkt_demo: true,
          fkt_demo_workspace_id: workspaceId,
          fkt_demo_role: account.role,
          fkt_demo_credentials_initialized: true,
        },
      };
      const { error: metadataError } = await admin.auth.admin.updateUserById(account.id, update);
      if (metadataError) throw metadataError;
    }

    provisioningCompleted = true;

    const { error: auditError } = await admin.from("fkt_demo_provision_audit").insert({
      actor_user_id: actorUserId,
      action: requestedAction,
      status: "succeeded",
      target_emails: ACCOUNTS.map((account) => account.email),
      workspace_id: workspaceId,
      created_accounts: createdAccountEmails,
    });
    if (auditError) throw new Error(`Não foi possível registar a auditoria do provisionamento: ${auditError.message}`);

    return json({
      workspace: { id: workspaceId, name: WORKSPACE_NAME, module: PRIMARY_MODULE },
      modules: DEMO_MODULES,
      credentials: credentials.map(({ email, role, password, passwordStatus }) => ({
        email,
        role,
        displayRole: role === "owner" ? "Owner" : role === "editor" ? "Editor Core · Gestor Inspect" : "Viewer",
        password,
        passwordStatus,
      })),
      warning: "As palavras-passe só são apresentadas nesta resposta quando uma conta é criada agora. Contas já existentes nunca têm a palavra-passe revelada ou reposta por esta operação. Guarde imediatamente as credenciais novas; não são enviadas por email. Use apenas dados fictícios.",
    }, 200, requestOrigin);
  } catch (error) {
    console.error("fkt_demo_provisioning_failed");
    if (provisioningCompleted) {
      return json({
        status: "completed_audit_failed",
        message: "As contas e o workspace foram configurados, mas o registo de auditoria não foi confirmado. Repita a operação para voltar a tentar o registo; as palavras-passe existentes não serão alteradas.",
        workspace: auditWorkspaceId ? { id: auditWorkspaceId, name: WORKSPACE_NAME, module: PRIMARY_MODULE } : null,
        credentials: credentials.map(({ email, role, password, passwordStatus }) => ({
          email,
          role,
          displayRole: role === "owner" ? "Owner" : role === "editor" ? "Editor Core · Gestor Inspect" : "Viewer",
          password,
          passwordStatus,
        })),
        warning: "Configuração concluída; auditoria pendente. Não execute novamente a criação de contas por outro processo.",
      }, 200, requestOrigin);
    }
    if (actorUserId && adminClient) {
      const { error: auditError } = await adminClient.from("fkt_demo_provision_audit").insert({
        actor_user_id: actorUserId,
        action: auditAction,
        status: "failed",
        target_emails: ACCOUNTS.map((account) => account.email),
        workspace_id: auditWorkspaceId,
        created_accounts: createdAccountEmails,
      });
      if (auditError) console.error("fkt_demo_failure_audit_persist_failed");
    }
    if (credentials.some((account) => account.password !== null)) {
      return json({
        status: "partial_failure",
        message: "O provisionamento ficou incompleto. Guarde as palavras-passe apresentadas e volte a executar a preparação para concluir a configuração. Não utilize as contas até a operação terminar com sucesso.",
        workspace: auditWorkspaceId ? { id: auditWorkspaceId, name: WORKSPACE_NAME, module: PRIMARY_MODULE } : null,
        credentials: credentials.map(({ email, role, password, passwordStatus }) => ({
          email,
          role,
          displayRole: role === "owner" ? "Owner" : role === "editor" ? "Editor Core · Gestor Inspect" : "Viewer",
          password,
          passwordStatus,
        })),
        warning: "Falha parcial: as credenciais das contas criadas agora são apresentadas para evitar a sua perda. A configuração ainda não está concluída.",
      }, 200, requestOrigin);
    }
    return json({ error: "Não foi possível concluir o provisionamento demo. Consulta os logs da Edge Function." }, 500, requestOrigin);
  }
});
