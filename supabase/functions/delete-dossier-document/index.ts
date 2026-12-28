import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return response({ error: "Sessão inválida." }, 401);

    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anon || !service) throw new Error("Supabase configuration missing");

    const user = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: authData, error: authError } = await user.auth.getUser(authorization.slice(7));
    if (authError || !authData.user) return response({ error: "Sessão inválida ou expirada." }, 401);
    if (!await hasFktAccountAccess(() => user.rpc("fkt_account_access_status"))) {
      return response({ error: "A conta não está autorizada." }, 403);
    }

    let payload: unknown;
    try { payload = await req.json(); } catch { return response({ error: "Pedido inválido." }, 400); }
    if (!payload || typeof payload !== "object" || !("document_id" in payload) ||
        typeof payload.document_id !== "string" || !isUuid(payload.document_id)) {
      return response({ error: "Documento inválido." }, 400);
    }

    const { data: document, error: documentError } = await user
      .from("documentos")
      .select("id,dossier_id,storage_path")
      .eq("id", payload.document_id)
      .maybeSingle();
    if (documentError) throw documentError;
    if (!document) return response({ error: "Documento inexistente ou sem autorização." }, 404);

    const { data: dossier, error: dossierError } = await user
      .from("dossiers")
      .select("id")
      .eq("id", document.dossier_id)
      .eq("user_id", authData.user.id)
      .maybeSingle();
    if (dossierError) throw dossierError;
    if (!dossier) return response({ error: "Documento inexistente ou sem autorização." }, 404);

    const admin = createClient(url, service, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (document.storage_path) {
      const { error: storageError } = await admin.storage.from("documentos").remove([document.storage_path]);
      if (storageError) throw storageError;
    }

    const { error: deleteError } = await admin
      .from("documentos")
      .delete()
      .eq("id", document.id)
      .eq("dossier_id", dossier.id);
    if (deleteError) throw deleteError;

    return response({ success: true });
  } catch {
    console.error("dossier_document_delete_failed");
    return response({ error: "Não foi possível eliminar o documento." }, 500);
  }
});
