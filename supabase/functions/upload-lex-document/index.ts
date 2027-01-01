import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";
import { scanWithAntimalware } from "../_shared/antimalware.ts";

const corsHeaders = { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS" };
const QUARANTINE_BUCKET="fkt-vault-quarantine", FINAL_BUCKET="documentos", MAX_SIZE=20*1024*1024;
type AdminClient=ReturnType<typeof createClient>;
type RpcError={message:string;code?:string};
type RpcResult<T>={data:T|null;error:RpcError|null};
function callRpc<T>(client:AdminClient,name:string,args:Record<string,unknown>):Promise<RpcResult<T>> {
  const invoke=client.rpc as unknown as (rpcName:string,rpcArgs:Record<string,unknown>)=>Promise<RpcResult<T>>;
  return invoke(name,args);
}
function response(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});}
function isUuid(v:string){return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);}
function safeName(v:string){return v.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,100)||"documento";}
function detectMime(b:Uint8Array,n:string):string|null{
 const ext=n.toLowerCase().split(".").pop()??"";
 if(ext==="pdf"&&b.length>=12&&new TextDecoder().decode(b.subarray(0,5))==="%PDF-"&&new TextDecoder().decode(b.subarray(Math.max(0,b.length-2048))).includes("%%EOF"))return "application/pdf";
 if((ext==="jpg"||ext==="jpeg")&&b.length>=4&&b[0]===255&&b[1]===216&&b[2]===255&&b.at(-2)===255&&b.at(-1)===217)return "image/jpeg";
 if(ext==="png"&&b.length>=45&&b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(12,false)===0x49484452&&new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(b.length-8,false)===0x49454e44)return "image/png";
 return null;
}
async function readLimited(req:Request):Promise<Uint8Array>{
 if(!req.body)return new Uint8Array();const reader=req.body.getReader(),chunks:Uint8Array[]=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_SIZE+128*1024){await reader.cancel("Upload exceeds limit");throw new RangeError("TOO_LARGE");}chunks.push(value);}}finally{reader.releaseLock();}
 const out=new Uint8Array(total);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.byteLength;}return out;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return response({error:"Método não permitido."},405);
 let admin:AdminClient|null=null,quarantinePath:string|null=null,quarantineCreated=false,promotedCreated=false,registered=false,versionId:string|null=null;
 try{
  const authorization=req.headers.get("Authorization");
  if(!authorization?.startsWith("Bearer "))return response({error:"Sessão inválida."},401);
  const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const gatewayUrl=Deno.env.get("FKT_SCANNER_GATEWAY_URL")??"",accessClientId=Deno.env.get("FKT_SCANNER_GATEWAY_ACCESS_CLIENT_ID")??"",accessClientSecret=Deno.env.get("FKT_SCANNER_GATEWAY_ACCESS_CLIENT_SECRET")??"";
  if(!url||!anon||!service)throw new Error("Supabase configuration missing");
  if(!gatewayUrl||!accessClientId||!accessClientSecret)return response({error:"Serviço de análise de segurança indisponível."},503);
  const user=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:authorization}}});
  const {data:authData,error:authError}=await user.auth.getUser(authorization.slice(7));
  if(authError||!authData.user)return response({error:"Sessão inválida ou expirada."},401);
  if(!await hasFktAccountAccess(()=>user.rpc("fkt_account_access_status")))return response({error:"A conta não está autorizada."},403);
  const type=req.headers.get("content-type")??"";
  if(!type.toLowerCase().startsWith("multipart/form-data;"))return response({error:"Pedido multipart obrigatório."},415);
  const length=req.headers.get("content-length");if(length!==null&&(!Number.isSafeInteger(Number(length))||Number(length)>MAX_SIZE+128*1024))return response({error:"Ficheiro superior a 20 MiB."},413);
  let raw:Uint8Array;try{raw=await readLimited(req);}catch(e){if(e instanceof RangeError)return response({error:"Ficheiro superior a 20 MiB."},413);throw e;}
  const headers=new Headers(req.headers);headers.delete("content-length");const body=new ArrayBuffer(raw.byteLength);new Uint8Array(body).set(raw);
  const form=await new Request(req.url,{method:"POST",headers,body}).formData();
  const allowed=["workspace_id","process_id","file","nome","categoria","data_documento","notas"];
  if([...form.keys()].some(k=>!allowed.includes(k))||form.getAll("workspace_id").length!==1||form.getAll("process_id").length!==1||form.getAll("file").length!==1)return response({error:"Campos inválidos."},400);
  const workspaceId=form.get("workspace_id"),processId=form.get("process_id"),file=form.get("file");
  const nome=form.get("nome"),categoria=form.get("categoria"),date=form.get("data_documento"),notas=form.get("notas");
  const categories=["peticao","contestacao","replica","despacho","sentenca","acordao","correspondencia","prova","outro"];
  if(typeof workspaceId!=="string"||!isUuid(workspaceId)||typeof processId!=="string"||!isUuid(processId)||!(file instanceof File)||
   (nome!==null&&typeof nome!=="string")||(categoria!==null&&typeof categoria!=="string")||(date!==null&&typeof date!=="string")||(notas!==null&&typeof notas!=="string"))return response({error:"Documento inválido."},400);
  const docName=(typeof nome==="string"&&nome.trim()?nome.trim():file.name),docCategory=typeof categoria==="string"?categoria:"prova";
  if(file.size<1||file.size>MAX_SIZE||file.name.length>255||docName.length>255||!categories.includes(docCategory)||(typeof notas==="string"&&notas.length>10000))return response({error:"Ficheiro ou metadados inválidos."},413);
  const docDate=typeof date==="string"&&date?new Date(date):null;if(docDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(date as string)||Number.isNaN(docDate.getTime())))return response({error:"Data do documento inválida."},400);
  const {data:canUpload,error:authorizationError}=await user.rpc("fkt_vault_can_upload_lex_document",{_workspace_id:workspaceId,_process_id:processId});
  if(authorizationError)throw authorizationError;
  if(canUpload!==true)return response({error:"Sem autorização para anexar documentos a este processo."},403);
  admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const bytes=new Uint8Array(await file.arrayBuffer()),mime=detectMime(bytes,file.name);
  if(!mime||mime!==file.type)return response({error:"O conteúdo não corresponde a PDF, JPEG ou PNG válido."},415);
  const checksum=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
  const documentId=crypto.randomUUID();versionId=crypto.randomUUID();
  quarantinePath=`${authData.user.id}/${workspaceId}/${processId}/${crypto.randomUUID()}-${safeName(file.name)}`;
  const {error:uploadError}=await admin.storage.from(QUARANTINE_BUCKET).upload(quarantinePath,bytes,{contentType:mime,upsert:false});
  if(uploadError)throw uploadError;quarantineCreated=true;
  const {error:registerError}=await callRpc<void>(admin,"fkt_vault_register_lex_document_quarantine_upload",{
   _actor_id:authData.user.id,_document_id:documentId,_version_id:versionId,_workspace_id:workspaceId,_process_id:processId,
   _storage_path:quarantinePath,_original_name:file.name,_nome:docName,_categoria:docCategory,_data_documento:docDate?.toISOString().slice(0,10)??null,
   _notas:typeof notas==="string"&&notas?notas:null,_mime_type:mime,_byte_size:bytes.byteLength,_checksum_sha256:checksum
  });
  if(registerError)throw registerError;registered=true;
  const {error:startError}=await callRpc<void>(admin,"fkt_vault_start_document_scan",{_version_id:versionId});if(startError)throw startError;
  let scan:Awaited<ReturnType<typeof scanWithAntimalware>>;
  try{scan=await scanWithAntimalware(bytes,mime,{gatewayUrl,accessClientId,accessClientSecret});}
  catch(error){const {error:failError}=await callRpc<void>(admin,"fkt_vault_fail_document_scan",{_version_id:versionId});if(failError)console.error("lex_scan_failure_state_update_failed");throw error;}
  if(scan.status==="clean"){
   const {error:promoteError}=await admin.storage.from(FINAL_BUCKET).upload(quarantinePath,bytes,{contentType:mime,upsert:false});
   if(promoteError)throw promoteError;
   promotedCreated=true;
  }
  const {data:result,error:finishError}=await callRpc<string>(admin,"fkt_vault_finish_lex_document_scan",{
   _version_id:versionId,_actor_id:authData.user.id,_status:scan.status,_scan_sha256:scan.sha256,_detected_mime_type:scan.detected_type,
   _engine:scan.engine,_engine_version:scan.engine_version,_signature_version:scan.signature_version,_promoted_storage_path:scan.status==="clean"?quarantinePath:null
  });
  if(finishError)throw finishError;
  if(scan.status!=="clean")return response({error:"O documento foi bloqueado pela análise de segurança."},422);
  const {error:cleanupError}=await admin.storage.from(QUARANTINE_BUCKET).remove([quarantinePath]);if(cleanupError)console.error("lex_quarantine_cleanup_failed");
  return response({id:result,security_status:"clean"});
 }catch(error){
  console.error("lex_document_upload_failed");
  if(admin&&quarantinePath&&promotedCreated){const {error}=await admin.storage.from(FINAL_BUCKET).remove([quarantinePath]);if(error)console.error("lex_promoted_object_cleanup_failed");}
  if(admin&&quarantinePath&&quarantineCreated&&!registered){const {error}=await admin.storage.from(QUARANTINE_BUCKET).remove([quarantinePath]);if(error)console.error("lex_quarantine_cleanup_failed");}
  if(admin&&versionId&&registered){const {error}=await callRpc<void>(admin,"fkt_vault_fail_document_scan",{_version_id:versionId});if(error&&error.code!=="23514")console.error("lex_scan_failure_state_update_failed");}
  return response({error:"Não foi possível carregar o documento."},500);
 }
});
