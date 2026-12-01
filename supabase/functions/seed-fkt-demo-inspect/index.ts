import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { buildInspectDemoSeed } from "../_shared/demoInspectSeed.ts";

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

type DemoAccount = typeof DEMO_ACCOUNTS[number] & { id: string };
type Row = Record<string, unknown>;
type Count = { total: number; added: number; already_present: number };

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

function sameFields(actual: Row, expected: Row, fields: string[]): boolean {
  return fields.every((field) => actual[field] === expected[field]);
}

/** Inserts a row only when its natural key is absent; never overwrites demo data. */
async function insertNatural(
  actor: SupabaseClient,
  table: string,
  filters: Record<string, unknown>,
  payload: Row,
  verifyFields: string[],
): Promise<"added" | "already_present"> {
  let query = actor.from(table).select("*");
  for (const [field, value] of Object.entries(filters)) {
    query = value === null ? query.is(field, null) : query.eq(field, value);
  }
  const { data: existing, error: readError } = await query.maybeSingle();
  if (readError) throw new Error(`Leitura de ${table} falhou: ${readError.message}`);
  if (existing) {
    if ("status" in existing && existing.status !== "active") {
      throw new Error(`O registo existente em ${table} está inactivo; não foi alterado nem duplicado.`);
    }
    if (!sameFields(existing as Row, payload, verifyFields)) {
      throw new Error(`O registo existente em ${table} tem dados divergentes; não foi alterado.`);
    }
    return "already_present";
  }
  const { error: insertError } = await actor.from(table).insert(payload);
  if (insertError) throw new Error(`Inserção em ${table} falhou: ${insertError.message}`);
  return "added";
}

async function insertById(
  actor: SupabaseClient,
  table: string,
  payload: Row & { id: string },
  verifyFields: string[],
): Promise<"added" | "already_present"> {
  return insertNatural(actor, table, { id: payload.id }, payload, verifyFields);
}

function count(total: number, added: number): Count {
  return { total, added, already_present: total - added };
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
  const requestOrigin = req.headers.get("Origin") ?? "";
  if (!ALLOWED_ORIGINS.has(requestOrigin)) {
    return json({ error: "Origem não autorizada." }, 403, "https://fact-knowledge-tool.lovable.app");
  }
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: {
    "Access-Control-Allow-Origin": requestOrigin,
    "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  } });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405, requestOrigin);

  try {
    const body = await req.json().catch(() => ({}));
    const requestedWorkspaceId = typeof body.workspaceId === "string" ? body.workspaceId : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedWorkspaceId)) {
      return json({ error: "Workspace Demo inválido." }, 400, requestOrigin);
    }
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
    if (isGlobalAdmin !== true) return json({ error: "Apenas o Administrador Global FKT pode gerar dados Demo." }, 403, requestOrigin);

    const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const listedUsers = await listAllUsers(admin);

    const accounts: DemoAccount[] = DEMO_ACCOUNTS.map((account) => {
      const user = listedUsers.find((item) => item.email?.toLowerCase() === account.email);
      if (!user || user.app_metadata?.fkt_demo !== true || user.app_metadata?.fkt_demo_role !== account.role) {
        throw new Error(`A conta Demo ${account.email} não está provisionada com o papel esperado.`);
      }
      const workspaceId = user.app_metadata?.fkt_demo_workspace_id;
      if (typeof workspaceId !== "string" || !workspaceId) {
        throw new Error(`A conta Demo ${account.email} não tem workspace atribuído.`);
      }
      return { ...account, id: user.id };
    });

    const owner = accounts.find((item) => item.role === "owner")!;
    const ownerRecord = listedUsers.find((item) => item.id === owner.id)!;
    const workspaceId = ownerRecord.app_metadata?.fkt_demo_workspace_id as string;
    if (requestedWorkspaceId !== workspaceId) {
      return json({ error: "O workspace pedido não corresponde ao workspace Demo reservado." }, 409, requestOrigin);
    }
    if (accounts.some((item) => listedUsers.find((u) => u.id === item.id)?.app_metadata?.fkt_demo_workspace_id !== workspaceId)) {
      throw new Error("As quatro contas Demo não pertencem ao mesmo workspace.");
    }

    const { data: workspace, error: workspaceError } = await admin.from("workspaces")
      .select("id,user_id,name").eq("id", workspaceId).eq("user_id", owner.id)
      .eq("name", WORKSPACE_NAME).maybeSingle();
    if (workspaceError) throw workspaceError;
    if (!workspace) return json({ error: "O workspace não corresponde ao workspace Demo reservado." }, 409, requestOrigin);

    for (const moduleSlug of ["obras", "inspect"]) {
      const { data: module, error } = await admin.from("workspace_modules")
        .select("module_slug,is_active").eq("workspace_id", workspaceId)
        .eq("module_slug", moduleSlug).eq("is_active", true).maybeSingle();
      if (error) throw error;
      if (!module) return json({ error: `O módulo ${moduleSlug} não está activo no workspace Demo.` }, 409, requestOrigin);
    }

    for (const account of accounts.filter((item) => item.role !== "owner")) {
      const { data: member, error } = await admin.from("workspace_members")
        .select("user_id,role").eq("workspace_id", workspaceId).eq("user_id", account.id).maybeSingle();
      if (error) throw error;
      if (!member || member.role !== account.role) {
        throw new Error(`O papel Core da conta ${account.email} não corresponde ao workspace Demo.`);
      }
    }

    // Mint short-lived, genuine user sessions without sending email. All Inspect
    // writes below use these sessions, so auth.uid() and audit triggers remain real.
    const actorClients = new Map<string, SupabaseClient>();
    for (const account of accounts) {
      const { data: link, error: linkError } = await admin.auth.admin.generateLink({
        type: "magiclink",
        email: account.email,
      });
      if (linkError) throw linkError;
      const tokenHash = link.properties?.hashed_token;
      if (!tokenHash) throw new Error(`Não foi possível gerar sessão autenticada para ${account.email}.`);
      const authClient = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: verified, error: verifyError } = await authClient.auth.verifyOtp({
        token_hash: tokenHash,
        type: "magiclink",
      });
      if (verifyError || !verified.session) {
        throw new Error(`Não foi possível iniciar sessão autenticada para ${account.email}: ${verifyError?.message ?? "sessão ausente"}`);
      }
      actorClients.set(account.role, createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${verified.session.access_token}` } },
      }));
    }

    const ownerActor = actorClients.get("owner")!;
    const adminActor = actorClients.get("admin")!;
    const editor = accounts.find((item) => item.role === "editor")!;
    const viewer = accounts.find((item) => item.role === "viewer")!;
    const seed = buildInspectDemoSeed(workspaceId, {
      ownerId: owner.id,
      adminId: accounts.find((item) => item.role === "admin")!.id,
      editorId: editor.id,
      viewerId: viewer.id,
    });

    const counts: Record<string, Count> = {};
    let added: number;

    // 1. Organisation: Core owner creates it through the authenticated RLS policy.
    const organisation = seed.organisations[0];
    const orgResult = await insertById(ownerActor, "inspect_organisations", {
      id: organisation.id,
      workspace_id: workspaceId,
      organisation_type: organisation.organisation_type,
      display_name: organisation.display_name,
    }, ["workspace_id", "organisation_type", "display_name"]);
    counts.organisation = count(1, orgResult === "added" ? 1 : 0);

    // 2. Clients and establishments. Parties are deliberately not inserted:
    // inspect_parties is read-only until its dedicated management workflow exists.
    added = 0;
    for (const row of seed.clients) {
      const result = await insertNatural(ownerActor, "inspect_clients",
        { inspect_organisation_id: organisation.id, external_reference: row.external_reference },
        { inspect_organisation_id: organisation.id, display_name: row.display_name, external_reference: row.external_reference },
        ["inspect_organisation_id", "display_name", "external_reference"]);
      if (result === "added") added++;
    }
    counts.clients = count(seed.clients.length, added);

    added = 0;
    for (const row of seed.establishments) {
      const result = await insertById(ownerActor, "inspect_establishments", {
        id: row.id,
        inspect_organisation_id: organisation.id,
        display_name: row.display_name,
        activity_description: row.activity_description,
        address_line: row.address_line,
        locality: row.locality,
      }, ["inspect_organisation_id", "display_name", "activity_description", "address_line", "locality"]);
      const { data: currentEstablishment, error: timezoneReadError } = await ownerActor.from("inspect_establishments")
        .select("time_zone").eq("id", row.id).single();
      if (timezoneReadError) throw new Error(`Leitura do fuso horário do estabelecimento falhou: ${timezoneReadError.message}`);
      if (currentEstablishment.time_zone === null) {
        const { error: timezoneUpdateError } = await ownerActor.from("inspect_establishments")
          .update({ time_zone: row.time_zone }).eq("id", row.id).is("time_zone", null);
        if (timezoneUpdateError) throw new Error(`Actualização do fuso horário do estabelecimento falhou: ${timezoneUpdateError.message}`);
      } else if (currentEstablishment.time_zone !== row.time_zone) {
        throw new Error(`O estabelecimento Demo ${row.id} já tem um fuso horário diferente; não foi alterado.`);
      }
      if (result === "added") added++;
    }
    counts.establishments = count(seed.establishments.length, added);

    // Resolve generated client IDs and connect each client to its establishment.
    const clientIds = new Map<string, string>();
    for (const row of seed.clients) {
      const { data, error } = await ownerActor.from("inspect_clients").select("id")
        .eq("inspect_organisation_id", organisation.id)
        .eq("external_reference", row.external_reference).single();
      if (error || !data) throw new Error(`Não foi possível resolver cliente ${row.external_reference}: ${error?.message ?? "ausente"}`);
      clientIds.set(String(row.id), data.id);
    }

    added = 0;
    for (const row of seed.clientEstablishments) {
      const clientId = clientIds.get(row.client_id);
      if (!clientId) throw new Error("Relação Demo sem cliente resolvido.");
      const result = await insertNatural(ownerActor, "inspect_client_establishments", {
        inspect_organisation_id: organisation.id,
        client_id: clientId,
        establishment_id: row.establishment_id,
        valid_until: null,
      }, {
        inspect_organisation_id: organisation.id,
        client_id: clientId,
        establishment_id: row.establishment_id,
      }, ["inspect_organisation_id", "client_id", "establishment_id"]);
      if (result === "added") added++;
    }
    counts.clientEstablishments = count(seed.clientEstablishments.length, added);

    // 3. Core owner bootstraps the Admin as Inspect manager, then that manager
    // grants the remaining roles. Membership triggers set actor IDs from auth.uid().
    const managerRow = seed.managerBootstrap[0];
    const managerResult = await insertNatural(ownerActor, "inspect_establishment_memberships", {
      inspect_organisation_id: organisation.id,
      establishment_id: managerRow.establishment_id,
      user_id: managerRow.user_id,
      role: managerRow.role,
      valid_until: null,
    }, {
      inspect_organisation_id: organisation.id,
      establishment_id: managerRow.establishment_id,
      user_id: managerRow.user_id,
      role: managerRow.role,
    }, ["inspect_organisation_id", "establishment_id", "user_id", "role"]);
    counts.managerMemberships = count(1, managerResult === "added" ? 1 : 0);

    added = 0;
    for (const row of seed.managerBootstrap.slice(1)) {
      const result = await insertNatural(ownerActor, "inspect_establishment_memberships", {
        inspect_organisation_id: organisation.id,
        establishment_id: row.establishment_id,
        user_id: row.user_id,
        role: row.role,
        valid_until: null,
      }, {
        inspect_organisation_id: organisation.id,
        establishment_id: row.establishment_id,
        user_id: row.user_id,
        role: row.role,
      }, ["inspect_organisation_id", "establishment_id", "user_id", "role"]);
      if (result === "added") added++;
    }
    counts.managerMemberships.total += seed.managerBootstrap.length - 1;
    counts.managerMemberships.added += added;
    counts.managerMemberships.already_present = counts.managerMemberships.total - counts.managerMemberships.added;

    added = 0;
    for (const row of seed.teamMemberships) {
      const result = await insertNatural(adminActor, "inspect_establishment_memberships", {
        inspect_organisation_id: organisation.id,
        establishment_id: row.establishment_id,
        user_id: row.user_id,
        role: row.role,
        valid_until: null,
      }, {
        inspect_organisation_id: organisation.id,
        establishment_id: row.establishment_id,
        user_id: row.user_id,
        role: row.role,
      }, ["inspect_organisation_id", "establishment_id", "user_id", "role"]);
      if (result === "added") added++;
    }
    counts.teamMemberships = count(seed.teamMemberships.length, added);

    // 4. Manager creates operational master data under the establishment role.
    added = 0;
    for (const row of seed.areas) {
      const result = await insertNatural(adminActor, "inspect_areas",
        { establishment_id: row.establishment_id, code: row.code },
        { inspect_organisation_id: organisation.id, establishment_id: row.establishment_id, code: row.code, name: row.name, description: row.description },
        ["inspect_organisation_id", "establishment_id", "code", "name", "description"]);
      const { data: areaStatus, error: areaStatusError } = await adminActor.from("inspect_areas")
        .select("status").eq("establishment_id", row.establishment_id).eq("code", row.code).single();
      if (areaStatusError) throw areaStatusError;
      if (areaStatus.status !== "active") throw new Error(`A área Demo ${row.code} existe mas não está activa; não foi alterada.`);
      if (result === "added") added++;
    }
    counts.areas = count(seed.areas.length, added);

    added = 0;
    for (const row of seed.equipment) {
      const result = await insertNatural(adminActor, "inspect_equipment",
        { establishment_id: row.establishment_id, code: row.code },
        { inspect_organisation_id: organisation.id, establishment_id: row.establishment_id, area_id: row.area_id, equipment_type: row.equipment_type, code: row.code, name: row.name, manufacturer: row.manufacturer, model: row.model, serial_number: row.serial_number },
        ["inspect_organisation_id", "establishment_id", "area_id", "equipment_type", "code", "name", "manufacturer", "model", "serial_number"]);
      if (result === "added") added++;
    }
    counts.equipment = count(seed.equipment.length, added);

    added = 0;
    for (const row of seed.suppliers) {
      const result = await insertNatural(adminActor, "inspect_suppliers",
        { establishment_id: row.establishment_id, supplier_reference: row.supplier_reference },
        { inspect_organisation_id: organisation.id, establishment_id: row.establishment_id, display_name: row.display_name, supplier_reference: row.supplier_reference, notes: row.notes },
        ["inspect_organisation_id", "establishment_id", "display_name", "supplier_reference", "notes"]);
      if (result === "added") added++;
    }
    counts.suppliers = count(seed.suppliers.length, added);

    added = 0;
    for (const row of seed.foodProducts) {
      const result = await insertNatural(adminActor, "inspect_food_products",
        { establishment_id: row.establishment_id, product_code: row.product_code },
        { inspect_organisation_id: organisation.id, establishment_id: row.establishment_id, product_code: row.product_code, name: row.name, description: row.description, category: row.category, storage_condition_text: row.storage_condition_text, allergen_information: row.allergen_information },
        ["inspect_organisation_id", "establishment_id", "product_code", "name", "description", "category", "storage_condition_text", "allergen_information"]);
      if (result === "added") added++;
    }
    counts.foodProducts = count(seed.foodProducts.length, added);

    return json({
      module: "inspect",
      phase: 1,
      counts,
      idempotent: true,
      audit: "Todos os inserts foram executados com sessões Demo reais; created_by/updated_by/granted_by são derivados de auth.uid().",
      omitted: [
        "inspect_parties: permanece read-only até existir fluxo próprio de gestão; party_id fica NULL nos clientes/fornecedores e operador.",
        "Campos sem permissão de escrita não são forçados: party_id, notas do cliente e código postal permanecem por preencher; o fuso horário é definido através do UPDATE autorizado.",
        "Planos HACCP, versões, monitorização, higienização, recepção e rastreabilidade ficam para fases próprias, usando RPCs e actores autenticados.",
      ],
    }, 200, requestOrigin);
  } catch (error) {
    console.error("FKT Inspect demo seed failed:", error);
    return json({ error: error instanceof Error ? error.message : "Não foi possível gerar os dados fictícios Inspect." }, 500, requestOrigin);
  }
});
