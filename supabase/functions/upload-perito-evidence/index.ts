import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";
import { scanWithAntimalware } from "../_shared/antimalware.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const QUARANTINE_BUCKET = "fkt-vault-quarantine";
const FINAL_BUCKET = "fkt-perito-evidence";
const MAX_SIZE = 10 * 1024 * 1024;
type AdminClient = ReturnType<typeof createClient>;
type RpcError = { message: string; code?: string };
type RpcResult<T> = { data: T | null; error: RpcError | null };
function callRpc<T>(client: AdminClient, name: string, args: Record<string, unknown>): Promise<RpcResult<T>> {
  const invoke = client.rpc as unknown as (rpcName: string, rpcArgs: Record<string, unknown>) => Promise<RpcResult<T>>;
  return invoke(name,args);
}
function response(body: unknown,status=200) {
  return new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});
}
function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
function safeName(name: string) { return name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,100)||"evidencia"; }
function detectMime(bytes: Uint8Array,name: string): string|null {
  const ext=name.toLowerCase().split(".").pop()??"";
  if ((ext==="jpg"||ext==="jpeg")&&bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217) return "image/jpeg";
  if (ext==="png"&&bytes.length>=45&&bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71&&
    new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(12,false)===0x49484452&&
    new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(bytes.length-8,false)===0x49454e44) return "image/png";
  if (ext==="webp"&&bytes.length>=16&&new TextDecoder().decode(bytes.subarray(0,4))==="RIFF"&&new TextDecoder().decode(bytes.subarray(8,12))==="WEBP") return "image/webp";
  if (ext==="pdf"&&bytes.length>=12&&new TextDecoder().decode(bytes.subarray(0,5))==="%PDF-"&&
    new TextDecoder().decode(bytes.subarray(Math.max(0,bytes.length-2048))).includes("%%EOF")) return "application/pdf";
  return null;
}
async function readLimited(req: Request): Promise<Uint8Array> {
  if (!req.body) return new Uint8Array();
  const reader=req.body.getReader(); const chunks:Uint8Array[]=[]; let total=0;
  try { while(true) { const {done,value}=await reader.read(); if(done) break; total+=value.byteLength;
    if(total>MAX_SIZE+128*1024){await reader.cancel("Upload exceeds limit");throw new RangeError("TOO_LARGE");} chunks.push(value); } }
  finally { reader.releaseLock(); }
  const bytes=new Uint8Array(total); let offset=0; for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;} return bytes;
}
async function objectMatches(client: AdminClient,bucket:string,path:string,checksum:string) {
  const {data,error}=await client.storage.from(bucket).download(path); if(error||!data) return false;
  const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",await data.arrayBuffer()));
  return Array.from(digest,v=>v.toString(16).padStart(2,"0")).join("")===checksum;
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:corsHeaders});
  if(req.method!=="POST") return response({error:"Método não permitido."},405);
  let admin:AdminClient|null=null; let quarantinePath:string|null=null; let quarantineCreated=false;
  let versionId:string|null=null; let registered=false;
  try {
    const authorization=req.headers.get("Authorization");
    if(!authorization?.startsWith("Bearer ")) return response({error:"Sessão inválida."},401);
    const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const gatewayUrl=Deno.env.get("FKT_SCANNER_GATEWAY_URL")??"",accessClientId=Deno.env.get("FKT_SCANNER_GATEWAY_ACCESS_CLIENT_ID")??"",accessClientSecret=Deno.env.get("FKT_SCANNER_GATEWAY_ACCESS_CLIENT_SECRET")??"";
    if(!url||!anon||!service) throw new Error("Supabase configuration missing");
    if(!gatewayUrl||!accessClientId||!accessClientSecret) return response({error:"Serviço de análise de segurança indisponível."},503);
    const user=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:authorization}}});
    const {data:authData,error:authError}=await user.auth.getUser(authorization.slice(7));
    if(authError||!authData.user) return response({error:"Sessão inválida ou expirada."},401);
    if(!await hasFktAccountAccess(()=>user.rpc("fkt_account_access_status"))) return response({error:"A conta não está autorizada."},403);
    const type=req.headers.get("content-type")??"";
    if(!type.toLowerCase().startsWith("multipart/form-data;")) return response({error:"Pedido multipart obrigatório."},415);
    const length=req.headers.get("content-length");
    if(length!==null&&(!Number.isSafeInteger(Number(length))||Number(length)>MAX_SIZE+128*1024)) return response({error:"Ficheiro superior a 10 MiB."},413);
    let raw:Uint8Array; try{raw=await readLimited(req);}catch(error){if(error instanceof RangeError)return response({error:"Ficheiro superior a 10 MiB."},413);throw error;}
    const headers=new Headers(req.headers);headers.delete("content-length");const body=new ArrayBuffer(raw.byteLength);new Uint8Array(body).set(raw);
    const form=await new Request(req.url,{method:"POST",headers,body}).formData();
    if([...form.keys()].some(k=>!["workspace_id","observation_id","file","caption","captured_at"].includes(k))||
      form.getAll("workspace_id").length!==1||form.getAll("observation_id").length!==1||form.getAll("file").length!==1)
      return response({error:"Campos inválidos."},400);
    const workspaceId=form.get("workspace_id"),observationId=form.get("observation_id"),file=form.get("file");
    const caption=form.get("caption"),capturedAt=form.get("captured_at");
    if(typeof workspaceId!=="string"||!isUuid(workspaceId)||typeof observationId!=="string"||!isUuid(observationId)||
      !(file instanceof File)||(caption!==null&&typeof caption!=="string")||(capturedAt!==null&&typeof capturedAt!=="string"))
      return response({error:"Evidência inválida."},400);
    if(file.size<1||file.size>MAX_SIZE||file.name.length>255||(typeof caption==="string"&&caption.length>2000))
      return response({error:"Ficheiro inválido ou superior a 10 MiB."},413);
    const captured=capturedAt?new Date(capturedAt):null;if(captured&&Number.isNaN(captured.getTime()))return response({error:"Data de captura inválida."},400);
    const {data:canUpload,error:authorizationError}=await user.rpc("fkt_vault_can_upload_perito_evidence",{_workspace_id:workspaceId,_observation_id:observationId});
    if(authorizationError)throw authorizationError;
    if(canUpload!==true)return response({error:"Sem autorização para anexar evidência a esta observação."},403);
    admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
    const bytes=new Uint8Array(await file.arrayBuffer());const mime=detectMime(bytes,file.name);
    if(!mime||mime!==file.type)return response({error:"O conteúdo não corresponde a JPEG, PNG, WebP ou PDF válido."},415);
    const checksum=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
    const documentId=crypto.randomUUID();versionId=crypto.randomUUID();
    quarantinePath=`${workspaceId}/${observationId}/${crypto.randomUUID()}-${safeName(file.name)}`;
    const {error:uploadError}=await admin.storage.from(QUARANTINE_BUCKET).upload(quarantinePath,bytes,{contentType:mime,upsert:false});
    if(uploadError)throw uploadError;quarantineCreated=true;
    const {error:registerError}=await callRpc<void>(admin,"fkt_vault_register_perito_evidence_quarantine_upload",{
      _actor_id:authData.user.id,_document_id:documentId,_version_id:versionId,_workspace_id:workspaceId,
      _observation_id:observationId,_storage_path:quarantinePath,_original_name:file.name,_mime_type:mime,
      _byte_size:bytes.byteLength,_checksum_sha256:checksum,_caption:typeof caption==="string"?caption:null,
      _captured_at:captured?.toISOString()??null,
    });
    if(registerError)throw registerError;registered=true;
    const {error:startError}=await callRpc<void>(admin,"fkt_vault_start_document_scan",{_version_id:versionId});
    if(startError)throw startError;
    let scan:Awaited<ReturnType<typeof scanWithAntimalware>>;
    try{scan=await scanWithAntimalware(bytes,mime,{gatewayUrl,accessClientId,accessClientSecret});}
    catch(error){const {error:failError}=await callRpc<void>(admin,"fkt_vault_fail_document_scan",{_version_id:versionId});if(failError)console.error("perito_scan_failure_state_update_failed");throw error;}
    if(scan.status==="clean"){
      const {error:promoteError}=await admin.storage.from(FINAL_BUCKET).upload(quarantinePath,bytes,{contentType:mime,upsert:false});
      if(promoteError&&!/already exists|duplicate/i.test(promoteError.message))throw promoteError;
      if(promoteError&&!await objectMatches(admin,FINAL_BUCKET,quarantinePath,checksum))throw promoteError;
    }
    const {data:result,error:finishError}=await callRpc<string>(admin,"fkt_vault_finish_perito_evidence_scan",{
      _version_id:versionId,_actor_id:authData.user.id,_status:scan.status,_scan_sha256:scan.sha256,
      _detected_mime_type:scan.detected_type,_engine:scan.engine,_engine_version:scan.engine_version,
      _signature_version:scan.signature_version,_promoted_storage_path:scan.status==="clean"?quarantinePath:null,
    });
    if(finishError)throw finishError;
    if(scan.status!=="clean")return response({error:"A evidência foi bloqueada pela análise de segurança."},422);
    const {error:cleanupError}=await admin.storage.from(QUARANTINE_BUCKET).remove([quarantinePath]);
    if(cleanupError)console.error("perito_quarantine_cleanup_failed");
    return response({id:result,security_status:"clean"});
  }catch(error){
    console.error("perito_evidence_upload_failed");
    if(admin&&quarantinePath&&quarantineCreated&&!registered){const {error}=await admin.storage.from(QUARANTINE_BUCKET).remove([quarantinePath]);if(error)console.error("perito_quarantine_cleanup_failed");}
    if(admin&&versionId&&registered){const {error}=await callRpc<void>(admin,"fkt_vault_fail_document_scan",{_version_id:versionId});if(error&&error.code!=="23514")console.error("perito_scan_failure_state_update_failed");}
    return response({error:"Não foi possível carregar a evidência."},500);
  }
});
