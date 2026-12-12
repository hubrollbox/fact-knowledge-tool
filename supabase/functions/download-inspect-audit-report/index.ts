import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasApprovedFktAccount } from "../_shared/account-approval.ts";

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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Método não permitido." }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return jsonResponse({ error: "Sessão inválida." }, 401);
    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("application/json")) return jsonResponse({ error: "Pedido inválido." }, 415);

    const body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 1 || typeof body.submission_id !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.submission_id)) {
      return jsonResponse({ error: "Identificador da submissão inválido." }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) throw new Error("Configuração Supabase incompleta.");

    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const token = authorization.slice("Bearer ".length);
    const { data: userData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !userData.user) return jsonResponse({ error: "Sessão inválida ou expirada." }, 401);
    if (!await hasApprovedFktAccount(() => userClient.rpc("fkt_account_access_status"))) return jsonResponse({ error: "A conta aguarda aprovação do Administrador Global." }, 403);

    // Re-check the current assignment/manager permission on every download.
    // This RPC rejects auditors whose assignment has been revoked.
    const { data: payload, error: permissionError } = await userClient.rpc(
      "inspect_get_audit_submission_report_payload",
      { _submission_id: body.submission_id },
    );
    if (permissionError || !payload) {
      const forbidden = permissionError?.code === "42501";
      return jsonResponse(
        { error: forbidden ? "A atribuição foi revogada ou não tem permissão para este relatório." : "Não foi possível validar o acesso ao relatório." },
        forbidden ? 403 : 400,
      );
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: report, error: reportError } = await admin.from("inspect_reports")
      .select("bucket_id,storage_path,file_sha256,size_bytes")
      .eq("submission_id", body.submission_id)
      .eq("generator_version", "inspect-audit-pdf-v1")
      .maybeSingle();
    if (reportError) throw reportError;
    if (!report) return jsonResponse({ error: "O relatório ainda não foi emitido." }, 404);

    const { data: pdf, error: downloadError } = await admin.storage
      .from(report.bucket_id)
      .download(report.storage_path);
    if (downloadError || !pdf) throw downloadError ?? new Error("O ficheiro do relatório não está disponível.");

    const bytes = new Uint8Array(await pdf.arrayBuffer());
    if (bytes.byteLength !== Number(report.size_bytes)) {
      return jsonResponse({ error: "A dimensão do relatório não corresponde ao registo." }, 500);
    }
    const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
      .map((byte) => byte.toString(16).padStart(2, "0")).join("");
    if (digest !== report.file_sha256) {
      return jsonResponse({ error: "A integridade do relatório não corresponde ao registo." }, 500);
    }

    const filename = `FKT-Inspect-auditoria-${payload.submission_number}.pdf`;
    return new Response(bytes, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/pdf",
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "Pragma": "no-cache",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("inspect_audit_report_download_failed");
    return jsonResponse({ error: "Não foi possível descarregar o relatório." }, 500);
  }
});
