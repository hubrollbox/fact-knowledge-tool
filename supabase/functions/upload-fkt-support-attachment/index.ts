import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";
import { scanWithAntimalware } from "../_shared/antimalware.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const SOURCE_BUCKET = "fkt-vault-quarantine";
const TARGET_BUCKET = "fkt-support-attachments";
const MAX_SIZE = 10 * 1024 * 1024;

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
function detectMime(bytes: Uint8Array, name: string): string | null {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  const starts = (signature: number[]) => signature.every((v, i) => bytes[i] === v);
  if (ext === "pdf" && starts([0x25,0x50,0x44,0x46,0x2d]) &&
    new TextDecoder().decode(bytes.subarray(Math.max(0, bytes.length - 2048))).includes("%%EOF")) return "application/pdf";
  if (["jpg","jpeg"].includes(ext) && bytes.length >= 4 && starts([0xff,0xd8,0xff]) &&
    bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9) return "image/jpeg";
  if (ext === "png" && starts([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])) return "image/png";
  if (ext === "webp" && bytes.length >= 12 &&
    new TextDecoder().decode(bytes.subarray(0,4)) === "RIFF" &&
    new TextDecoder().decode(bytes.subarray(8,12)) === "WEBP") return "image/webp";
  if (ext === "txt") {
    try {
      const value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (!value.includes("\u0000")) return "text/plain";
    } catch { return null; }
  }
  return null;
}
async function boundedBody(req: Request): Promise<Uint8Array> {
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > MAX_SIZE + 256 * 1024) {
        await reader.cancel();
        throw new RangeError("too_large");
      }
      chunks.push(part.value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405);
  let quarantinePath: string | null = null;
  let admin: ReturnType<typeof createClient> | null = null;
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return response({ error: "Sessão inválida." }, 401);
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const gatewayUrl = Deno.env.get("FKT_SCANNER_GATEWAY_URL") ?? "";
    const hmacSecret = Deno.env.get("FKT_SCANNER_GATEWAY_HMAC_SECRET") ?? "";
    if (!url || !anon || !service) throw new Error("Supabase não configurada.");
    if (!gatewayUrl || new TextEncoder().encode(hmacSecret).byteLength < 32) return response({ error: "Análise de segurança indisponível." }, 503);
    const userClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: authorization } } });
    const token = authorization.slice(7);
    const { data: auth, error: authError } = await userClient.auth.getUser(token);
    if (authError || !auth.user) return response({ error: "Sessão inválida ou expirada." }, 401);
    if (!await hasFktAccountAccess(() => userClient.rpc("fkt_account_access_status"))) return response({ error: "Conta sem autorização de acesso." }, 403);
    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("multipart/form-data;")) return response({ error: "Formato de pedido inválido." }, 415);
    const raw = await boundedBody(req);
    const headers = new Headers(req.headers);
    headers.delete("content-length");
    const body = new ArrayBuffer(raw.byteLength);
    new Uint8Array(body).set(raw);
    const form = await new Request(req.url, { method: "POST", headers, body }).formData();
    if (form.getAll("ticket_id").length !== 1 || form.getAll("file").length !== 1 || [...form.keys()].some(k => !["ticket_id","file"].includes(k))) return response({ error: "Campos inválidos." }, 400);
    const ticketId = form.get("ticket_id");
    const file = form.get("file");
    if (typeof ticketId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ticketId) || !(file instanceof File)) return response({ error: "Anexo inválido." }, 400);
    if (!file.name || file.name.length > 255 || file.size < 1 || file.size > MAX_SIZE) return response({ error: "O ficheiro deve ter nome válido e até 10 MB." }, 413);
    admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: ticket, error: ticketError } = await admin.from("fkt_support_tickets").select("id,created_by").eq("id", ticketId).maybeSingle();
    if (ticketError) throw ticketError;
    if (!ticket) return response({ error: "Pedido de suporte não encontrado." }, 404);
    const { data: isAdmin, error: adminError } = await admin.rpc("is_fkt_global_admin", { _user_id: auth.user.id });
    // The global-admin helper is evaluated through the authenticated client below if the private RPC has no user argument.
    if (adminError) {
      const { data: adminFlag, error: flagError } = await userClient.rpc("is_fkt_global_admin");
      if (flagError) throw flagError;
      if (ticket.created_by !== auth.user.id && adminFlag !== true) return response({ error: "Sem permissão para anexar a este pedido." }, 403);
    } else if (ticket.created_by !== auth.user.id && isAdmin !== true) return response({ error: "Sem permissão para anexar a este pedido." }, 403);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = detectMime(bytes, file.name);
    if (!mime || (file.type && file.type !== mime)) return response({ error: "O conteúdo não corresponde a um formato permitido." }, 415);
    const checksum = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), b => b.toString(16).padStart(2,"0")).join("");
    const id = crypto.randomUUID();
    const safeName = file.name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "ficheiro";
    const path = auth.user.id + "/" + ticketId + "/" + id + "-" + safeName;
    quarantinePath = path;
    const { error: quarantineError } = await admin.storage.from(SOURCE_BUCKET).upload(path, bytes, { contentType: mime, upsert: false });
    if (quarantineError) throw quarantineError;
    const scan = await scanWithAntimalware(bytes, mime, { gatewayUrl, hmacSecret });
    if (scan.status !== "clean" || scan.sha256 !== checksum) {
      await admin.storage.from(SOURCE_BUCKET).remove([path]);
      quarantinePath = null;
      return response({ error: "O anexo foi bloqueado pela análise de segurança." }, 422);
    }
    const { error: promoteError } = await admin.storage.from(TARGET_BUCKET).upload(path, bytes, { contentType: mime, upsert: false });
    if (promoteError) throw promoteError;
    const { data: attachment, error: recordError } = await admin.from("fkt_support_attachments").insert({
      ticket_id: ticketId, uploaded_by: auth.user.id, file_name: file.name,
      storage_path: path, content_type: mime, file_size: bytes.byteLength,
    }).select("id,file_name,storage_path,file_size").single();
    if (recordError) {
      await admin.storage.from(TARGET_BUCKET).remove([path]);
      throw recordError;
    }
    await admin.storage.from(SOURCE_BUCKET).remove([path]);
    quarantinePath = null;
    return response({ attachment, security_status: "clean" });
  } catch (error) {
    if (admin && quarantinePath) await admin.storage.from(SOURCE_BUCKET).remove([quarantinePath]);
    console.error("upload-fkt-support-attachment failed", error);
    return response({ error: error instanceof RangeError ? "O pedido excede o limite permitido." : "Não foi possível anexar o ficheiro." }, 500);
  }
});
