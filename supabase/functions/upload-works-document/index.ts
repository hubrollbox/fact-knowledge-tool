import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";
import { scanWithAntimalware } from "../_shared/antimalware.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const BUCKET = "obras-documentos";
const QUARANTINE_BUCKET = "fkt-vault-quarantine";
const MAX_SIZE = 25 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 5000;
const MAX_UNCOMPRESSED_SIZE = 100 * 1024 * 1024;
type DetectedFile = { mime: string; extension: string };

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function safeStorageName(name: string): string {
  const normalized = name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  return normalized || "ficheiro";
}

function hasBytes(bytes: Uint8Array, signature: number[]): boolean {
  return signature.every((value, index) => bytes[index] === value);
}

async function readRequestBodyLimited(req: Request, maxBytes: number): Promise<Uint8Array> {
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
        await reader.cancel("Request body exceeds upload limit");
        throw new RangeError("REQUEST_BODY_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function zipEntries(bytes: Uint8Array): Set<string> | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minOffset = Math.max(0, bytes.length - 65_557);
  let endOffset = -1;

  for (let offset = bytes.length - 22; offset >= minOffset; offset--) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      const commentLength = view.getUint16(offset + 20, true);
      if (offset + 22 + commentLength === bytes.length) {
        endOffset = offset;
        break;
      }
    }
  }
  if (endOffset < 0) return null;

  const disk = view.getUint16(endOffset + 4, true);
  const centralDisk = view.getUint16(endOffset + 6, true);
  const entriesOnDisk = view.getUint16(endOffset + 8, true);
  const entryCount = view.getUint16(endOffset + 10, true);
  const centralSize = view.getUint32(endOffset + 12, true);
  const centralOffset = view.getUint32(endOffset + 16, true);
  if (disk !== 0 || centralDisk !== 0 || entriesOnDisk !== entryCount) return null;
  if (entryCount < 1 || entryCount > MAX_ZIP_ENTRIES) return null;
  if (centralOffset + centralSize > endOffset) return null;
  if (centralOffset === 0xffffffff || centralSize === 0xffffffff) return null;

  const names = new Set<string>();
  let cursor = centralOffset;
  let totalUncompressed = 0;

  for (let index = 0; index < entryCount; index++) {
    if (cursor + 46 > centralOffset + centralSize || view.getUint32(cursor, true) !== 0x02014b50) return null;
    const flags = view.getUint16(cursor + 8, true);
    const compressionMethod = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const recordEnd = cursor + 46 + nameLength + extraLength + commentLength;

    if ((flags & 0x0001) !== 0 || recordEnd > centralOffset + centralSize) return null;
    if (![0, 8].includes(compressionMethod)) return null;
    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) return null;
    if (localOffset + 30 > centralOffset || view.getUint32(localOffset, true) !== 0x04034b50) return null;

    let name: string;
    try {
      name = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    } catch {
      return null;
    }
    if (!name || name.startsWith("/") || name.includes("\\") || name.split("/").includes("..") || names.has(name)) return null;

    const localFlags = view.getUint16(localOffset + 6, true);
    const localMethod = view.getUint16(localOffset + 8, true);
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const localNameStart = localOffset + 30;
    const localDataStart = localNameStart + localNameLength + localExtraLength;
    let localName: string;
    try {
      localName = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(localNameStart, localNameStart + localNameLength));
    } catch {
      return null;
    }
    if (localFlags !== flags || localMethod !== compressionMethod || localName !== name) return null;
    if (localDataStart + compressedSize > centralOffset) return null;

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_UNCOMPRESSED_SIZE) return null;
    if (compressedSize > 0 && uncompressedSize / compressedSize > 100) return null;

    names.add(name);
    cursor = recordEnd;
  }

  if (cursor !== centralOffset + centralSize) return null;
  return names;
}

function detectFile(bytes: Uint8Array, originalName: string): DetectedFile | null {
  const extension = originalName.toLowerCase().split(".").pop() ?? "";

  if (extension === "pdf" && hasBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    const tail = new TextDecoder().decode(bytes.subarray(Math.max(0, bytes.length - 2048)));
    return tail.includes("%%EOF") ? { mime: "application/pdf", extension: "pdf" } : null;
  }

  if (
    (extension === "jpg" || extension === "jpeg") &&
    bytes.length >= 4 &&
    hasBytes(bytes, [0xff, 0xd8, 0xff]) &&
    bytes[bytes.length - 2] === 0xff &&
    bytes[bytes.length - 1] === 0xd9
  ) {
    return { mime: "image/jpeg", extension: "jpg" };
  }

  if (extension === "png" && hasBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    if (bytes.length < 45) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(12, false) !== 0x49484452) return null;
    if (view.getUint32(bytes.length - 8, false) !== 0x49454e44) return null;
    if (view.getUint32(bytes.length - 12, false) !== 0) return null;
    return { mime: "image/png", extension: "png" };
  }

  if (["docx", "xlsx", "pptx"].includes(extension) && hasBytes(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    const entries = zipEntries(bytes);
    if (!entries || !entries.has("[Content_Types].xml")) return null;
    if ([...entries].some((name) => /(^|\/)vbaProject\.bin$/i.test(name))) return null;

    if (extension === "docx" && entries.has("word/document.xml")) {
      return { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", extension };
    }
    if (extension === "xlsx" && entries.has("xl/workbook.xml")) {
      return { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", extension };
    }
    if (extension === "pptx" && entries.has("ppt/presentation.xml")) {
      return { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", extension };
    }
    return null;
  }

  if (extension === "txt") {
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (text.includes("\u0000")) return null;
      return { mime: "text/plain", extension: "txt" };
    } catch {
      return null;
    }
  }

  return null;
}


Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405);
  let quarantinePath: string | null = null;
  let registered = false;
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return response({ error: "Sessão inválida." }, 401);
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) throw new Error("Configuração Supabase incompleta.");
    const userClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: authorization } } });
    const token = authorization.slice("Bearer ".length);
    const { data: userData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !userData.user) return response({ error: "Sessão inválida ou expirada." }, 401);
    if (!await hasFktAccountAccess(() => userClient.rpc("fkt_account_access_status"))) return response({ error: "A conta não está autorizada a utilizar o FKT." }, 403);
    const actorId = userData.user.id;
    const scannerGatewayUrl = Deno.env.get("FKT_SCANNER_GATEWAY_URL") ?? "";
    const scannerAccessClientId = Deno.env.get("FKT_SCANNER_GATEWAY_ACCESS_CLIENT_ID") ?? "";
    const scannerAccessClientSecret = Deno.env.get("FKT_SCANNER_GATEWAY_ACCESS_CLIENT_SECRET") ?? "";
    if (!scannerGatewayUrl || !scannerAccessClientId || !scannerAccessClientSecret) return response({ error: "O serviço de análise de segurança não está configurado." }, 503);
    if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("multipart/form-data;")) return response({ error: "O pedido tem de usar multipart/form-data." }, 415);
    if ((req.headers.get("content-encoding") ?? "identity").toLowerCase() !== "identity") return response({ error: "Pedidos com conteúdo comprimido não são aceites." }, 415);
    const requestBody = await readRequestBodyLimited(req, MAX_SIZE + 256 * 1024);
    const headers = new Headers(req.headers);
    headers.delete("content-length");
    const body = new ArrayBuffer(requestBody.byteLength);
    new Uint8Array(body).set(requestBody);
    const form = await new Request(req.url, { method: "POST", headers, body }).formData();
    const allowed = new Set(["obra_id","existing_document_id","titulo","categoria","entidade_origem","identificador","codigo_desenho","data_documento","notas","revisao","visita_id","ocorrencia_id","file"]);
    if ([...form.keys()].some((key) => !allowed.has(key)) || form.getAll("file").length !== 1) return response({ error: "O pedido contém campos inválidos." }, 400);
    const file = form.get("file");
    const obraId = form.get("obra_id");
    const title = form.get("titulo");
    const category = form.get("categoria") || "outro";
    if (!(file instanceof File) || typeof obraId !== "string" || !isUuid(obraId) || typeof title !== "string" || !title.trim() || title.length > 240) return response({ error: "Dados do documento inválidos." }, 400);
    if (file.size < 1 || file.size > MAX_SIZE || !file.name || file.name.length > 255) return response({ error: "O ficheiro tem de ter conteúdo e não pode exceder 25 MB." }, 413);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = detectFile(bytes, file.name);
    if (!detected) return response({ error: "O conteúdo do ficheiro não corresponde a um formato permitido." }, 415);
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: obra, error: obraError } = await admin.from("obras").select("id,workspace_id").eq("id", obraId).maybeSingle();
    if (obraError) throw obraError;
    if (!obra) return response({ error: "Obra não encontrada." }, 404);
    const existingDocumentId = form.get("existing_document_id");
    if (existingDocumentId !== null && (typeof existingDocumentId !== "string" || !isUuid(existingDocumentId))) return response({ error: "Documento de destino inválido." }, 400);
    if (typeof existingDocumentId === "string") {
      const { data: existingDoc, error: existingDocError } = await admin.from("obras_documentos").select("id").eq("id", existingDocumentId).eq("workspace_id", obra.workspace_id).eq("obra_id", obra.id).maybeSingle();
      if (existingDocError) throw existingDocError;
      if (!existingDoc) return response({ error: "Documento de destino não encontrado nesta obra." }, 404);
    }
    const { data: canUpload, error: authorizationError } = await userClient.rpc("fkt_vault_can_upload_works_document", {
      _obra_id: obra.id,
      _existing_document_id: typeof existingDocumentId === "string" ? existingDocumentId : null,
    });
    if (authorizationError) throw authorizationError;
    if (canUpload !== true) return response({ error: "Sem autorização para arquivar documentos nesta obra." }, 403);
    const documentId = typeof existingDocumentId === "string" ? existingDocumentId : crypto.randomUUID();
    const versionId = crypto.randomUUID();
    const storagePath = `${obra.workspace_id}/${obra.id}/${documentId}/${versionId}/${safeStorageName(file.name)}`;
    const checksumSha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (v) => v.toString(16).padStart(2, "0")).join("");
    const { error: quarantineError } = await admin.storage.from(QUARANTINE_BUCKET).upload(storagePath, bytes, { contentType: detected.mime, upsert: false });
    if (quarantineError) throw quarantineError;
    quarantinePath = storagePath;
    const { error: registerError } = await admin.rpc("fkt_vault_register_works_document_quarantine_upload", {
      _actor_id: actorId, _document_id: documentId, _version_id: versionId, _workspace_id: obra.workspace_id, _obra_id: obra.id,
      _storage_path: storagePath, _original_name: file.name, _title: title.trim(), _category: String(category),
      _entity_origin: form.get("entidade_origem"), _identifier: form.get("identificador"), _drawing_code: form.get("codigo_desenho"),
      _document_date: form.get("data_documento") || null, _notes: form.get("notas"), _revision: form.get("revisao"),
      _visit_id: form.get("visita_id") || null, _occurrence_id: form.get("ocorrencia_id") || null,
      _mime_type: detected.mime, _byte_size: bytes.byteLength, _checksum_sha256: checksumSha256,
      _existing_document_id: typeof existingDocumentId === "string" ? existingDocumentId : null,
    });
    if (registerError) throw registerError;
    registered = true;
    const { error: startError } = await admin.rpc("fkt_vault_start_document_scan", { _version_id: versionId });
    if (startError) throw startError;
    let scanResult;
    try {
      scanResult = await scanWithAntimalware(bytes, detected.mime, { gatewayUrl: scannerGatewayUrl, accessClientId: scannerAccessClientId, accessClientSecret: scannerAccessClientSecret });
    } catch (error) {
      const { error: failError } = await admin.rpc("fkt_vault_fail_document_scan", { _version_id: versionId });
      if (failError) console.error("works_document_scan_failure_state_update_failed", { code: failError.code ?? "unknown" });
      throw error;
    }
    if (scanResult.status !== "clean") {
      const { error: finishError } = await admin.rpc("fkt_vault_finish_document_scan", {
        _version_id: versionId, _status: scanResult.status, _scan_sha256: scanResult.sha256,
        _detected_mime_type: detected.mime, _engine: scanResult.engine, _engine_version: scanResult.engine_version,
        _signature_version: scanResult.signature_version, _promoted_storage_bucket: QUARANTINE_BUCKET, _promoted_storage_path: storagePath,
      });
      if (finishError) throw finishError;
      return response({ error: scanResult.status === "infected" ? "O ficheiro foi bloqueado pela análise de segurança." : "O ficheiro não pôde ser aprovado pela análise de segurança." }, 422);
    }
    const { error: promoteError } = await admin.storage.from(BUCKET).upload(storagePath, bytes, { contentType: detected.mime, upsert: false });
    if (promoteError) {
      const { error: failError } = await admin.rpc("fkt_vault_fail_document_scan", { _version_id: versionId });
      if (failError) console.error("works_document_promotion_failure_state_update_failed", { code: failError.code ?? "unknown" });
      throw promoteError;
    }
    const { data: createdId, error: finishError } = await admin.rpc("fkt_vault_finish_works_document_scan", {
      _version_id: versionId, _actor_id: actorId, _scan_sha256: scanResult.sha256, _detected_mime_type: detected.mime,
      _engine: scanResult.engine, _engine_version: scanResult.engine_version, _signature_version: scanResult.signature_version,
      _promoted_storage_path: storagePath,
    });
    if (finishError) throw finishError;
    const { error: cleanupError } = await admin.storage.from(QUARANTINE_BUCKET).remove([storagePath]);
    if (cleanupError) console.error("works_document_quarantine_cleanup_failed", { failed: true });
    quarantinePath = null;
    return response({ id: createdId, version_id: versionId, security_status: "clean" });
  } catch (error) {
    if (quarantinePath && !registered) {
      const url = Deno.env.get("SUPABASE_URL");
      const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (url && key) {
        const cleanup = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
        const { error: cleanupError } = await cleanup.storage.from(QUARANTINE_BUCKET).remove([quarantinePath]);
        if (cleanupError) console.error("works_document_quarantine_cleanup_failed", { failed: true });
      }
    }
    console.error("upload-works-document failed", error);
    return response({ error: "Não foi possível arquivar o documento." }, 500);
  }
});
