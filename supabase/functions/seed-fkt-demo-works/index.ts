import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { buildWorksDemoSeed, hasExpectedDemoRelations } from "../_shared/demoWorksSeed.ts";

const DEMO_ACCOUNTS = [
  { email: "demo.owner@fkt.test", role: "owner" },
  { email: "demo.admin@fkt.test", role: "admin" },
  { email: "demo.editor@fkt.test", role: "editor" },
  { email: "demo.viewer@fkt.test", role: "viewer" },
] as const;
const WORKSPACE_NAME = "FKT Demo Workspace";
const ALLOWED_ORIGINS = new Set([
  "https://fact-knowledge-tool.lovable.app",
  "https://v0-fact-knowledge-tool.vercel.app",
  "http://localhost:5173",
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

async function listAllUsers(admin: SupabaseClient<any, "public", "public", any, any>) {
  const users = [];
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 1000) return users;
  }
  throw new Error("Não foi possível concluir a pesquisa paginada das contas Demo.");
}

type SeedRow = Record<string, unknown> & { id: string; workspace_id: string; obra_id?: string };

async function createDemoActor(
  admin: SupabaseClient<any, "public", "public", any, any>,
  url: string,
  anonKey: string,
  email: string,
): Promise<SupabaseClient<any, "public", "public", any, any>> {
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (linkError) throw linkError;
  const tokenHash = link.properties?.hashed_token;
  if (!tokenHash) throw new Error(`Não foi possível gerar sessão autenticada para ${email}.`);

  const authClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: verified, error: verifyError } = await authClient.auth.verifyOtp({
    token_hash: tokenHash,
    type: "magiclink",
  });
  if (verifyError || !verified.session) {
    throw new Error(`Não foi possível iniciar sessão autenticada para ${email}: ${verifyError?.message ?? "sessão ausente"}`);
  }

  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${verified.session.access_token}` } },
  });
}

async function insertMissing(
  actor: SupabaseClient<any, "public", "public", any, any>,
  table: "obras" | "obras_visitas" | "obras_ocorrencias" | "obras_acoes",
  rows: SeedRow[],
) {
  const ids = rows.map((row) => row.id);
  const selectedColumns = {
    obras: "id,workspace_id",
    obras_visitas: "id,workspace_id,obra_id",
    obras_ocorrencias: "id,workspace_id,obra_id,visita_id",
    obras_acoes: "id,workspace_id,obra_id,ocorrencia_id,visita_id",
  }[table];
  const { data: existing, error: existingError } = await actor.from(table)
    .select(selectedColumns).in("id", ids);
  if (existingError) throw existingError;

  const existingRows = (existing ?? []) as unknown as SeedRow[];
  if (!hasExpectedDemoRelations(rows, existingRows, false)) {
    throw new Error(`Os IDs Demo existentes em ${table} têm workspace ou relações divergentes; nenhuma linha foi substituída.`);
  }

  const existingIds = new Set(existingRows.map((row) => row.id));
  const missing = rows.filter((row) => !existingIds.has(row.id));
  if (missing.length > 0) {
    const { error } = await actor.from(table).insert(missing);
    if (error) throw error;
  }

  const { data: verified, error: verifyError } = await actor.from(table)
    .select(selectedColumns).in("id", ids);
  if (verifyError) throw verifyError;
  const verifiedRows = (verified ?? []) as unknown as SeedRow[];
  if (!hasExpectedDemoRelations(rows, verifiedRows)) {
    throw new Error(`A verificação final de ${table} detectou registos em falta ou relações/workspace divergentes.`);
  }

  return { total: rows.length, added: missing.length, already_present: rows.length - missing.length };
}


function sameSeedValue(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

async function insertNatural(
  actor: SupabaseClient<any, "public", "public", any, any>,
  table: string,
  filters: Record<string, unknown>,
  row: Record<string, unknown>,
  verifyFields: string[],
) {
  let query = actor.from(table).select("*");
  for (const [column, value] of Object.entries(filters)) {
    query = value === null ? query.is(column, null) : query.eq(column, value);
  }
  const { data: existing, error: readError } = await query.maybeSingle();
  if (readError) throw readError;
  if (existing) {
    for (const field of verifyFields) {
      if (!sameSeedValue((existing as Record<string, unknown>)[field], row[field])) {
        throw new Error(`O registo Demo existente em ${table} diverge no campo ${field}; não foi alterado.`);
      }
    }
    return { data: existing as Record<string, unknown>, added: false };
  }
  const { data, error } = await actor.from(table).insert(row).select("*").single();
  if (error) throw error;
  return { data: data as Record<string, unknown>, added: true };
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

    const body = await req.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(workspaceId)) {
      return json({ error: "Workspace Demo inválido." }, 400, requestOrigin);
    }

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
    if (isGlobalAdmin !== true) return json({ error: "Apenas o Administrador Global FKT pode gerar dados Demo." }, 403, requestOrigin);

    const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const users = await listAllUsers(admin);
    const demoUsers = DEMO_ACCOUNTS.map((account) => {
      const user = users.find((item) => item.email?.toLowerCase() === account.email);
      if (!user || user.app_metadata?.fkt_demo !== true ||
          user.app_metadata?.fkt_demo_role !== account.role ||
          user.app_metadata?.fkt_demo_workspace_id !== workspaceId) {
        throw new Error(`A conta Demo ${account.email} não está provisionada no workspace indicado.`);
      }
      return { ...account, id: user.id };
    });
    const owner = demoUsers.find((item) => item.role === "owner")!;
    const adminAccount = demoUsers.find((item) => item.role === "admin")!;
    const editor = demoUsers.find((item) => item.role === "editor")!;

    const { data: workspace, error: workspaceError } = await admin.from("workspaces")
      .select("id,user_id,name").eq("id", workspaceId).eq("user_id", owner.id)
      .eq("name", WORKSPACE_NAME).maybeSingle();
    if (workspaceError) throw workspaceError;
    if (!workspace) return json({ error: "O workspace não corresponde ao workspace Demo reservado." }, 409, requestOrigin);

    const { data: module, error: moduleError } = await admin.from("workspace_modules")
      .select("module_slug,is_active").eq("workspace_id", workspaceId)
      .eq("module_slug", "obras").eq("is_active", true).maybeSingle();
    if (moduleError) throw moduleError;
    if (!module) return json({ error: "O módulo Works não está activo no workspace Demo." }, 409, requestOrigin);

    // Use a genuine Demo owner session for all Works inserts. The service-role
    // client is restricted to account/workspace verification and minting this
    // short-lived magic-link session; it never writes Works business rows.
    const ownerActor = await createDemoActor(admin, url, anonKey, owner.email);
    const adminActor = await createDemoActor(admin, url, anonKey, adminAccount.email);
    const editorActor = await createDemoActor(admin, url, anonKey, editor.email);
    const seed = buildWorksDemoSeed(workspaceId, owner.id, editor.id);
    const counts: Record<string, unknown> = {
      obras: await insertMissing(ownerActor, "obras", seed.obras),
      visitas: await insertMissing(ownerActor, "obras_visitas", seed.visitas),
      ocorrencias: await insertMissing(ownerActor, "obras_ocorrencias", seed.ocorrencias),
      acoes: await insertMissing(ownerActor, "obras_acoes", seed.acoes),
    };

    return json({
      module: "obras",
      phase: 1,
      counts,
      idempotent: true,
      audit: "Todos os inserts foram executados com sessão autenticada Demo Owner; RLS e triggers de autoria/histórico recebem auth.uid() real. O cliente service_role não escreve registos de negócio Works.",
      note: "Fase 1 inclui obras, visitas, ocorrências e acções. Orçamentos, medições, anexos e relatórios serão adicionados em fases próprias.",
    }, 200, requestOrigin);
  } catch (error) {
    console.error("FKT Works demo seed failed:", error);
    return json({ error: error instanceof Error ? error.message : "Não foi possível gerar os dados fictícios Works." }, 500, requestOrigin);
  }
});
