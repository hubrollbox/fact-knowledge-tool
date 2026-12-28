import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function safeDownloadName(value: string) {
  return value.normalize("NFKC").replace(/[\\r\\n"\\\\]/g, "_").slice(0, 180) || "evidencia";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Método não permitido." }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return jsonResponse({ error: "Sessão inválida." }, 401);
    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) return jsonResponse({ error: "Pedido inválido." }, 415);

    const body: unknown = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 1 || !isUuid((body as Record<string, unknown>).evidence_id)) {
      return jsonResponse({ error: "Identificador da evidência inválido." }, 400);
    }

    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceRoleKey) throw new Error("Supabase configuration missing");

    const userClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const token = authorization.slice("Bearer ".length);
    const { data: userData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !userData.user) return jsonResponse({ error: "Sessão inválida ou expirada." }, 401);
    if (!await hasFktAccountAccess(() => userClient.rpc("fkt_account_access_status"))) {
      return jsonResponse({ error: "A conta não está autorizada a utilizar o FKT." }, 403);
    }

    // RLS is evaluated with the caller JWT; audit evidence requires an active
    // assignment that is allowed to read the bytes, not merely metadata access.
    const { data: evidence, error: evidenceError } = await userClient
      .from("inspect_audit_evidence")
      .select("storage_path,original_name,mime_type,size_bytes")
      .eq("id", (body as Record<string, string>).evidence_id)
      .maybeSingle();

    if (evidenceError) {
      console.error("inspect_audit_evidence_permission_check_failed", evidenceError.code ?? "unknown");
      return jsonResponse({ error: "Não foi possível validar o acesso à evidência." }, 403);
    }
    if (!evidence) return jsonResponse({ error: "Evidência indisponível ou sem autorização." }, 404);

    const admin = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: file, error: downloadError } = await admin.storage
      .from("inspect-evidencias")
      .download(evidence.storage_path);
    if (downloadError || !file) {
      console.error("inspect_audit_evidence_storage_download_failed");
      return jsonResponse({ error: "A evidência não está disponível." }, 404);
    }
    if (file.size !== Number(evidence.size_bytes)) {
      console.error("inspect_audit_evidence_size_mismatch");
      return jsonResponse({ error: "A dimensão da evidência não corresponde ao registo." }, 409);
    }

    return new Response(file.stream(), {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": evidence.mime_type,
        "Content-Length": String(file.size),
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(safeDownloadName(evidence.original_name))}`,
        "Cache-Control": "private, no-store, max-age=0",
        "Pragma": "no-cache",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("inspect_audit_evidence_download_failed", error instanceof Error ? error.name : "unknown");
    return jsonResponse({ error: "Não foi possível descarregar a evidência." }, 500);
  }
});
