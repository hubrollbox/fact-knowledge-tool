import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { authorizeDemoRequest } from "../_shared/demo-edge-auth.ts";
import { buildInspectDemoSeed } from "../_shared/demoInspectSeed.ts";

const DEMO_ACCOUNTS = [
  { email: "demo.owner@fkt.test", role: "owner" },
  { email: "demo.editor@fkt.test", role: "editor" },
  { email: "demo.viewer@fkt.test", role: "viewer" },
] as const;
const WORKSPACE_NAME = "FKT Demo Workspace";
const ALLOWED_ORIGINS = new Set([
  "https://fact-knowledge-tool.lovable.app",
  "https://v0-fact-knowledge-tool.vercel.app",
  "https://fkt-fact-knowledge-tool-git-main-rollbox.vercel.app",
  "https://fkt-fact-knowledge-tool-rollbox.vercel.app",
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

function sameValue(field: string, actual: unknown, expected: unknown): boolean {
  if (actual === expected) return true;
  // Postgres timestamptz values are returned in a normalized textual form
  // (for example "2026-12-01 10:00:00+00"), while seed payloads use ISO 8601.
  // Compare instants, not their different string representations.
  if (field.endsWith("_at") && typeof actual === "string" && typeof expected === "string") {
    const actualTime = Date.parse(actual);
    const expectedTime = Date.parse(expected);
    return Number.isFinite(actualTime) && Number.isFinite(expectedTime) && actualTime === expectedTime;
  }
  return false;
}

function sameFields(actual: Row, expected: Row, fields: string[]): boolean {
  return fields.every((field) => sameValue(field, actual[field], expected[field]));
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
      throw new Error("As três contas Demo não pertencem ao mesmo workspace.");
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
    const managerActor = actorClients.get("editor")!;
    const editor = accounts.find((item) => item.role === "editor")!;
    const viewer = accounts.find((item) => item.role === "viewer")!;
    const seed = buildInspectDemoSeed(workspaceId, {
      ownerId: owner.id,
      managerId: editor.id,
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

    // 3. Core Owner bootstraps the Editor as Inspect Manager, then that manager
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

    const { data: existingViewerMemberships, error: existingViewerMembershipsError } = await ownerActor.from("inspect_establishment_memberships")
      .select("establishment_id,role,valid_until").eq("user_id", viewer.id)
      .in("establishment_id", [seed.establishments[0].id, seed.establishments[1].id]).is("valid_until", null);
    if (existingViewerMembershipsError) throw existingViewerMembershipsError;
    if ((existingViewerMemberships ?? []).some((row) => row.role !== "viewer")) {
      throw new Error("O Demo Viewer já tem uma função Inspect com permissões operacionais; não foi alterada automaticamente.");
    }

    added = 0;
    for (const row of seed.teamMemberships) {
      const result = await insertNatural(managerActor, "inspect_establishment_memberships", {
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
    const actualAreaIds = new Map<string, string>();
    for (const row of seed.areas) {
      const result = await insertNatural(managerActor, "inspect_areas",
        { establishment_id: row.establishment_id, code: row.code },
        { inspect_organisation_id: organisation.id, establishment_id: row.establishment_id, code: row.code, name: row.name, description: row.description },
        ["inspect_organisation_id", "establishment_id", "code", "name", "description"]);
      const { data: areaRecord, error: areaRecordError } = await managerActor.from("inspect_areas")
        .select("id,status").eq("establishment_id", row.establishment_id).eq("code", row.code).single();
      if (areaRecordError) throw areaRecordError;
      if (areaRecord.status !== "active") throw new Error(`A área Demo ${row.code} existe mas não está activa; não foi alterada.`);
      actualAreaIds.set(row.id, String(areaRecord.id));
      if (result === "added") added++;
    }
    counts.areas = count(seed.areas.length, added);

    added = 0;
    for (const row of seed.equipment) {
      const actualAreaId = row.area_id ? actualAreaIds.get(String(row.area_id)) : null;
      if (row.area_id && !actualAreaId) throw new Error(`A área associada ao equipamento Demo ${row.code} não foi encontrada no estabelecimento correcto.`);
      const result = await insertNatural(managerActor, "inspect_equipment",
        { establishment_id: row.establishment_id, code: row.code },
        { inspect_organisation_id: organisation.id, establishment_id: row.establishment_id, area_id: actualAreaId, equipment_type: row.equipment_type, code: row.code, name: row.name, manufacturer: row.manufacturer, model: row.model, serial_number: row.serial_number },
        ["inspect_organisation_id", "establishment_id", "area_id", "equipment_type", "code", "name", "manufacturer", "model", "serial_number"]);
      if (result === "added") added++;
    }
    counts.equipment = count(seed.equipment.length, added);

    added = 0;
    for (const row of seed.suppliers) {
      const result = await insertNatural(managerActor, "inspect_suppliers",
        { establishment_id: row.establishment_id, supplier_reference: row.supplier_reference },
        { inspect_organisation_id: organisation.id, establishment_id: row.establishment_id, display_name: row.display_name, supplier_reference: row.supplier_reference, notes: row.notes },
        ["inspect_organisation_id", "establishment_id", "display_name", "supplier_reference", "notes"]);
      if (result === "added") added++;
    }
    counts.suppliers = count(seed.suppliers.length, added);

    added = 0;
    for (const row of seed.foodProducts) {
      const result = await insertNatural(managerActor, "inspect_food_products",
        { establishment_id: row.establishment_id, product_code: row.product_code },
        { inspect_organisation_id: organisation.id, establishment_id: row.establishment_id, product_code: row.product_code, name: row.name, description: row.description, category: row.category, storage_condition_text: row.storage_condition_text, allergen_information: row.allergen_information },
        ["inspect_organisation_id", "establishment_id", "product_code", "name", "description", "category", "storage_condition_text", "allergen_information"]);
      if (result === "added") added++;
    }
    counts.foodProducts = count(seed.foodProducts.length, added);

    // Resolve the database-generated product ID by its natural key. The seed
    // payload's illustrative UUID is not persisted by inspect_food_products.
    const { data: persistedFoodProduct, error: foodProductReadError } = await managerActor
      .from("inspect_food_products").select("id")
      .eq("establishment_id", seed.foodProducts[0].establishment_id)
      .eq("product_code", seed.foodProducts[0].product_code).single();
    if (foodProductReadError || !persistedFoodProduct) {
      throw new Error(`Não foi possível resolver o produto Demo persistido: ${foodProductReadError?.message ?? "ausente"}`);
    }
    const persistedFoodProductId = String(persistedFoodProduct.id);

    // 5. HACCP demonstration plan. Every text explicitly identifies this as
    // fictitious training data; no legal limits or real establishment procedures
    // are asserted. The owner prepares/submits; a distinct manager approves.
    const editorActor = actorClients.get("editor")!;
    const primaryEstablishment = seed.establishments[0];
    const receptionArea = seed.areas.find((row) =>
      row.establishment_id === primaryEstablishment.id && row.code === "REC"
    )!;
    const fridgeArea = seed.areas.find((row) =>
      row.establishment_id === primaryEstablishment.id && row.code === "FRI"
    )!;
    const planCode = "DEMO-HACCP-001";
    const { data: plan, error: planReadError } = await ownerActor.from("inspect_food_safety_plans")
      .select("id,status").eq("establishment_id", primaryEstablishment.id)
      .eq("plan_code", planCode).maybeSingle();
    if (planReadError) throw planReadError;
    let versionId = "";
    let planId = "";
    if (!plan) {
      const { data: createdPlan, error: createPlanError } = await ownerActor.rpc("inspect_create_haccp_plan", {
        _organisation_id: organisation.id,
        _establishment_id: primaryEstablishment.id,
        _plan_code: planCode,
        _title: "Plano HACCP — Cozinha Atlântico (Demo)",
        _scope_description: "Cenário inteiramente fictício para demonstração do FKT Inspect. Não constitui plano HACCP validado, avaliação de risco real ou orientação técnica para um estabelecimento alimentar.",
      });
      if (createPlanError) throw createPlanError;
      const created = createdPlan as { plan_id?: string; version_id?: string };
      if (!created?.plan_id || !created?.version_id) throw new Error("A criação do plano HACCP não devolveu os identificadores esperados.");
      planId = created.plan_id;
      versionId = created.version_id;
    } else {
      planId = String(plan.id);
      const { data: versions, error: versionsError } = await ownerActor.from("inspect_food_safety_plan_versions")
        .select("id,status,version_number").eq("plan_id", planId).order("version_number", { ascending: false });
      if (versionsError) throw versionsError;
      const selected = (versions ?? []).find((row) => row.status === "published") ?? versions?.[0];
      if (!selected) throw new Error("O plano HACCP Demo existe sem qualquer versão.");
      versionId = String(selected.id);
    }
    const { data: currentVersion, error: currentVersionError } = await ownerActor.from("inspect_food_safety_plan_versions")
      .select("id,status,valid_from").eq("id", versionId).single();
    if (currentVersionError) throw currentVersionError;

    const haccpWasDraft = currentVersion.status === "draft";
    if (haccpWasDraft) {
      await insertNatural(ownerActor, "inspect_processes", {
        plan_version_id: versionId, code: "REC",
      }, {
        inspect_organisation_id: organisation.id, establishment_id: primaryEstablishment.id,
        plan_id: planId, plan_version_id: versionId, code: "REC", name: "Recepção de matérias-primas",
        description: "Etapa fictícia de recepção e conferência para demonstração.", sequence_no: 1, status: "active",
      }, ["inspect_organisation_id","establishment_id","plan_id","plan_version_id","code","name","description","sequence_no","status"]);
      const { data: processRow, error: processReadError } = await ownerActor.from("inspect_processes")
        .select("id").eq("plan_version_id", versionId).eq("code", "REC").single();
      if (processReadError) throw processReadError;
      const processId = String(processRow.id);

      await insertNatural(ownerActor, "inspect_process_steps", {
        plan_version_id: versionId, step_code: "REC-01",
      }, {
        inspect_organisation_id: organisation.id, establishment_id: primaryEstablishment.id,
        plan_id: planId, plan_version_id: versionId, process_id: processId, step_code: "REC-01",
        name: "Verificação visual da embalagem", description: "Exemplo fictício de etapa; validar o fluxo real no estabelecimento.", sequence_no: 1,
      }, ["inspect_organisation_id","establishment_id","plan_id","plan_version_id","process_id","step_code","name","description","sequence_no"]);
      const { data: stepRow, error: stepReadError } = await ownerActor.from("inspect_process_steps")
        .select("id").eq("plan_version_id", versionId).eq("step_code", "REC-01").single();
      if (stepReadError) throw stepReadError;
      const stepId = String(stepRow.id);

      await insertNatural(ownerActor, "inspect_hazards", {
        plan_version_id: versionId, process_step_id: stepId,
        description: "Possível presença de fragmentos de embalagem no produto recebido (cenário fictício).",
      }, {
        inspect_organisation_id: organisation.id, establishment_id: primaryEstablishment.id,
        plan_id: planId, plan_version_id: versionId, process_step_id: stepId, hazard_category: "physical",
        description: "Possível presença de fragmentos de embalagem no produto recebido (cenário fictício).",
        cause: "Dano hipotético da embalagem durante transporte ou manuseamento.",
        severity_basis: "Texto demonstrativo; a severidade real depende do produto e do contexto.",
        likelihood_basis: "Texto demonstrativo; a probabilidade real exige avaliação no local.",
        risk_assessment: "Avaliação ilustrativa, sem classificação técnica aplicável a um operador real.",
        significance_decision: "significant",
        decision_justification: "Classificação escolhida apenas para demonstrar o fluxo e não representa uma avaliação real.",
      }, ["inspect_organisation_id","establishment_id","plan_id","plan_version_id","process_step_id","hazard_category","description","cause","severity_basis","likelihood_basis","risk_assessment","significance_decision","decision_justification"]);
      const { data: hazardRow, error: hazardReadError } = await ownerActor.from("inspect_hazards")
        .select("id").eq("plan_version_id", versionId).eq("process_step_id", stepId)
        .eq("description", "Possível presença de fragmentos de embalagem no produto recebido (cenário fictício).").single();
      if (hazardReadError) throw hazardReadError;
      const hazardId = String(hazardRow.id);

      await insertNatural(ownerActor, "inspect_control_measures", {
        plan_version_id: versionId, hazard_id: hazardId,
      }, {
        inspect_organisation_id: organisation.id, establishment_id: primaryEstablishment.id,
        plan_id: planId, plan_version_id: versionId, hazard_id: hazardId, measure_type: "operational_prerequisite",
        description: "Conferência visual da integridade da embalagem — exemplo de demonstração.",
        responsible_role: "Responsável pela recepção (papel fictício).",
        verification_method: "Registo demonstrativo da observação; método real a definir e validar pelo operador.",
        corrective_reference: "Exemplo: separar o produto e encaminhar a decisão para o responsável; procedimento real por validar.",
      }, ["inspect_organisation_id","establishment_id","plan_id","plan_version_id","hazard_id","measure_type","description","responsible_role","verification_method","corrective_reference"]);
      const { data: measureRow, error: measureReadError } = await ownerActor.from("inspect_control_measures")
        .select("id").eq("plan_version_id", versionId).eq("hazard_id", hazardId).single();
      if (measureReadError) throw measureReadError;
      const measureId = String(measureRow.id);

      await insertNatural(ownerActor, "inspect_control_parameters", {
        plan_version_id: versionId, parameter_code: "EMB-VIS",
      }, {
        inspect_organisation_id: organisation.id, establishment_id: primaryEstablishment.id,
        plan_id: planId, plan_version_id: versionId, control_measure_id: measureId,
        parameter_code: "EMB-VIS", parameter_name: "Integridade visual da embalagem (demo)",
        comparison_operator: "text_equals", text_value: "Conforme", limit_class: "internal",
        source_reference: "Valor textual fictício para demonstração; não é limite legal nem validação técnica.",
        applicability: "Apenas ao cenário de demonstração FKT.",
      }, ["inspect_organisation_id","establishment_id","plan_id","plan_version_id","control_measure_id","parameter_code","parameter_name","comparison_operator","text_value","limit_class","source_reference","applicability"]);
      const { data: parameterRow, error: parameterReadError } = await ownerActor.from("inspect_control_parameters")
        .select("id").eq("plan_version_id", versionId).eq("parameter_code", "EMB-VIS").single();
      if (parameterReadError) throw parameterReadError;
      const parameterId = String(parameterRow.id);

      if (currentVersion.valid_from === null) {
        const { error: validFromError } = await ownerActor.from("inspect_food_safety_plan_versions")
          .update({ valid_from: new Date().toISOString() }).eq("id", versionId).is("valid_from", null);
        if (validFromError) throw validFromError;
      }
      const { error: submitError } = await ownerActor.rpc("inspect_submit_haccp_version", { _version_id: versionId });
      if (submitError) throw submitError;
      currentVersion.status = "in_review";

      // Keep the IDs in scope for the operational records below.
      void parameterId;
    }
    if (currentVersion.status === "in_review") {
      const { error: publishError } = await managerActor.rpc("inspect_approve_publish_haccp_version", { _version_id: versionId });
      if (publishError) throw publishError;
    }
    const { data: publishedVersion, error: publishedReadError } = await managerActor.from("inspect_food_safety_plan_versions")
      .select("status").eq("id", versionId).single();
    if (publishedReadError) throw publishedReadError;
    if (publishedVersion.status !== "published") throw new Error("O plano HACCP Demo não ficou publicado; a fase operacional foi interrompida.");
    counts.haccp = count(1, haccpWasDraft ? 1 : 0);

    // Resolve the published plan's operational measure and parameter.
    const { data: measureForControl, error: measureForControlError } = await managerActor.from("inspect_control_measures")
      .select("id").eq("plan_version_id", versionId)
      .eq("description", "Conferência visual da integridade da embalagem — exemplo de demonstração.").single();
    if (measureForControlError) throw measureForControlError;
    const { data: parameterForControl, error: parameterForControlError } = await managerActor.from("inspect_control_parameters")
      .select("id").eq("plan_version_id", versionId).eq("parameter_code", "EMB-VIS").single();
    if (parameterForControlError) throw parameterForControlError;

    // 6. Monitoring control and one assigned demonstration task.
    const { data: monitoringControl, error: monitoringControlReadError } = await managerActor.from("inspect_monitoring_controls")
      .select("id,first_due_at").eq("plan_version_id", versionId).eq("control_code", "DEMO-EMB-01").maybeSingle();
    if (monitoringControlReadError) throw monitoringControlReadError;
    if (!monitoringControl) {
      await insertNatural(managerActor, "inspect_monitoring_controls", {
        plan_version_id: versionId, control_code: "DEMO-EMB-01",
      }, {
        inspect_organisation_id: organisation.id, establishment_id: primaryEstablishment.id,
        plan_id: planId, plan_version_id: versionId, control_measure_id: measureForControl.id,
        control_parameter_id: parameterForControl.id, area_id: actualAreaIds.get(receptionArea.id) ?? (() => { throw new Error("A área de recepção Demo não foi resolvida para o ID persistido."); })(), equipment_id: null,
        control_code: "DEMO-EMB-01", title: "Conferência visual de embalagem (demo)",
        method: "Registo textual fictício para demonstrar a tarefa; não constitui procedimento validado.",
        frequency_value: 1, frequency_unit: "day",
        first_due_at: new Date(Date.now() - 5 * 60_000).toISOString(),
        due_window_minutes: 720,
      }, ["inspect_organisation_id","establishment_id","plan_id","plan_version_id","control_measure_id","control_parameter_id","area_id","equipment_id","control_code","title","method","frequency_value","frequency_unit","due_window_minutes"]);
    }
    const { data: monitoringConfig, error: monitoringConfigError } = await managerActor.from("inspect_monitoring_controls")
      .select("id,first_due_at").eq("plan_version_id", versionId).eq("control_code", "DEMO-EMB-01").single();
    if (monitoringConfigError) throw monitoringConfigError;
    await insertNatural(managerActor, "inspect_monitoring_assignments", {
      monitoring_control_id: monitoringConfig.id, user_id: editor.id,
    }, {
      inspect_organisation_id: organisation.id, establishment_id: primaryEstablishment.id,
      monitoring_control_id: monitoringConfig.id, user_id: editor.id,
    }, ["inspect_organisation_id","establishment_id","monitoring_control_id","user_id"]);
    const { data: monitoringTasksBefore, error: monitoringTasksReadError } = await managerActor.from("inspect_monitoring_tasks")
      .select("id,status,scheduled_for").eq("monitoring_control_id", monitoringConfig.id).order("scheduled_for", { ascending: true });
    if (monitoringTasksReadError) throw monitoringTasksReadError;
    if (!monitoringTasksBefore?.length) {
      const firstDue = new Date(String(monitoringConfig.first_due_at));
      const { error: generateMonitoringError } = await managerActor.rpc("inspect_generate_monitoring_tasks", {
        _establishment_id: primaryEstablishment.id,
        _from: new Date(firstDue.getTime() - 1000).toISOString(),
        _through: new Date(firstDue.getTime() + 1000).toISOString(),
      });
      if (generateMonitoringError) throw generateMonitoringError;
    }
    const { data: monitoringTasks, error: monitoringTasksError } = await managerActor.from("inspect_monitoring_tasks")
      .select("id,status").eq("monitoring_control_id", monitoringConfig.id).order("scheduled_for", { ascending: true }).limit(1);
    if (monitoringTasksError) throw monitoringTasksError;
    const monitoringTask = monitoringTasks?.[0];
    if (!monitoringTask) throw new Error("A tarefa de monitorização Demo não foi gerada.");
    if (monitoringTask.status === "pending") {
      const { error: monitoringSubmitError } = await editorActor.rpc("inspect_submit_monitoring_record", {
        _task_id: monitoringTask.id, _observed_text: "Conforme",
        _comment: "Registo fictício de demonstração; não representa uma medição ou verificação real.",
        _observed_at: new Date().toISOString(), _is_retroactive: false,
      });
      if (monitoringSubmitError) throw monitoringSubmitError;
    } else if (monitoringTask.status !== "completed") {
      throw new Error(`A tarefa de monitorização Demo está no estado ${monitoringTask.status}; não foi alterada.`);
    }
    counts.monitoring = count(1, monitoringTask.status === "pending" ? 1 : 0);

    // 7. Cleaning/hygiene. No chemical, dilution, contact time or sanitation
    // procedure is invented in this demonstration.
    const { data: cleaningPlan, error: cleaningPlanReadError } = await managerActor.from("inspect_cleaning_plans")
      .select("id,first_due_at").eq("plan_version_id", versionId).eq("code", "DEMO-HIG-01").maybeSingle();
    if (cleaningPlanReadError) throw cleaningPlanReadError;
    if (!cleaningPlan) {
      await insertNatural(managerActor, "inspect_cleaning_plans", {
        plan_version_id: versionId, code: "DEMO-HIG-01",
      }, {
        inspect_organisation_id: organisation.id, establishment_id: primaryEstablishment.id,
        plan_id: planId, plan_version_id: versionId, area_id: actualAreaIds.get(fridgeArea.id) ?? (() => { throw new Error("A área de refrigeração Demo não foi resolvida para o ID persistido."); })(), equipment_id: null,
        code: "DEMO-HIG-01", name: "Verificação de higienização — área fria (demo)",
        method: "Exemplo fictício de registo. O método real, produtos, concentração e tempo devem ser definidos pelo estabelecimento.",
        products_description: "Não especificado no cenário; não representa produto aprovado.",
        frequency_value: 1, frequency_unit: "day",
        first_due_at: new Date(Date.now() - 5 * 60_000).toISOString(),
        due_window_minutes: 720,
      }, ["inspect_organisation_id","establishment_id","plan_id","plan_version_id","area_id","equipment_id","code","name","method","products_description","frequency_value","frequency_unit","due_window_minutes"]);
    }
    const { data: cleaningConfig, error: cleaningConfigError } = await managerActor.from("inspect_cleaning_plans")
      .select("id,first_due_at").eq("plan_version_id", versionId).eq("code", "DEMO-HIG-01").single();
    if (cleaningConfigError) throw cleaningConfigError;
    await insertNatural(managerActor, "inspect_cleaning_assignments", {
      cleaning_plan_id: cleaningConfig.id, user_id: editor.id,
    }, {
      inspect_organisation_id: organisation.id, establishment_id: primaryEstablishment.id,
      cleaning_plan_id: cleaningConfig.id, user_id: editor.id,
    }, ["inspect_organisation_id","establishment_id","cleaning_plan_id","user_id"]);
    const { data: cleaningTasksBefore, error: cleaningTasksReadError } = await managerActor.from("inspect_cleaning_tasks")
      .select("id,status,scheduled_for").eq("cleaning_plan_id", cleaningConfig.id).order("scheduled_for", { ascending: true });
    if (cleaningTasksReadError) throw cleaningTasksReadError;
    if (!cleaningTasksBefore?.length) {
      const firstDue = new Date(String(cleaningConfig.first_due_at));
      const { error: generateCleaningError } = await managerActor.rpc("inspect_generate_cleaning_tasks", {
        _establishment_id: primaryEstablishment.id,
        _from: new Date(firstDue.getTime() - 1000).toISOString(),
        _through: new Date(firstDue.getTime() + 1000).toISOString(),
      });
      if (generateCleaningError) throw generateCleaningError;
    }
    const { data: cleaningTasks, error: cleaningTasksError } = await managerActor.from("inspect_cleaning_tasks")
      .select("id,status").eq("cleaning_plan_id", cleaningConfig.id).order("scheduled_for", { ascending: true }).limit(1);
    if (cleaningTasksError) throw cleaningTasksError;
    const cleaningTask = cleaningTasks?.[0];
    if (!cleaningTask) throw new Error("A tarefa de higienização Demo não foi gerada.");
    if (cleaningTask.status === "pending") {
      const { error: cleaningSubmitError } = await editorActor.rpc("inspect_submit_cleaning_record", {
        _task_id: cleaningTask.id, _result_status: "completed",
        _products_used: "Não especificado — demonstração fictícia.",
        _dilution_or_method: "Método real não definido neste cenário; preencher após validação pelo estabelecimento.",
        _comment: "Registo fictício de demonstração; não constitui evidência de higienização real.",
        _performed_at: new Date().toISOString(), _is_retroactive: false,
      });
      if (cleaningSubmitError) throw cleaningSubmitError;
    } else if (cleaningTask.status !== "completed") {
      throw new Error(`A tarefa de higienização Demo está no estado ${cleaningTask.status}; não foi alterada.`);
    }
    counts.cleaning = count(1, cleaningTask.status === "pending" ? 1 : 0);

    // 8. Receiving, supplier-lot registration and lot transformation use the
    // audited RPCs. Fixed demonstration dates and explicit notes avoid
    // implying real food deliveries, stock movements or shelf-life advice.
    const demoReceivedAt = "2026-12-01T10:00:00.000Z";
    const { data: persistedSupplier, error: supplierReadError } = await managerActor.from("inspect_suppliers")
      .select("id").eq("establishment_id", primaryEstablishment.id)
      .eq("supplier_reference", seed.suppliers[0].supplier_reference).single();
    if (supplierReadError) throw supplierReadError;
    await insertNatural(managerActor, "inspect_receipts", {
      establishment_id: primaryEstablishment.id, delivery_reference: "GUIA-DEMO-001",
    }, {
      inspect_organisation_id: organisation.id, establishment_id: primaryEstablishment.id,
      supplier_id: persistedSupplier.id, received_at: demoReceivedAt,
      delivery_reference: "GUIA-DEMO-001",
      notes: "Recepção inteiramente fictícia para demonstração; não corresponde a entrega real.",
    }, ["inspect_organisation_id","establishment_id","supplier_id","received_at","delivery_reference","notes"]);
    const { data: receipt, error: receiptReadError } = await managerActor.from("inspect_receipts")
      .select("id,overall_status").eq("establishment_id", primaryEstablishment.id)
      .eq("delivery_reference", "GUIA-DEMO-001").single();
    if (receiptReadError) throw receiptReadError;
    const receiptId = String(receipt.id);
    await insertNatural(managerActor, "inspect_receipt_items", {
      receipt_id: receiptId, food_product_id: persistedFoodProductId,
    }, {
      inspect_organisation_id: organisation.id, establishment_id: primaryEstablishment.id,
      receipt_id: receiptId, food_product_id: persistedFoodProductId,
      quantity: 5, unit_code: "kg", temperature_value: null, temperature_unit: null,
      condition_status: "accepted", rejection_reason: null, evidence_reference: "EVID-DEMO-001",
      notes: "Aceitação fictícia; não constitui avaliação de segurança alimentar.",
    }, ["inspect_organisation_id","establishment_id","receipt_id","food_product_id","quantity","unit_code","temperature_value","temperature_unit","condition_status","rejection_reason","evidence_reference","notes"]);
    const { data: receiptItem, error: receiptItemReadError } = await managerActor.from("inspect_receipt_items")
      .select("id").eq("receipt_id", receiptId).eq("food_product_id", persistedFoodProductId).single();
    if (receiptItemReadError) throw receiptItemReadError;
    if (receipt.overall_status === "pending_review") {
      const { error: finalizeReceiptError } = await managerActor.rpc("inspect_finalize_receipt", { _receipt_id: receiptId });
      if (finalizeReceiptError) throw finalizeReceiptError;
    } else if (receipt.overall_status !== "accepted") {
      throw new Error("A recepção Demo existente tem estado divergente; não foi alterada.");
    }
    const { data: finalizedReceipt, error: finalizedReceiptError } = await managerActor.from("inspect_receipts")
      .select("overall_status").eq("id", receiptId).single();
    if (finalizedReceiptError) throw finalizedReceiptError;
    if (finalizedReceipt.overall_status !== "accepted") throw new Error("A recepção Demo não ficou finalizada como aceite.");
    const supplierLotCode = "DEMO-SUP-LOT-001";
    const { data: supplierLot, error: supplierLotReadError } = await managerActor.from("inspect_lots")
      .select("id,food_product_id,quantity,unit_code,origin_type").eq("establishment_id", primaryEstablishment.id)
      .eq("internal_lot_code", supplierLotCode).maybeSingle();
    if (supplierLotReadError) throw supplierLotReadError;
    let supplierLotId = supplierLot?.id as string | undefined;
    if (!supplierLotId) {
      const { data: createdLot, error: createLotError } = await managerActor.rpc("inspect_register_supplier_lot", {
        _receipt_item_id: receiptItem.id, _internal_lot_code: supplierLotCode,
        _supplier_lot_code: "FORN-DEMO-LOTE-001", _expiry_date: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
        _quantity: 5, _unit_code: "kg",
        _notes: "Lote fictício para demonstração; validade ilustrativa, não usar como referência real.",
      });
      if (createLotError) throw createLotError;
      supplierLotId = String(createdLot);
    } else if (supplierLot && (supplierLot.food_product_id !== persistedFoodProductId || supplierLot.origin_type !== "supplier" || Number(supplierLot.quantity) !== 5 || supplierLot.unit_code !== "kg")) {
      throw new Error("O lote fornecedor Demo existente tem dados divergentes; não foi alterado.");
    }
    const { data: supplierLotLink, error: supplierLotLinkError } = await managerActor.from("inspect_lot_receipt_items")
      .select("quantity,unit_code").eq("lot_id", supplierLotId).eq("receipt_item_id", receiptItem.id).maybeSingle();
    if (supplierLotLinkError) throw supplierLotLinkError;
    if (!supplierLotLink || Number(supplierLotLink.quantity) !== 5 || supplierLotLink.unit_code !== "kg") {
      throw new Error("A ligação entre o lote fornecedor e a linha de recepção não está íntegra.");
    }
    const { data: persistedOutputFoodProduct, error: outputFoodProductReadError } = await managerActor
      .from("inspect_food_products").select("id")
      .eq("establishment_id", seed.foodProducts[2].establishment_id)
      .eq("product_code", seed.foodProducts[2].product_code).single();
    if (outputFoodProductReadError || !persistedOutputFoodProduct) {
      throw new Error(`Não foi possível resolver o produto de transformação Demo persistido: ${outputFoodProductReadError?.message ?? "ausente"}`);
    }
    const persistedOutputFoodProductId = String(persistedOutputFoodProduct.id);

    const transformedLotCode = "DEMO-TRANS-LOT-001";
    const { data: transformedLot, error: transformedLotReadError } = await managerActor.from("inspect_lots")
      .select("id,food_product_id,origin_type").eq("establishment_id", primaryEstablishment.id)
      .eq("internal_lot_code", transformedLotCode).maybeSingle();
    if (transformedLotReadError) throw transformedLotReadError;
    if (!transformedLot) {
      const { error: transformError } = await managerActor.rpc("inspect_record_lot_transformation", {
        _output_internal_lot_code: transformedLotCode,
        _output_food_product_id: persistedOutputFoodProductId,
        _performed_at: new Date().toISOString(),
        _description: "Preparação fictícia para demonstração da ligação entre lote fornecedor e lote interno; não descreve processo alimentar real.",
        _inputs: [{ lot_id: supplierLotId, quantity: 2, unit_code: "kg" }],
        _output_expiry_date: new Date(Date.now() + 4 * 86400_000).toISOString().slice(0, 10),
        _output_quantity: 2, _output_unit_code: "kg",
        _procedure_reference: "PROC-DEMO-001", _procedure_version: "0-demo",
      });
      if (transformError) throw transformError;
    } else if (transformedLot.food_product_id !== persistedOutputFoodProductId || transformedLot.origin_type !== "transformation") {
      throw new Error("O lote transformado Demo existente tem dados divergentes; não foi alterado.");
    }
    const { data: finalTransformedLot, error: finalTransformedLotError } = await managerActor.from("inspect_lots")
      .select("id").eq("establishment_id", primaryEstablishment.id).eq("internal_lot_code", transformedLotCode).single();
    if (finalTransformedLotError) throw finalTransformedLotError;
    const { data: transformation, error: transformationReadError } = await managerActor.from("inspect_lot_transformations")
      .select("id").eq("output_lot_id", finalTransformedLot.id).single();
    if (transformationReadError) throw transformationReadError;
    const { data: transformationInput, error: transformationInputError } = await managerActor.from("inspect_lot_transformation_inputs")
      .select("quantity,unit_code").eq("transformation_id", transformation.id).eq("input_lot_id", supplierLotId).maybeSingle();
    if (transformationInputError) throw transformationInputError;
    if (!transformationInput || Number(transformationInput.quantity) !== 2 || transformationInput.unit_code !== "kg") {
      throw new Error("A ligação de transformação entre os lotes Demo não está íntegra.");
    }
    const openingReference = "DOC-DEMO-OPEN-001";
    const { data: existingOpening, error: existingOpeningError } = await editorActor.from("inspect_lot_openings")
      .select("id,opened_quantity,unit_code,basis_type,basis_reference")
      .eq("lot_id", supplierLotId).eq("basis_reference", openingReference).maybeSingle();
    if (existingOpeningError) throw existingOpeningError;
    if (!existingOpening) {
      const { error: openingError } = await editorActor.rpc("inspect_record_package_opening", {
        _lot_id: supplierLotId,
        _opened_at: new Date().toISOString(),
        _opened_quantity: 1,
        _unit_code: "kg",
        _use_by_date: new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10),
        _basis_type: "other_document",
        _basis_reference: openingReference,
        _notes: "Abertura inteiramente fictícia. A referência documental não existe e não deve ser usada como prazo ou instrução real.",
      });
      if (openingError) throw openingError;
    } else if (Number(existingOpening.opened_quantity) !== 1 || existingOpening.unit_code !== "kg" || existingOpening.basis_type !== "other_document") {
      throw new Error("A abertura Demo existente tem dados divergentes; não foi alterada.");
    }
    counts.packageOpening = count(1, existingOpening ? 0 : 1);
    counts.receiving = count(1, receipt.overall_status === "pending_review" ? 1 : 0);
    counts.supplierLot = count(1, supplierLot ? 0 : 1);
    counts.transformation = count(1, transformedLot ? 0 : 1);

    // A Core Viewer has a dedicated Inspect viewer membership: it can read
    // operational history and lot traceability, but is never assigned staff.
    const viewerActor = actorClients.get("viewer")!;
    const viewerReadTables = [
      "inspect_areas", "inspect_equipment", "inspect_food_products", "inspect_suppliers",
      "inspect_food_safety_plans", "inspect_monitoring_tasks", "inspect_cleaning_tasks",
      "inspect_receipts", "inspect_lots", "inspect_lot_transformations", "inspect_lot_openings",
    ];
    for (const table of viewerReadTables) {
      const { data: visibleRow, error: viewerReadError } = await viewerActor.from(table)
        .select("id").eq("establishment_id", primaryEstablishment.id).limit(1).maybeSingle();
      if (viewerReadError) throw new Error("O Demo Viewer não consegue consultar " + table + ": " + viewerReadError.message);
      if (!visibleRow) throw new Error("O Demo Viewer não encontrou dados de demonstração em " + table + ".");
    }
    const { data: traceability, error: traceabilityError } = await viewerActor.rpc("inspect_get_lot_traceability", {
      _lot_id: finalTransformedLot.id,
    });
    if (traceabilityError) throw traceabilityError;
    const trace = traceability as {
      root_lot?: { id?: string; internal_lot_code?: string };
      related_lots?: Array<{ id?: string }>;
      events?: unknown[];
      receipts?: Array<{ lot_id?: string }>;
      transformations?: Array<{ output_lot_id?: string }>;
    };
    if (!trace.root_lot || trace.root_lot.id !== finalTransformedLot.id ||
        trace.root_lot.internal_lot_code !== transformedLotCode ||
        !trace.related_lots?.some((lot) => lot.id === supplierLotId) ||
        !trace.receipts?.some((receipt) => receipt.lot_id === supplierLotId) ||
        !trace.transformations?.some((item) => item.output_lot_id === finalTransformedLot.id) ||
        !trace.events?.length) {
      throw new Error("O Demo Viewer não recebeu a linhagem completa do lote transformado.");
    }
    const viewerValidation = { readChecks: viewerReadTables.length, traceability: true };


    // 9. Versioned audit demonstration. All records are created only in this
    // reserved Demo organisation, through authenticated user sessions and the
    // official template/audit lifecycle RPCs. No normative references are used.
    const demoNotice = "DEMONSTRAÇÃO — NÃO UTILIZAR COMO MODELO NORMATIVO";
    const templateCode = "DEMO-AUDIT-BASE-01";
    const { data: existingTemplate, error: templateReadError } = await ownerActor
      .from("inspect_audit_templates").select("id,name,description,status")
      .eq("inspect_organisation_id", organisation.id).eq("code", templateCode).maybeSingle();
    if (templateReadError) throw templateReadError;
    let templateId: string;
    if (!existingTemplate) {
      const { data: createdTemplate, error: createTemplateError } = await ownerActor
        .from("inspect_audit_templates").insert({
          inspect_organisation_id: organisation.id,
          code: templateCode,
          name: "Auditoria operacional fictícia — DEMONSTRAÇÃO",
          description: demoNotice + ". Exemplo genérico de utilização da aplicação; não contém requisitos legais, técnicos ou normativos.",
        }).select("id,name,description,status").single();
      if (createTemplateError || !createdTemplate) throw new Error("Criação do modelo de auditoria Demo falhou: " + (createTemplateError?.message ?? "registo ausente"));
      templateId = String(createdTemplate.id);
    } else {
      if (existingTemplate.status !== "active" ||
          existingTemplate.name !== "Auditoria operacional fictícia — DEMONSTRAÇÃO" ||
          !String(existingTemplate.description ?? "").includes(demoNotice)) {
        throw new Error("O modelo de auditoria Demo existente diverge do conteúdo reservado; não foi alterado.");
      }
      templateId = String(existingTemplate.id);
    }

    const { data: initialTemplateVersion, error: templateVersionReadError } = await ownerActor
      .from("inspect_audit_template_versions").select("id,status,version_number")
      .eq("template_id", templateId).eq("version_number", 1).maybeSingle();
    if (templateVersionReadError) throw templateVersionReadError;
    let templateVersion = initialTemplateVersion;
    let templateVersionAdded = false;
    if (!templateVersion) {
      const { data: createdVersion, error: createVersionError } = await ownerActor
        .from("inspect_audit_template_versions").insert({
          template_id: templateId,
          change_summary: "Primeira versão de demonstração fictícia; sem valor normativo.",
        }).select("id,status,version_number").single();
      if (createVersionError || !createdVersion) throw new Error("Criação da versão Demo falhou: " + (createVersionError?.message ?? "registo ausente"));
      templateVersion = createdVersion;
      templateVersionAdded = true;
    }
    const templateVersionId = String(templateVersion.id);

    const demoSections = [
      { code: "DEMO-ORG", title: "Organização do trabalho", description: demoNotice + ". Secção ilustrativa." },
      { code: "DEMO-REG", title: "Registos e acompanhamento", description: demoNotice + ". Secção ilustrativa." },
    ];
    const sectionIds = new Map<string, string>();
    for (let index = 0; index < demoSections.length; index += 1) {
      const section = demoSections[index];
      await insertNatural(ownerActor, "inspect_audit_sections", {
        template_version_id: templateVersionId, code: section.code,
      }, {
        inspect_organisation_id: organisation.id,
        template_version_id: templateVersionId,
        code: section.code, title: section.title, description: section.description, sort_order: index + 1,
      }, ["inspect_organisation_id","template_version_id","code","title","description","sort_order"]);
      const { data: persistedSection, error: persistedSectionError } = await ownerActor
        .from("inspect_audit_sections").select("id").eq("template_version_id", templateVersionId)
        .eq("code", section.code).single();
      if (persistedSectionError || !persistedSection) throw new Error("Não foi possível resolver a secção " + section.code + ": " + (persistedSectionError?.message ?? "ausente"));
      sectionIds.set(section.code, String(persistedSection.id));
    }

    const demoCriteria = [
      { code: "DEMO-ORG-01", section: "DEMO-ORG", title: "As responsabilidades estão identificadas no exemplo?", guidance: demoNotice + ". Verificar apenas a coerência dos dados fictícios apresentados.", response_type: "binary" },
      { code: "DEMO-REG-01", section: "DEMO-REG", title: "Existe um registo de acompanhamento no exemplo?", guidance: demoNotice + ". Não representa evidência de uma operação real.", response_type: "binary" },
    ];
    const criterionIds = new Map<string, string>();
    for (const criterion of demoCriteria) {
      const sectionId = sectionIds.get(criterion.section);
      if (!sectionId) throw new Error("Secção Demo não resolvida para " + criterion.code);
      await insertNatural(ownerActor, "inspect_audit_criteria", {
        template_version_id: templateVersionId, code: criterion.code,
      }, {
        inspect_organisation_id: organisation.id,
        template_version_id: templateVersionId,
        section_id: sectionId,
        code: criterion.code,
        title: criterion.title,
        guidance: criterion.guidance,
        response_type: criterion.response_type,
        is_mandatory: true,
        applicability_note: demoNotice,
      }, ["inspect_organisation_id","template_version_id","section_id","code","title","guidance","response_type","is_mandatory","applicability_note"]);
      const { data: persistedCriterion, error: persistedCriterionError } = await ownerActor
        .from("inspect_audit_criteria").select("id").eq("template_version_id", templateVersionId)
        .eq("code", criterion.code).single();
      if (persistedCriterionError || !persistedCriterion) throw new Error("Não foi possível resolver o critério " + criterion.code + ": " + (persistedCriterionError?.message ?? "ausente"));
      criterionIds.set(criterion.code, String(persistedCriterion.id));
    }

    if (templateVersion.status === "draft") {
      const { error } = await ownerActor.rpc("inspect_submit_audit_template_version", { _version_id: templateVersionId });
      if (error) throw new Error("Submissão do modelo Demo para revisão falhou: " + error.message);
      templateVersion.status = "in_review";
    }
    if (templateVersion.status === "in_review") {
      const { error } = await ownerActor.rpc("inspect_publish_audit_template_version", { _version_id: templateVersionId });
      if (error) throw new Error("Publicação formal do modelo Demo falhou: " + error.message);
      templateVersion.status = "published";
    }
    if (templateVersion.status !== "published") {
      throw new Error("A versão do modelo Demo não está publicada; estado actual: " + templateVersion.status);
    }

    async function resolveDemoAudit(title: string): Promise<{ id: string; status: string; added: boolean }> {
      const { data: existing, error } = await ownerActor.from("inspect_audits")
        .select("id,status,title,scope_description,operator_identity_pending_reason")
        .eq("inspect_organisation_id", organisation.id)
        .eq("establishment_id", primaryEstablishment.id)
        .eq("template_version_id", templateVersionId)
        .eq("title", title).maybeSingle();
      if (error) throw error;
      if (existing) {
        if (existing.scope_description !== demoNotice ||
            !String(existing.operator_identity_pending_reason ?? "").includes(demoNotice)) {
          throw new Error("A auditoria Demo existente diverge do cenário reservado; não foi alterada: " + title);
        }
        return { id: String(existing.id), status: String(existing.status), added: false };
      }
      const { data: createdId, error: createError } = await ownerActor.rpc("inspect_create_audit_with_initial_assignment", {
        _organisation_id: organisation.id,
        _establishment_id: primaryEstablishment.id,
        _template_version_id: templateVersionId,
        _title: title,
        _operator_identity_pending_reason: demoNotice + ". Operador não identificado neste cenário fictício.",
        _scope_description: demoNotice,
        _planned_at: null,
      });
      if (createError || !createdId) throw new Error("Criação da auditoria Demo falhou (" + title + "): " + (createError?.message ?? "ID ausente"));
      return { id: String(createdId), status: "draft", added: true };
    }

    const draftAudit = await resolveDemoAudit("DEMONSTRAÇÃO — Auditoria por iniciar");
    const inProgressAudit = await resolveDemoAudit("DEMONSTRAÇÃO — Auditoria em execução");
    const approvedAudit = await resolveDemoAudit("DEMONSTRAÇÃO — Auditoria aprovada");
    const auditRows = [draftAudit, inProgressAudit, approvedAudit];
    if (draftAudit.status !== "draft") throw new Error("A auditoria Demo por iniciar já não está em draft; não foi alterada.");

    // Assign the Editor as reviewer and Viewer as observer through the official
    // RPC. Existing matching assignments are left untouched to avoid duplicate
    // history events on repeated seed runs.
    async function ensureDemoAssignment(auditId: string, userId: string, role: "reviewer" | "observer", reason: string) {
      const { data: existing, error: readError } = await ownerActor.from("inspect_audit_assignments")
        .select("assignment_role,status,valid_from,valid_until")
        .eq("audit_id", auditId).eq("user_id", userId).maybeSingle();
      if (readError) throw readError;
      const validFrom = "2026-12-01T10:00:00.000Z";
      if (existing) {
        if (existing.assignment_role !== role || existing.status !== "active" ||
            Date.parse(String(existing.valid_from)) !== Date.parse(validFrom) || existing.valid_until !== null) {
          throw new Error("A atribuição Demo existente diverge do papel esperado; não foi alterada.");
        }
        return;
      }
      const { error: assignmentError } = await ownerActor.rpc("inspect_assign_audit_role", {
        _audit_id: auditId, _user_id: userId, _assignment_role: role,
        _valid_from: validFrom, _valid_until: null, _reason: reason,
      });
      if (assignmentError) throw new Error("Atribuição Demo falhou: " + assignmentError.message);
    }
    for (const audit of auditRows) {
      await ensureDemoAssignment(audit.id, editor.id, "reviewer", "Atribuição inicial fictícia do revisor na demonstração.");
      await ensureDemoAssignment(audit.id, viewer.id, "observer", "Atribuição inicial fictícia do observador na demonstração.");
    }

    async function transitionDemoAudit(auditId: string, currentStatus: string, target: string, actor: SupabaseClient): Promise<string> {
      if (currentStatus === target) return currentStatus;
      const { error } = await actor.rpc("inspect_transition_audit", {
        _audit_id: auditId, _target_status: target,
        _reason: target === "changes_requested" ? "Pedido fictício de demonstração." : null,
      });
      if (error) throw new Error("Transição Demo " + currentStatus + " → " + target + " falhou: " + error.message);
      return target;
    }

    if (inProgressAudit.status === "draft") {
      inProgressAudit.status = await transitionDemoAudit(inProgressAudit.id, "draft", "in_progress", ownerActor);
    }
    if (inProgressAudit.status !== "in_progress") {
      throw new Error("A auditoria Demo em execução tem estado divergente: " + inProgressAudit.status);
    }

    async function ensureDemoResults(auditId: string, positive: boolean) {
      const statuses = positive ? ["compliant","compliant"] : ["compliant","non_compliant"];
      for (let index = 0; index < demoCriteria.length; index += 1) {
        const criterion = demoCriteria[index];
        const criterionId = criterionIds.get(criterion.code);
        if (!criterionId) throw new Error("Critério Demo não resolvido: " + criterion.code);
        const payload = {
          inspect_organisation_id: organisation.id,
          audit_id: auditId,
          template_version_id: templateVersionId,
          criterion_id: criterionId,
          result_status: statuses[index],
          observation: demoNotice + ". Resultado ilustrativo; não corresponde a observação real.",
          justification: statuses[index] === "non_compliant" ? demoNotice + ". Não constitui constatação real nem orientação técnica." : null,
        };
        await insertNatural(ownerActor, "inspect_audit_results", {
          audit_id: auditId, criterion_id: criterionId,
        }, payload, ["inspect_organisation_id","audit_id","template_version_id","criterion_id","result_status","observation","justification"]);
      }
    }

    await ensureDemoResults(inProgressAudit.id, false);
    if (approvedAudit.status === "draft") {
      approvedAudit.status = await transitionDemoAudit(approvedAudit.id, "draft", "in_progress", ownerActor);
    }
    if (approvedAudit.status !== "in_progress" && approvedAudit.status !== "in_review" && approvedAudit.status !== "approved" && approvedAudit.status !== "submitted") {
      throw new Error("A auditoria Demo aprovada tem estado divergente: " + approvedAudit.status);
    }
    if (approvedAudit.status === "in_progress") {
  
      await ensureDemoResults(approvedAudit.id, true);

      // Store one clearly labelled, synthetic PDF as audit evidence. The file
      // is uploaded by the assigned auditor and registered through the
      // permission-checked RPC; no real-world evidence is implied.
      const evidenceName = "DEMO-EVIDENCIA-001.pdf";
      const { data: existingEvidence, error: evidenceReadError } = await ownerActor
        .from("inspect_audit_evidence").select("id,storage_path,mime_type,size_bytes,original_name")
        .eq("audit_id", approvedAudit.id).eq("original_name", evidenceName).maybeSingle();
      if (evidenceReadError) throw evidenceReadError;
      if (existingEvidence) {
        if (existingEvidence.mime_type !== "application/pdf" || existingEvidence.original_name !== evidenceName ||
            !String(existingEvidence.storage_path).includes("/audit/" + approvedAudit.id + "/")) {
          throw new Error("A evidência fictícia existente diverge do registo esperado; não foi alterada.");
        }
      } else {
        const evidenceText = "DEMONSTRATION - NOT REAL EVIDENCE";
        const evidenceObjects = [
          "<< /Type /Catalog /Pages 2 0 R >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
          "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
          (() => {
            const stream = "BT /F1 18 Tf 50 780 Td (" + evidenceText + ") Tj ET";
            return "<< /Length " + new TextEncoder().encode(stream).length + " >>\nstream\n" + stream + "\nendstream";
          })(),
        ];
        const encoder = new TextEncoder();
        let pdfSource = "%PDF-1.4\n";
        const offsets = [0];
        for (let index = 0; index < evidenceObjects.length; index += 1) {
          offsets.push(encoder.encode(pdfSource).length);
          pdfSource += (index + 1) + " 0 obj\n" + evidenceObjects[index] + "\nendobj\n";
        }
        const xrefOffset = encoder.encode(pdfSource).length;
        pdfSource += "xref\n0 6\n0000000000 65535 f \n";
        for (const offset of offsets.slice(1)) pdfSource += String(offset).padStart(10, "0") + " 00000 n \n";
        pdfSource += "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + xrefOffset + "\n%%EOF";
        const evidenceBytes = encoder.encode(pdfSource);
        const evidenceForm = new FormData();
        evidenceForm.set("record_kind", "audit");
        evidenceForm.set("record_id", approvedAudit.id);
        evidenceForm.set("file", new File([evidenceBytes], evidenceName, { type: "application/pdf" }));
        const { data: uploadedEvidence, error: evidenceUploadError } = await ownerActor.functions.invoke("upload-inspect-record-evidence", {
          body: evidenceForm,
          headers: {
            "x-inspect-record-kind": "audit",
            "x-inspect-record-id": approvedAudit.id,
          },
        });
        if (evidenceUploadError || !uploadedEvidence?.id) {
          throw new Error("Upload/registo da evidência Demo falhou: " + (evidenceUploadError?.message ?? "ID ausente"));
        }
      }

      approvedAudit.status = await transitionDemoAudit(approvedAudit.id, "in_progress", "in_review", ownerActor);
    }
    if (approvedAudit.status === "in_review") {
      approvedAudit.status = await transitionDemoAudit(approvedAudit.id, "in_review", "approved", actorClients.get("editor")!);
    }
    if (approvedAudit.status !== "approved" && approvedAudit.status !== "submitted") throw new Error("A auditoria Demo não atingiu o estado aprovado.");

    let submissionId: string;
    if (approvedAudit.status === "approved") {
      const { data: createdSubmission, error: submissionError } = await ownerActor.rpc("inspect_submit_audit", {
        _audit_id: approvedAudit.id,
      });
      if (submissionError || !createdSubmission) throw new Error("Submissão imutável da auditoria Demo falhou: " + (submissionError?.message ?? "ID ausente"));
      submissionId = String(createdSubmission);
      approvedAudit.status = "submitted";
    } else {
      const { data: existingSubmission, error: submissionReadError } = await ownerActor
        .from("inspect_audit_submissions").select("id").eq("audit_id", approvedAudit.id).maybeSingle();
      if (submissionReadError || !existingSubmission) throw new Error("A auditoria Demo está submetida mas não tem snapshot: " + (submissionReadError?.message ?? "ausente"));
      submissionId = String(existingSubmission.id);
    }

    const { data: reportResult, error: reportError } = await ownerActor.functions.invoke("generate-inspect-audit-report", {
      body: { submission_id: submissionId },
    });
    if (reportError || !reportResult?.report_id) {
      throw new Error("Geração/verificação do relatório PDF Demo falhou: " + (reportError?.message ?? "ID do relatório ausente"));
    }

    const auditDemo = {
      notice: demoNotice,
      template: { code: templateCode, version: 1, status: "published", added: templateVersionAdded },
      audits: {
        draft: draftAudit.added ? 1 : 0,
        in_progress: inProgressAudit.added ? 1 : 0,
        submitted: approvedAudit.added ? 1 : 0,
        evidence: 1,
        reports: 1,
        report_id: reportResult.report_id,
        results: 4,
      },
      lifecycle: "Modelos, atribuições, resultados e transições criados através dos fluxos oficiais.",
    };

    return json({
      module: "inspect",
      phase: 2,
      counts,
      viewerValidation,
      auditDemo,
      operationalDemo: true,
      idempotent: true,
      audit: "Todos os inserts foram executados com sessões Demo reais; created_by/updated_by/granted_by são derivados de auth.uid().",
      omitted: [
        "inspect_parties: permanece read-only até existir fluxo próprio de gestão; party_id fica NULL nos clientes/fornecedores e operador.",
        "Campos sem permissão de escrita não são forçados: party_id, notas do cliente e código postal permanecem por preencher; o fuso horário é definido através do UPDATE autorizado.",
        "O exemplo HACCP, monitorização, higienização, recepção e rastreabilidade é inteiramente fictício e limitado ao estabelecimento principal Demo.",
      ],
    }, 200, requestOrigin);
  } catch (error) {
    console.error("fkt_inspect_demo_seed_failed");
    return json({ error: error instanceof Error ? error.message : "Não foi possível gerar os dados fictícios Inspect." }, 500, requestOrigin);
  }
});