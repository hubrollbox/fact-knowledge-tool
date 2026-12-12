import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasApprovedFktAccount } from "../_shared/account-approval.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type, x-inspect-record-kind, x-inspect-record-id",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const BUCKET = "inspect-evidencias";
const MAX_SIZE = 10 * 1024 * 1024;
type Kind = "monitoring" | "cleaning" | "receipt" | "receipt_item" | "audit";

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
function safeName(name: string) {
  return name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || "evidencia";
}
function hasBytes(bytes: Uint8Array, signature: number[]) {
  return signature.every((value, index) => bytes[index] === value);
}
function detectFile(bytes: Uint8Array, name: string): string | null {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf" && hasBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    const tail = new TextDecoder().decode(bytes.subarray(Math.max(0, bytes.length - 2048)));
    return tail.includes("%%EOF") ? "application/pdf" : null;
  }
  if ((ext === "jpg" || ext === "jpeg") && bytes.length >= 4 &&
      hasBytes(bytes, [0xff, 0xd8, 0xff]) && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9) {
    return "image/jpeg";
  }
  if (ext === "png" && bytes.length >= 45 &&
      hasBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(12, false) === 0x49484452 &&
        view.getUint32(bytes.length - 8, false) === 0x49454e44 &&
        view.getUint32(bytes.length - 12, false) === 0) return "image/png";
  }
  return null;
}
async function readLimited(req: Request, maxBytes: number): Promise<Uint8Array> {
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel("Upload exceeds limit");
        throw new RangeError("TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  return body;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405);
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return response({ error: "Sessão inválida." }, 401);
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
    if (authError || !userData.user) return response({ error: "Sessão inválida ou expirada." }, 401);
    if (!await hasApprovedFktAccount(() => userClient.rpc("fkt_account_access_status"))) return response({ error: "A conta aguarda aprovação do Administrador Global." }, 403);
    const actorId = userData.user.id;

    // Authorize the target record before reading or buffering the uploaded bytes.
    const preflightKind = req.headers.get("x-inspect-record-kind");
    const preflightRecordId = req.headers.get("x-inspect-record-id");
    if ((preflightKind !== "monitoring" && preflightKind !== "cleaning" && preflightKind !== "receipt" && preflightKind !== "receipt_item" && preflightKind !== "audit") ||
        !preflightRecordId ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(preflightRecordId)) {
      return response({ error: "Registo inválido ou sem autorização." }, 403);
    }
    const { data: canUpload, error: preflightError } = preflightKind === "audit"
      ? await userClient.rpc("inspect_can_upload_audit_evidence", {
          _audit_id: preflightRecordId,
        })
      : await userClient.rpc("inspect_can_upload_record_evidence", {
          _record_kind: preflightKind,
          _record_id: preflightRecordId,
        });
    if (preflightError) throw preflightError;
    if (canUpload !== true) return response({ error: "Registo inválido ou sem autorização." }, 403);

    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("multipart/form-data;")) {
      return response({ error: "O pedido tem de usar multipart/form-data." }, 415);
    }
    const lengthHeader = req.headers.get("content-length");
    if (lengthHeader !== null && (!Number.isSafeInteger(Number(lengthHeader)) || Number(lengthHeader) > MAX_SIZE + 128 * 1024)) {
      return response({ error: "O pedido excede o limite de 10 MB." }, 413);
    }
    let raw: Uint8Array;
    try { raw = await readLimited(req, MAX_SIZE + 128 * 1024); }
    catch (error) {
      if (error instanceof RangeError && error.message === "TOO_LARGE") return response({ error: "O pedido excede o limite de 10 MB." }, 413);
      throw error;
    }
    const headers = new Headers(req.headers);
    headers.delete("content-length");
    const bodyCopy = new Uint8Array(raw.byteLength);
    bodyCopy.set(raw);
    const bounded = new Request(req.url, { method: "POST", headers, body: bodyCopy.buffer as ArrayBuffer });
    const form = await bounded.formData();
    const entries = [...form.entries()];
    if (entries.length !== 3 || form.getAll("record_kind").length !== 1 ||
        form.getAll("record_id").length !== 1 || form.getAll("file").length !== 1 ||
        entries.some(([key]) => !["record_kind", "record_id", "file"].includes(key))) {
      return response({ error: "Campos do pedido inválidos." }, 400);
    }
    const kind = form.get("record_kind");
    const recordId = form.get("record_id");
    const file = form.get("file");
    if ((kind !== "monitoring" && kind !== "cleaning" && kind !== "receipt" && kind !== "receipt_item" && kind !== "audit") ||
        typeof recordId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(recordId) ||
        !(file instanceof File) || kind !== preflightKind || recordId !== preflightRecordId) {
      return response({ error: "Registo ou ficheiro inválido." }, 400);
    }
    if (file.size < 1 || file.size > MAX_SIZE || !file.name || file.name.length > 255) {
      return response({ error: "O ficheiro tem de ter conteúdo e não pode exceder 10 MB." }, 413);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const table = kind === "audit" ? "inspect_audits"
      : kind === "monitoring" ? "inspect_monitoring_records"
      : kind === "cleaning" ? "inspect_cleaning_records"
      : kind === "receipt" ? "inspect_receipts" : "inspect_receipt_items";
    const { data: record, error: recordError } = await admin.from(table)
      .select("id,inspect_organisation_id,establishment_id").eq("id", recordId).maybeSingle();
    if (recordError) throw recordError;
    if (!record) return response({ error: "Registo não encontrado." }, 404);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const detectedMime = detectFile(bytes, file.name);
    if (!detectedMime || detectedMime !== file.type) {
      return response({ error: "O conteúdo do ficheiro não corresponde a PDF, JPEG ou PNG válido." }, 415);
    }

    const path = `${actorId}/${record.inspect_organisation_id}/${record.establishment_id}/${kind}/${recordId}/${crypto.randomUUID()}-${safeName(file.name)}`;
    const { error: storageError } = await admin.storage.from(BUCKET).upload(path, bytes, {
      contentType: detectedMime,
      upsert: false,
    });
    if (storageError) throw storageError;

    const { data: evidenceId, error: registerError } = kind === "audit"
      ? await userClient.rpc("inspect_register_audit_evidence", {
          _audit_id: recordId,
          _storage_path: path,
          _original_name: file.name,
          _mime_type: detectedMime,
          _size_bytes: bytes.byteLength,
        })
      : await userClient.rpc("inspect_register_record_evidence", {
          _record_kind: kind as Exclude<Kind, "audit">,
          _record_id: recordId,
          _storage_path: path,
          _original_name: file.name,
          _mime_type: detectedMime,
          _size_bytes: bytes.byteLength,
        });
    if (registerError) {
      const { error: cleanupError } = await admin.storage.from(BUCKET).remove([path]);
      if (cleanupError) console.error("inspect_evidence_cleanup_failed");
      if (registerError.code === "42501") return response({ error: "Sem permissão para anexar evidência a este registo." }, 403);
      throw registerError;
    }
    return response({ id: evidenceId });
  } catch (error) {
    console.error("inspect_evidence_upload_failed");
    return response({ error: "Não foi possível anexar a evidência." }, 500);
  }
});
