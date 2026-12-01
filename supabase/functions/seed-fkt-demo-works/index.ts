import { createClient } from "npm:@supabase/supabase-js@2";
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

async function listAllUsers(admin: ReturnType<typeof createClient>) {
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

async function insertMissing(
  admin: ReturnType<typeof createClient>,
  table: "obras" | "obras_visitas" | "obras_ocorrencias" | "obras_acoes",
  rows: SeedRow[],
) {
  const ids = rows.map((row) => row.id);
  const selectedColumns = table === "obras" ? "id,workspace_id" : "id,workspace_id,obra_id";
  const { data: existing, error: existingError } = await admin.from(table)
    .select(selectedColumns).in("id", ids);
  if (existingError) throw existingError;

  const expectedById = new Map(rows.map((row) => [row.id, row]));
  for (const row of existing ?? []) {
    const expected = expectedById.get(row.id);
    if (!expected || row.workspace_id !== expected.workspace_id ||
        (expected.obra_id && row.obra_id !== expected.obra_id)) {
      throw new Error(`O ID demo ${row.id} já existe fora do contexto esperado em ${table}; nenhuma linha foi substituída.`);
    }
  }

  const existingIds = new Set((existing ?? []).map((row) => row.id));
  const missing = rows.filter((row) => !existingIds.has(row.id));
  if (missing.length > 0) {
    const { error } = await admin.from(table).upsert(missing, {
      onConflict: "id",
      ignoreDuplicates: true,
    });
    if (error) throw error;
  }

  const { data: verified, error: verifyError } = await admin.from(table)
    .select(selectedColumns).in("id", ids);
  if (verifyError) throw verifyError;
  if (!hasExpectedDemoRelations(rows, verified ?? [])) {
    throw new Error(`A verificação final de ${table} detectou registos em falta ou relações/workspace divergentes.`);
  }

  return { total: rows.length, added: missing.length, already_present: rows.length - missing.length };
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

    const seed = buildWorksDemoSeed(workspaceId, owner.id, editor.id);
    const counts = {
      obras: await insertMissing(admin, "obras", seed.obras),
      visitas: await insertMissing(admin, "obras_visitas", seed.visitas),
      ocorrencias: await insertMissing(admin, "obras_ocorrencias", seed.ocorrencias),
      acoes: await insertMissing(admin, "obras_acoes", seed.acoes),
    };

    return json({
      module: "obras",
      phase: 1,
      counts,
      idempotent: true,
      note: "Fase 1 inclui obras, visitas, ocorrências e acções. Orçamentos, medições, anexos e relatórios serão adicionados em fases próprias.",
    }, 200, requestOrigin);
  } catch (error) {
    console.error("FKT Works demo seed failed:", error);
    return json({ error: error instanceof Error ? error.message : "Não foi possível gerar os dados fictícios Works." }, 500, requestOrigin);
  }
});
