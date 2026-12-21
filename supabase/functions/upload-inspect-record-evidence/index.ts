import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";
import { scanWithAntimalware } from "../_shared/antimalware.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type, x-inspect-record-kind, x-inspect-record-id",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const QUARANTINE_BUCKET = "fkt-vault-quarantine";
const FINAL_BUCKET = "inspect-evidencias";
const MAX_SIZE = 10 * 1024 * 1024;
type Kind = "monitoring" | "cleaning" | "receipt" | "receipt_item" | "audit";
type AdminClient = ReturnType<typeof createClient>;
type RpcError = { message: string; code?: string };
type RpcResult<T> = { data: T | null; error: RpcError | null };

function callRpc<T>(client: AdminClient, name: string, args: Record<string, unknown>): Promise<RpcResult<T>> {
  const invoke = client.rpc as unknown as (rpcName: string, rpcArgs: Record<string, unknown>) => Promise<RpcResult<T>>;
  return invoke(name, args);
}
function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
function safeName(name: string) {
  return name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || "evidencia";
}
function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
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
      hasBytes(bytes, [0xff, 0xd8, 0xff]) && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9) return "image/jpeg";
  if (ext === "png" && bytes.length >= 45 &&
      hasBytes(bytes, [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(12,false)===0x49484452 && view.getUint32(bytes.length-8,false)===0x49454e44 &&
        view.getUint32(bytes.length-12,false)===0) return "image/png";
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
        throw new RangeError("TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}
async function matchesChecksum(client: AdminClient, bucket: string, path: string, expected: string) {
  const { data, error } = await client.storage.from(bucket).download(path);
  if (error || !data) return false;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", await data.arrayBuffer()));
  return Array.from(digest, (v) => v.toString(16).padStart(2,"0")).join("") === expected;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Método não permitido." },405);
  let admin: AdminClient | null = null;
  let quarantinePath: string | null = null;
  let quarantineCreated = false;
  let registered = false;
  let versionId: string | null = null;
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return response({ error: "Sessão inválida." },401);
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const gatewayUrl = Deno.env.get("FKT_SCANNER_GATEWAY_URL") ?? "";
    const accessClientId = Deno.env.get("FKT_SCANNER_GATEWAY_ACCESS_CLIENT_ID") ?? "";\n    const accessClientSecret = Deno.env.get("FKT_SCANNER_GATEWAY_ACCESS_CLIENT_SECRET") ?? Deno.env.get("FKT_SCANNER_GATEWAY_HMAC_SECRET") ?? "";
    if (!supabaseUrl || !anonKey || !serviceKey) throw new Error("Supabase configuration missing");
    if (!gatewayUrl || !accessClientId || !accessClientSecret) {
      return response({ error: "O serviço de análise de segurança não está configurado." },503);
    }
    const userClient = createClient(supabaseUrl,anonKey,{
      auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:authorization}},
    });
    const token = authorization.slice("Bearer ".length);
    const { data:userData,error:authError } = await userClient.auth.getUser(token);
    if (authError || !userData.user) return response({ error:"Sessão inválida ou expirada." },401);
    if (!await hasFktAccountAccess(() => userClient.rpc("fkt_account_access_status"))) {
      return response({ error:"A conta não está autorizada a utilizar o FKT." },403);
    }
    const actorId = userData.user.id;
    const preflightKind = req.headers.get("x-inspect-record-kind");
    const preflightRecordId = req.headers.get("x-inspect-record-id");
    if (!["monitoring","cleaning","receipt","receipt_item","audit"].includes(preflightKind ?? "") ||
        !preflightRecordId || !isUuid(preflightRecordId)) {
      return response({ error:"Registo inválido ou sem autorização." },403);
    }
    const { data:canUpload,error:preflightError } = preflightKind === "audit"
      ? await userClient.rpc("inspect_can_upload_audit_evidence",{_audit_id:preflightRecordId})
      : await userClient.rpc("inspect_can_upload_record_evidence",{_record_kind:preflightKind,_record_id:preflightRecordId});
    if (preflightError) throw preflightError;
    if (canUpload !== true) return response({ error:"Registo inválido ou sem autorização." },403);

    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("multipart/form-data;")) return response({ error:"Pedido multipart/form-data obrigatório." },415);
    const length = req.headers.get("content-length");
    if (length !== null && (!Number.isSafeInteger(Number(length)) || Number(length)>MAX_SIZE+128*1024)) {
      return response({ error:"O ficheiro excede 10 MB." },413);
    }
    let raw: Uint8Array;
    try { raw = await readLimited(req); }
    catch (error) { if (error instanceof RangeError) return response({ error:"O ficheiro excede 10 MB." },413); throw error; }
    const headers = new Headers(req.headers);
    headers.delete("content-length");
    const body = new ArrayBuffer(raw.byteLength);
    new Uint8Array(body).set(raw);
    const form = await new Request(req.url,{method:"POST",headers,body}).formData();
    const entries = [...form.entries()];
    if (entries.length!==3 || form.getAll("record_kind").length!==1 ||
        form.getAll("record_id").length!==1 || form.getAll("file").length!==1 ||
        entries.some(([key])=>!["record_kind","record_id","file"].includes(key))) {
      return response({error:"Campos do pedido inválidos."},400);
    }
    const kind = form.get("record_kind");
    const recordId = form.get("record_id");
    const file = form.get("file");
    if (kind!==preflightKind || recordId!==preflightRecordId || !(file instanceof File)) {
      return response({error:"Registo ou ficheiro inválido."},400);
    }
    if (file.size<1 || file.size>MAX_SIZE || !file.name || file.name.length>255) {
      return response({error:"O ficheiro excede 10 MB ou é inválido."},413);
    }
    admin = createClient(supabaseUrl,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const table = kind==="audit" ? "inspect_audits" : kind==="monitoring" ? "inspect_monitoring_records" :
      kind==="cleaning" ? "inspect_cleaning_records" : kind==="receipt" ? "inspect_receipts" : "inspect_receipt_items";
    const { data:recordRaw,error:recordError } = await admin.from(table)
      .select("id,inspect_organisation_id,establishment_id").eq("id",recordId).maybeSingle();
    if (recordError) throw recordError;
    const record = recordRaw as { id: string; inspect_organisation_id: string; establishment_id: string } | null;
    if (!record) return response({error:"Registo não encontrado."},404);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const detectedMime = detectFile(bytes,file.name);
    if (!detectedMime || detectedMime!==file.type) return response({error:"O conteúdo não corresponde a PDF, JPEG ou PNG válido."},415);
    const checksum = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),
      (v)=>v.toString(16).padStart(2,"0")).join("");
    const documentId = crypto.randomUUID();
    versionId = crypto.randomUUID();
    quarantinePath = `${actorId}/${record.inspect_organisation_id}/${record.establishment_id}/${kind}/${recordId}/${crypto.randomUUID()}-${safeName(file.name)}`;
    const {error:uploadError} = await admin.storage.from(QUARANTINE_BUCKET).upload(quarantinePath,bytes,{contentType:detectedMime,upsert:false});
    if (uploadError) throw uploadError;
    quarantineCreated = true;
    const {data:evidenceId,error:registerError} = await callRpc<string>(admin,"fkt_vault_register_inspect_evidence_quarantine_upload",{
      _actor_id:actorId,_document_id:documentId,_version_id:versionId,_record_kind:kind,_record_id:recordId,
      _storage_path:quarantinePath,_original_name:file.name,_mime_type:detectedMime,
      _byte_size:bytes.byteLength,_checksum_sha256:checksum,
    });
    if (registerError) throw registerError;
    registered = true;
    const {error:startError} = await callRpc<void>(admin,"fkt_vault_start_document_scan",{_version_id:versionId});
    if (startError) throw startError;
    let scan: Awaited<ReturnType<typeof scanWithAntimalware>>;
    try { scan = await scanWithAntimalware(bytes,detectedMime,{gatewayUrl,accessClientId,accessClientSecret}); }
    catch (error) {
      const {error:failError} = await callRpc<void>(admin,"fkt_vault_fail_document_scan",{_version_id:versionId});
      if (failError) console.error("inspect_scan_failure_state_update_failed");
      throw error;
    }
    if (scan.status==="clean") {
      const {error:promoteError} = await admin.storage.from(FINAL_BUCKET).upload(quarantinePath,bytes,{contentType:detectedMime,upsert:false});
      if (promoteError) throw promoteError;
    }
    const {data:result,error:finishError} = await callRpc<string>(admin,"fkt_vault_finish_inspect_evidence_scan",{
      _version_id:versionId,_actor_id:actorId,_status:scan.status,_scan_sha256:scan.sha256,
      _detected_mime_type:scan.detected_type,_engine:scan.engine,_engine_version:scan.engine_version,
      _signature_version:scan.signature_version,_promoted_storage_path:scan.status==="clean"?quarantinePath:null,
    });
    if (finishError) throw finishError;
    if (scan.status!=="clean") return response({error:"A evidência foi bloqueada pela análise de segurança."},422);
    const {error:cleanupError} = await admin.storage.from(QUARANTINE_BUCKET).remove([quarantinePath]);
    if (cleanupError) console.error("inspect_quarantine_cleanup_failed");
    return response({id:result,security_status:"clean"});
  } catch (error) {
    console.error("inspect_evidence_upload_failed");
    if (admin && quarantinePath && quarantineCreated && !registered) {
      const {error} = await admin.storage.from(QUARANTINE_BUCKET).remove([quarantinePath]);
      if (error) console.error("inspect_quarantine_cleanup_failed");
    }
    if (admin && versionId && registered) {
      const {error} = await callRpc<void>(admin,"fkt_vault_fail_document_scan",{_version_id:versionId});
      if (error && error.code!=="23514") console.error("inspect_scan_failure_state_update_failed");
    }
    return response({error:"Não foi possível anexar a evidência."},500);
  }
});
