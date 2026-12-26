import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";
import { scanWithAntimalware } from "../_shared/antimalware.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const QUARANTINE_BUCKET = "fkt-vault-quarantine";
const FINAL_BUCKET = "obras-fotos";
const MAX_SIZE = 20 * 1024 * 1024;

type DetectedImage = { mime: "image/jpeg" | "image/png" | "image/webp"; extension: "jpg" | "png" | "webp" };
type AdminClient = ReturnType<typeof createClient>;
type RpcError = { message: string; code?: string };
type RpcResult<T> = { data: T | null; error: RpcError | null };
type PhotoUploadStatus = {
  document_id: string;
  version_id: string;
  security_status: string;
  storage_path: string;
  workspace_id: string;
  visita_id: string | null;
  ocorrencia_id: string | null;
};
function callRpc<T>(client: AdminClient, name: string, args: Record<string, unknown>): Promise<RpcResult<T>> {
  const invoke = client.rpc as unknown as (rpcName: string, rpcArgs: Record<string, unknown>) => Promise<RpcResult<T>>;
  return invoke(name, args);
}

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
function detectImage(bytes: Uint8Array, name: string): DetectedImage | null {
  const ext = name.toLowerCase().split(".").pop();
  if ((ext === "jpg" || ext === "jpeg") && bytes.length >= 4 &&
      bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff &&
      bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9) {
    return { mime: "image/jpeg", extension: "jpg" };
  }
  if (ext === "png" && bytes.length >= 45 &&
      bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[12] === 0x49 && bytes[13] === 0x48 && bytes[14] === 0x44 && bytes[15] === 0x52 &&
      bytes[bytes.length - 8] === 0x49 && bytes[bytes.length - 7] === 0x45 &&
      bytes[bytes.length - 6] === 0x4e && bytes[bytes.length - 5] === 0x44) {
    return { mime: "image/png", extension: "png" };
  }
  if (ext === "webp" && bytes.length >= 16 &&
      new TextDecoder().decode(bytes.subarray(0, 4)) === "RIFF" &&
      new TextDecoder().decode(bytes.subarray(8, 12)) === "WEBP") {
    return { mime: "image/webp", extension: "webp" };
  }
  return null;
}
async function readLimited(req: Request): Promise<Uint8Array> {
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_SIZE + 128 * 1024) {
        await reader.cancel("Upload exceeds limit");
        throw new RangeError("UPLOAD_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}
function safeName(name: string): string {
  return name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "fotografia";
}
async function storageObjectMatchesChecksum(
  client: AdminClient,
  bucket: string,
  path: string,
  expectedSha256: string,
): Promise<boolean> {
  const { data, error } = await client.storage.from(bucket).download(path);
  if (error || !data) return false;
  const bytes = await data.arrayBuffer();
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (value) => value.toString(16).padStart(2, "0")).join("");
  return digest === expectedSha256;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405);
  let admin: AdminClient | null = null;
  let quarantinePath: string | null = null;
  let quarantineCreated = false;
  let finalPath: string | null = null;
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return response({ error: "Sessão inválida." }, 401);
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const gatewayUrl = Deno.env.get("FKT_SCANNER_GATEWAY_URL") ?? "";
    const accessClientId = Deno.env.get("FKT_SCANNER_GATEWAY_ACCESS_CLIENT_ID") ?? "";
    const accessClientSecret = Deno.env.get("FKT_SCANNER_GATEWAY_ACCESS_CLIENT_SECRET") ?? "";
    if (!supabaseUrl || !anonKey || !serviceKey) throw new Error("Configuração Supabase incompleta.");
    if (!gatewayUrl || !accessClientId || !accessClientSecret) {
      return response({ error: "O serviço de análise de segurança não está configurado." }, 503);
    }
    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const token = authorization.slice("Bearer ".length);
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return response({ error: "Sessão inválida ou expirada." }, 401);
    if (!await hasFktAccountAccess(() => userClient.rpc("fkt_account_access_status"))) {
      return response({ error: "A conta não está autorizada a utilizar o FKT." }, 403);
    }
    const userId = authData.user.id;

    const type = req.headers.get("content-type") ?? "";
    if (!type.toLowerCase().startsWith("multipart/form-data;")) return response({ error: "O pedido tem de usar multipart/form-data." }, 415);
    const encoding = req.headers.get("content-encoding");
    if (encoding && encoding.toLowerCase() !== "identity") return response({ error: "Conteúdo comprimido não aceite." }, 415);
    const length = req.headers.get("content-length");
    if (length !== null && (!Number.isSafeInteger(Number(length)) || Number(length) > MAX_SIZE + 128 * 1024)) {
      return response({ error: "A fotografia excede 20 MB." }, 413);
    }
    let raw: Uint8Array;
    try { raw = await readLimited(req); }
    catch (error) {
      if (error instanceof RangeError) return response({ error: "A fotografia excede 20 MB." }, 413);
      throw error;
    }
    const headers = new Headers(req.headers);
    headers.delete("content-length");
    const body = new ArrayBuffer(raw.byteLength);
    new Uint8Array(body).set(raw);
    const form = await new Request(req.url, { method: "POST", headers, body }).formData();
    const allowed = new Set(["file", "photo_id", "action_id", "visita_id", "ocorrencia_id", "idempotency_key", "legenda", "capturada_em", "latitude", "longitude"]);
    if ([...form.keys()].some((key) => !allowed.has(key)) || form.getAll("file").length !== 1) {
      return response({ error: "O pedido contém campos inválidos." }, 400);
    }
    const file = form.get("file");
    const photoIdValue = form.get("photo_id");
    const actionId = form.get("action_id");
    const visitId = form.get("visita_id");
    const occurrenceId = form.get("ocorrencia_id");
    const idempotencyKey = form.get("idempotency_key");
    const caption = form.get("legenda");
    const capturedAt = form.get("capturada_em");
    const latitude = form.get("latitude");
    const longitude = form.get("longitude");
    if (!(file instanceof File) || file.size < 1 || file.size > MAX_SIZE || file.name.length > 255) {
      return response({ error: "Fotografia inválida ou superior a 20 MB." }, 413);
    }
    const optionalUuid = (v: FormDataEntryValue | null) => v === null || (typeof v === "string" && isUuid(v));
    if (typeof photoIdValue !== "string" || !isUuid(photoIdValue) ||
        !optionalUuid(actionId) || !optionalUuid(visitId) || !optionalUuid(occurrenceId) ||
        !optionalUuid(idempotencyKey) || (actionId === null) !== (idempotencyKey === null) ||
        (visitId === null) === (occurrenceId === null)) {
      return response({ error: "Associação da fotografia inválida." }, 400);
    }
    if (caption !== null && (typeof caption !== "string" || caption.length > 1000)) return response({ error: "Legenda inválida." }, 400);
    const numberOrNull = (v: FormDataEntryValue | null) => v === null ? null : Number(v);
    const lat = numberOrNull(latitude);
    const lon = numberOrNull(longitude);
    if ((lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) ||
        (lon !== null && (!Number.isFinite(lon) || lon < -180 || lon > 180))) {
      return response({ error: "Coordenadas inválidas." }, 400);
    }
    const captured = capturedAt === null ? null : new Date(String(capturedAt));
    if (captured && Number.isNaN(captured.getTime())) return response({ error: "Data de captura inválida." }, 400);

    admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = detectImage(bytes, file.name);
    if (!detected) return response({ error: "O conteúdo não corresponde a JPEG, PNG ou WebP válido." }, 415);
    const checksum = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      (v) => v.toString(16).padStart(2, "0")).join("");
    const photoId = String(photoIdValue);
    const documentId = photoId;
    const versionId = photoId;
    let workspaceId: { workspace_id: string; obra_id: string } | null = null;
    if (actionId) {
      const { data, error } = await admin.from("obras_acoes")
        .select("workspace_id,obra_id").eq("id", String(actionId)).maybeSingle();
      if (error) throw error;
      workspaceId = data as { workspace_id: string; obra_id: string } | null;
    } else if (visitId) {
      const { data, error } = await admin.from("obras_visitas")
        .select("workspace_id,obra_id").eq("id", String(visitId)).maybeSingle();
      if (error) throw error;
      workspaceId = data as { workspace_id: string; obra_id: string } | null;
    } else {
      const { data, error } = await admin.from("obras_ocorrencias")
        .select("workspace_id,obra_id").eq("id", String(occurrenceId)).maybeSingle();
      if (error) throw error;
      workspaceId = data as { workspace_id: string; obra_id: string } | null;
    }
    if (!workspaceId) throw new Error("Contexto Works não encontrado.");

    const { data: canUpload, error: authorizationError } = await userClient.rpc("fkt_vault_can_upload_works_photo", {
      _action_id: actionId ? String(actionId) : null,
      _visita_id: visitId ? String(visitId) : null,
      _ocorrencia_id: occurrenceId ? String(occurrenceId) : null,
    });
    if (authorizationError) throw authorizationError;
    if (canUpload !== true) return response({ error: "Sem autorização para carregar esta fotografia Works." }, 403);

    const { data: uploadStatuses, error: uploadStatusError } = await callRpc<PhotoUploadStatus[]>(
      admin, "fkt_vault_get_works_photo_upload_status",
      { _photo_id: photoId, _actor_id: userId },
    );
    if (uploadStatusError) throw uploadStatusError;
    const existingUpload = Array.isArray(uploadStatuses) ? uploadStatuses[0] : null;
    if (existingUpload) {
      if (existingUpload.workspace_id !== workspaceId.workspace_id ||
          existingUpload.visita_id !== (visitId ? String(visitId) : null) ||
          existingUpload.ocorrencia_id !== (occurrenceId ? String(occurrenceId) : null)) {
        return response({ error: "O identificador da fotografia já está associado a outro registo." }, 409);
      }
      if (existingUpload.security_status === "clean") {
        if (!await storageObjectMatchesChecksum(admin, FINAL_BUCKET, existingUpload.storage_path, checksum)) {
          return response({ error: "A fotografia limpa não corresponde ao conteúdo reenviado." }, 409);
        }
        const { error: cleanupError } = await admin.storage.from(QUARANTINE_BUCKET).remove([existingUpload.storage_path]);
        if (cleanupError) console.error("works_photo_quarantine_retry_cleanup_failed", { failed: true });
        return response({ id: photoId, security_status: "clean" });
      }
      if (existingUpload.security_status === "infected") {
        return response({ error: "A fotografia foi bloqueada pela análise de segurança." }, 422);
      }
      if (existingUpload.security_status === "unsupported") {
        return response({ error: "O formato da fotografia não é suportado." }, 415);
      }
    }

    const storagePath = `${workspaceId.workspace_id}/${workspaceId.obra_id}/${documentId}/${versionId}/${safeName(file.name)}`;
    quarantinePath = storagePath;
    const { error: uploadError } = await admin.storage.from(QUARANTINE_BUCKET).upload(storagePath, bytes, {
      contentType: detected.mime, upsert: false,
    });
    if (uploadError && !/already exists|duplicate/i.test(uploadError.message)) throw uploadError;
    if (uploadError && !await storageObjectMatchesChecksum(admin, QUARANTINE_BUCKET, storagePath, checksum)) throw uploadError;
    quarantineCreated = !uploadError;

    const { data: document, error: registerError } = await callRpc<string>(admin, "fkt_vault_register_works_photo_quarantine_upload", {
      _actor_id: userId, _photo_id: photoId, _document_id: documentId, _version_id: versionId,
      _action_id: actionId ? String(actionId) : null,
      _visita_id: visitId ? String(visitId) : null,
      _ocorrencia_id: occurrenceId ? String(occurrenceId) : null,
      _idempotency_key: idempotencyKey ? String(idempotencyKey) : null,
      _storage_path: storagePath, _original_name: file.name, _mime_type: detected.mime,
      _byte_size: bytes.byteLength, _checksum_sha256: checksum,
      _legenda: caption ? String(caption) : null,
      _capturada_em: captured?.toISOString() ?? null, _latitude: lat, _longitude: lon,
    });
    if (registerError) throw registerError;

    const { error: startError } = await callRpc<void>(admin, "fkt_vault_start_document_scan", { _version_id: versionId });
    if (startError) throw startError;
    let scan: Awaited<ReturnType<typeof scanWithAntimalware>>;
    try {
      scan = await scanWithAntimalware(bytes, detected.mime, { gatewayUrl, accessClientId, accessClientSecret });
    } catch (scanError) {
      const { error: failError } = await callRpc<void>(admin, "fkt_vault_fail_document_scan", { _version_id: versionId });
      if (failError) console.error("works_photo_scan_failure_state_update_failed", { code: failError.code ?? "unknown" });
      throw scanError;
    }
    if (scan.status !== "clean") {
      const status = scan.status === "infected" ? "infected" : "unsupported";
      const { error: finishError } = await callRpc<void>(admin, "fkt_vault_finish_document_scan", {
        _version_id: versionId, _status: status, _scan_sha256: scan.sha256,
        _detected_mime_type: detected.mime, _engine: scan.engine,
        _engine_version: scan.engine_version, _signature_version: scan.signature_version,
        _promoted_storage_bucket: QUARANTINE_BUCKET, _promoted_storage_path: storagePath,
      });
      if (finishError) throw finishError;
      return response({ error: "A fotografia foi bloqueada pela análise de segurança." }, 422);
    }

    const { error: promoteError } = await admin.storage.from(FINAL_BUCKET).upload(storagePath, bytes, {
      contentType: detected.mime, upsert: false,
    });
    if (promoteError && !/already exists|duplicate/i.test(promoteError.message)) {
      const { error: failError } = await callRpc<void>(admin, "fkt_vault_fail_document_scan", { _version_id: versionId });
      if (failError) console.error("works_photo_promotion_failure_state_update_failed", { code: failError.code ?? "unknown" });
      throw promoteError;
    }
    if (promoteError && !await storageObjectMatchesChecksum(admin, FINAL_BUCKET, storagePath, checksum)) throw promoteError;
    finalPath = storagePath;

    const { data: result, error: finishError } = await callRpc<string>(admin, "fkt_vault_finish_works_photo_scan", {
      _version_id: versionId, _actor_id: userId, _scan_sha256: scan.sha256,
      _detected_mime_type: detected.mime, _engine: scan.engine,
      _engine_version: scan.engine_version, _signature_version: scan.signature_version,
      _promoted_storage_path: finalPath,
    });
    if (finishError) throw finishError;
    const { error: cleanupError } = await admin.storage.from(QUARANTINE_BUCKET).remove([storagePath]);
    if (cleanupError) console.error("works_photo_quarantine_cleanup_failed", { failed: true });
    quarantinePath = null;
    return response({ id: result, document_id: document, security_status: "clean" });
  } catch (error) {
    console.error("upload-works-photo failed", error);
    if (admin && quarantinePath && quarantineCreated && !finalPath) {
      const { error } = await admin.storage.from(QUARANTINE_BUCKET).remove([quarantinePath]);
      if (error) console.error("works_photo_quarantine_cleanup_failed", { failed: true });
    }
    return response({ error: "Não foi possível carregar a fotografia." }, 500);
  }
});
