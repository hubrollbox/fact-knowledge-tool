import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
type AdminClient = ReturnType<typeof createClient>;
type RpcError = { message: string; code?: string };
type RpcResult<T> = { data: T | null; error: RpcError | null };
type ResolvedLexDocument = {
  document_id: string;
  storage_bucket: string;
  storage_path: string;
  original_name: string;
  detected_mime_type: string | null;
  byte_size: number;
  checksum_sha256: string;
  scan_sha256: string;
};

function callRpc<T>(client: AdminClient, name: string, args: Record<string, unknown>): Promise<RpcResult<T>> {
  const invoke = client.rpc as unknown as (
    this: AdminClient, rpcName: string, rpcArgs: Record<string, unknown>,
  ) => Promise<RpcResult<T>>;
  return invoke.call(client, name, args);
}
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
function isUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
function safeDownloadName(value: string): string {
  return value.normalize("NFKC").replace(/[\\/\r\n\0"]/g, "_").trim().slice(0, 180) || "documento";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Sessão inválida." }, 401);
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceRoleKey) return json({ error: "Serviço documental indisponível." }, 503);

    const user = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: authData, error: authError } = await user.auth.getUser(authorization.slice(7));
    if (authError || !authData.user) return json({ error: "Sessão inválida ou expirada." }, 401);
    if (!await hasFktAccountAccess(() => user.rpc("fkt_account_access_status"))) {
      return json({ error: "A conta não está autorizada." }, 403);
    }

    const input: unknown = await req.json();
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
      return json({ error: "Pedido inválido." }, 400);
    }
    const body = input as Record<string, unknown>;
    if (Object.keys(body).some(key => !["workspace_id", "process_id", "document_id"].includes(key)) ||
        !isUuid(body.workspace_id) || !isUuid(body.process_id) || !isUuid(body.document_id)) {
      return json({ error: "Pedido inválido." }, 400);
    }

    const admin = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const args = {
      _actor_id: authData.user.id,
      _workspace_id: body.workspace_id,
      _process_id: body.process_id,
      _document_id: body.document_id,
    };
    const { data, error } = await callRpc<ResolvedLexDocument[]>(admin, "fkt_vault_resolve_lex_download_integrity", args);
    if (error || !Array.isArray(data) || data.length !== 1) {
      if (error?.code === "42501") return json({ error: "Sem autorização para abrir este documento." }, 403);
      if (error?.code === "P0002" || (!error && (!data || data.length === 0))) {
        return json({ error: "Documento indisponível." }, 404);
      }
      console.error("lex_download_resolve_failed", error?.code ?? "invalid_result");
      return json({ error: "Não foi possível abrir o documento." }, 500);
    }

    const resolved = data[0];
    const { data: file, error: storageError } = await admin.storage
      .from(resolved.storage_bucket)
      .download(resolved.storage_path);
    if (storageError || !file || file.size !== Number(resolved.byte_size)) {
      console.error("lex_download_storage_failed");
      return json({ error: "Documento indisponível." }, 404);
    }
    const bytes = await file.arrayBuffer();
    const actualSha256 = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      value => value.toString(16).padStart(2, "0"),
    ).join("");
    if (!/^[0-9a-f]{64}$/.test(resolved.checksum_sha256) ||
        resolved.scan_sha256 !== resolved.checksum_sha256 ||
        actualSha256 !== resolved.checksum_sha256) {
      console.error("lex_download_integrity_mismatch");
      return json({ error: "A integridade do documento não pôde ser confirmada. O ficheiro não foi entregue." }, 409);
    }

    const { error: auditError } = await callRpc<void>(admin, "fkt_vault_record_lex_download", args);
    if (auditError) {
      console.error("lex_download_audit_failed", auditError.code ?? "unknown");
      return json({ error: "Não foi possível concluir o registo de auditoria." }, 500);
    }

    return new Response(bytes, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": resolved.detected_mime_type || "application/octet-stream",
        "Content-Length": String(file.size),
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(safeDownloadName(resolved.original_name))}`,
        "Cache-Control": "private, no-store, max-age=0",
        "Pragma": "no-cache",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("lex_download_request_failed", error instanceof Error ? error.name : "unknown");
    return json({ error: "Não foi possível abrir o documento." }, 500);
  }
});
