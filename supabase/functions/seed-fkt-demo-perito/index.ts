import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { authorizeDemoRequest } from "../_shared/demo-edge-auth.ts";

const WORKSPACE_ID = "f7d28b62-97f1-446c-9366-c682c2f8859a";
const WORKSPACE_NAME = "FKT Demo Workspace";
const OWNER_EMAIL = "demo.owner@fkt.test";
const ALLOWED_ORIGINS = new Set([
  "https://fact-knowledge-tool.lovable.app",
  "https://v0-fact-knowledge-tool.vercel.app",
  "http://localhost:3000",
  "http://localhost:5173",
]);

type Count = { total: number; added: number; already_present: number };

function response(body: unknown, status: number, origin: string): Response {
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

async function existingId(
  client: SupabaseClient,
  table: string,
  filters: Record<string, string>,
): Promise<string | null> {
  let query = client.from(table).select("id");
  for (const [field, value] of Object.entries(filters)) query = query.eq(field, value);
  const { data, error } = await query.maybeSingle();
  if (error) throw new Error(`Leitura de ${table} falhou: ${error.message}`);
  return data?.id ? String(data.id) : null;
}

function count(added: number): Count {
  return { total: 1, added, already_present: 1 - added };
}

async function rpcId(
  client: SupabaseClient,
  name: string,
  args: Record<string, unknown>,
): Promise<string> {
  const { data, error } = await client.rpc(name, args);
  if (error) throw new Error(`Operação ${name} falhou: ${error.message}`);
  if (typeof data !== "string") throw new Error(`Operação ${name} não devolveu um identificador válido.`);
  return data;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? "";
  if (!ALLOWED_ORIGINS.has(origin)) return response({ error: "Origem não autorizada." }, 403, "https://fact-knowledge-tool.lovable.app");
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
    } });
  }
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405, origin);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ") || authorization.length <= "Bearer ".length) {
      return response({ error: "Sessão inválida." }, 401, origin);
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
      return response({ error: authorizationResult.error }, authorizationResult.status, origin);
    }

    const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: workspace, error: workspaceError } = await admin.from("workspaces")
      .select("id,name,user_id").eq("id", WORKSPACE_ID).eq("name", WORKSPACE_NAME).maybeSingle();
    if (workspaceError) throw workspaceError;
    if (!workspace) return response({ error: "O workspace Demo reservado não foi encontrado; nenhum workspace foi criado." }, 404, origin);

    const { data: owner, error: ownerError } = await admin.auth.admin.getUserById(workspace.user_id);
    if (ownerError || !owner.user || owner.user.email?.toLowerCase() !== OWNER_EMAIL ||
      owner.user.app_metadata?.fkt_demo !== true ||
      owner.user.app_metadata?.fkt_demo_workspace_id !== WORKSPACE_ID) {
      return response({ error: "O proprietário do workspace não corresponde à conta Demo reservada." }, 409, origin);
    }

    const { data: activeModule, error: moduleReadError } = await admin.from("workspace_modules")
      .select("is_active").eq("workspace_id", WORKSPACE_ID).eq("module_slug", "perito").maybeSingle();
    if (moduleReadError) throw moduleReadError;
    if (!activeModule?.is_active) {
      const { error: activationError } = await caller!.rpc("fkt_global_admin_activate_perito", {
        _workspace_id: WORKSPACE_ID,
        _note: "Activação do FKT Perito no workspace reservado de demonstração",
      });
      if (activationError) throw new Error(`Activação autorizada do FKT Perito falhou: ${activationError.message}`);
    }

    const { data: link, error: linkError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: OWNER_EMAIL,
    });
    if (linkError) throw linkError;
    const tokenHash = link.properties?.hashed_token;
    if (!tokenHash) throw new Error("Não foi possível gerar uma sessão temporária para a conta Demo Owner.");

    const authClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: verified, error: verifyError } = await authClient.auth.verifyOtp({
      token_hash: tokenHash,
      type: "magiclink",
    });
    if (verifyError || !verified.session) throw new Error(`Não foi possível autenticar a conta Demo Owner: ${verifyError?.message ?? "sessão ausente"}`);

    const ownerActor = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${verified.session.access_token}` } },
    });

    const counts: Record<string, Count> = {};

    // One stable, clearly fictitious residential case. Existing rows are reused,
    // never overwritten; divergent records stop the seed for manual review.
    const reference = "DEMO-PER-001";
    let caseId = await existingId(ownerActor, "perito_cases", { workspace_id: WORKSPACE_ID, reference });
    if (caseId) {
      const { data: current, error } = await ownerActor.from("perito_cases")
        .select("title,scope").eq("id", caseId).single();
      if (error) throw error;
      if (current.title !== "Vistoria técnica — edifício habitacional" ||
        current.scope !== "Inspecção visual de anomalias construtivas em áreas comuns") {
        throw new Error("O processo DEMO-PER-001 já existe com conteúdo diferente; não foi alterado.");
      }
      counts.case = count(0);
    } else {
      caseId = await rpcId(ownerActor, "perito_create_case", {
        _workspace_id: WORKSPACE_ID,
        _reference: reference,
        _title: "Vistoria técnica — edifício habitacional",
        _scope: "Inspecção visual de anomalias construtivas em áreas comuns",
        _received_at: "2026-12-01T09:00:00.000Z",
        _due_at: "2026-12-15T17:00:00.000Z",
      });
      counts.case = count(1);
    }

    let propertyId = await existingId(ownerActor, "perito_properties", {
      workspace_id: WORKSPACE_ID,
      address: "Rua de Exemplo, 100",
    });
    if (!propertyId) {
      propertyId = await rpcId(ownerActor, "perito_create_case_property", {
        _workspace_id: WORKSPACE_ID,
        _case_id: caseId,
        _address: "Rua de Exemplo, 100",
        _postal_code: "4000-000",
        _locality: "Porto",
        _property_type: "residential",
        _description: "Edifício fictício utilizado exclusivamente para demonstração do FKT Perito.",
      });
      counts.property = count(1);
    } else {
      const { data: current, error } = await ownerActor.from("perito_properties")
        .select("postal_code,locality,property_type,description").eq("id", propertyId).single();
      if (error) throw error;
      if (current.postal_code !== "4000-000" || current.locality !== "Porto" ||
        current.property_type !== "residential" ||
        current.description !== "Edifício fictício utilizado exclusivamente para demonstração do FKT Perito.") {
        throw new Error("O imóvel Demo já existe com conteúdo diferente; não foi alterado.");
      }
      const { data: relation, error: relationError } = await ownerActor.from("perito_case_properties")
        .select("id").eq("workspace_id", WORKSPACE_ID).eq("case_id", caseId).eq("property_id", propertyId).maybeSingle();
      if (relationError) throw relationError;
      if (!relation) {
        const { error: linkError } = await ownerActor.rpc("perito_link_case_property", {
          _workspace_id: WORKSPACE_ID, _case_id: caseId, _property_id: propertyId, _is_primary: true,
        });
        if (linkError) throw linkError;
      }
      counts.property = count(0);
    }

    let inspectionId = await existingId(ownerActor, "perito_inspections", {
      workspace_id: WORKSPACE_ID,
      case_id: caseId,
      scheduled_at: "2026-12-02T10:00:00.000Z",
    });
    if (inspectionId) {
      const { data: current, error } = await ownerActor.from("perito_inspections")
        .select("methodology,limitations").eq("id", inspectionId).single();
      if (error) throw error;
      if (current.methodology !== "Inspecção visual, registo fotográfico e medições não destrutivas" ||
        current.limitations !== "Cenário demonstrativo; não constitui avaliação nem parecer técnico real.") {
        throw new Error("A vistoria Demo já existe com conteúdo diferente; não foi alterada.");
      }
      counts.inspection = count(0);
    } else {
      inspectionId = await rpcId(ownerActor, "perito_create_inspection", {
        _workspace_id: WORKSPACE_ID,
        _case_id: caseId,
        _scheduled_at: "2026-12-02T10:00:00.000Z",
        _methodology: "Inspecção visual, registo fotográfico e medições não destrutivas",
        _limitations: "Cenário demonstrativo; não constitui avaliação nem parecer técnico real.",
      });
      counts.inspection = count(1);
    }

    let areaId = await existingId(ownerActor, "perito_inspection_areas", {
      workspace_id: WORKSPACE_ID, inspection_id: inspectionId, name: "Fachada principal",
    });
    if (!areaId) {
      areaId = await rpcId(ownerActor, "perito_create_inspection_area", {
        _workspace_id: WORKSPACE_ID, _inspection_id: inspectionId,
        _name: "Fachada principal", _area_type: "exterior",
        _description: "Zona fictícia para demonstração do registo de observações.",
        _parent_area_id: null, _sort_order: 1,
      });
      counts.area = count(1);
    } else {
      const { data: current, error } = await ownerActor.from("perito_inspection_areas")
        .select("area_type,description,sort_order").eq("id", areaId).single();
      if (error) throw error;
      if (current.area_type !== "exterior" ||
        current.description !== "Zona fictícia para demonstração do registo de observações." ||
        current.sort_order !== 1) {
        throw new Error("A zona Demo já existe com conteúdo diferente; não foi alterada.");
      }
      counts.area = count(0);
    }

    let observationId = await existingId(ownerActor, "perito_observations", {
      workspace_id: WORKSPACE_ID, inspection_id: inspectionId,
      title: "Fissuração junto ao vão da janela",
    });
    if (observationId) {
      const { data: current, error } = await ownerActor.from("perito_observations")
        .select("description,severity,anomaly_type").eq("id", observationId).single();
      if (error) throw error;
      if (current.description !== "Observa-se uma fissura superficial diagonal no revestimento, junto ao canto superior do vão. Não foi determinada a causa." ||
        current.severity !== "moderate" || current.anomaly_type !== "cracking") {
        throw new Error("A observação Demo já existe com conteúdo diferente; não foi alterada.");
      }
      counts.observation = count(0);
    } else {
      observationId = await rpcId(ownerActor, "perito_create_observation", {
        _workspace_id: WORKSPACE_ID, _inspection_id: inspectionId,
        _title: "Fissuração junto ao vão da janela",
        _description: "Observa-se uma fissura superficial diagonal no revestimento, junto ao canto superior do vão. Não foi determinada a causa.",
        _area_id: areaId, _anomaly_type: "cracking", _severity: "moderate",
        _observed_at: "2026-12-02T10:30:00.000Z",
      });
      counts.observation = count(1);
    }

    const measurementId = await existingId(ownerActor, "perito_measurements", {
      workspace_id: WORKSPACE_ID, observation_id: observationId,
      metric: "Comprimento visível da fissura",
    });
    if (measurementId) {
      const { data: current, error } = await ownerActor.from("perito_measurements")
        .select("measured_value,unit").eq("id", measurementId).single();
      if (error) throw error;
      if (Number(current.measured_value) !== 0.42 || current.unit !== "m") {
        throw new Error("A medição Demo já existe com conteúdo diferente; não foi alterada.");
      }
      counts.measurement = count(0);
    } else {
      await rpcId(ownerActor, "perito_create_measurement", {
        _workspace_id: WORKSPACE_ID, _observation_id: observationId,
        _metric: "Comprimento visível da fissura", _measured_value: 0.42,
        _unit: "m", _method: "Medição directa demonstrativa",
        _instrument: "Fita métrica (registo fictício)",
        _measured_at: "2026-12-02T10:35:00.000Z",
      });
      counts.measurement = count(1);
    }

    const analysisId = await existingId(ownerActor, "perito_analysis_entries", {
      workspace_id: WORKSPACE_ID, observation_id: observationId,
      entry_type: "hypothesis",
    });
    if (analysisId) {
      const { data: current, error } = await ownerActor.from("perito_analysis_entries")
        .select("content,rationale").eq("id", analysisId).single();
      if (error) throw error;
      if (current.content !== "A fissuração poderá estar relacionada com movimentos diferenciais do revestimento ou do suporte." ||
        current.rationale !== "Hipótese ilustrativa; carece de inspecção complementar e confirmação por técnico habilitado.") {
        throw new Error("A hipótese Demo já existe com conteúdo diferente; não foi alterada.");
      }
      counts.analysis = count(0);
    } else {
      await rpcId(ownerActor, "perito_create_analysis_entry", {
        _workspace_id: WORKSPACE_ID, _observation_id: observationId,
        _entry_type: "hypothesis",
        _content: "A fissuração poderá estar relacionada com movimentos diferenciais do revestimento ou do suporte.",
        _rationale: "Hipótese ilustrativa; carece de inspecção complementar e confirmação por técnico habilitado.",
        _limitations: "Não constitui diagnóstico nem conclusão técnica.",
      });
      counts.analysis = count(1);
    }

    return response({
      module: "perito",
      phase: 1,
      workspace: WORKSPACE_NAME,
      counts,
      idempotent: true,
      note: "Dados integralmente fictícios. Não representam um imóvel, cliente, vistoria ou parecer reais.",
    }, 200, origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado ao preparar o cenário Perito.";
    return response({ error: message }, 500, origin);
  }
});
