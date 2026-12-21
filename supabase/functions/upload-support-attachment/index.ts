import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";
import { scanWithAntimalware } from "../_shared/antimalware.ts";

const corsHeaders={ "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS" };
const QUARANTINE_BUCKET="fkt-vault-quarantine",FINAL_BUCKET="fkt-support-attachments",MAX_SIZE=10*1024*1024;
type AdminClient=ReturnType<typeof createClient>;
function response(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});}
function isUuid(v:string){return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);}
function safeName(v:string){return v.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,100)||"anexo";}
function detectMime(b:Uint8Array,n:string):string|null{
 const ext=n.toLowerCase().split(".").pop()??"";
 if(ext==="pdf"&&b.length>=12&&new TextDecoder().decode(b.subarray(0,5))==="%PDF-"&&new TextDecoder().decode(b.subarray(Math.max(0,b.length-2048))).includes("%%EOF"))return "application/pdf";
 if((ext==="jpg"||ext==="jpeg")&&b.length>=4&&b[0]===255&&b[1]===216&&b[2]===255&&b.at(-2)===255&&b.at(-1)===217)return "image/jpeg";
 if(ext==="png"&&b.length>=45&&b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(12,false)===0x49484452&&new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(b.length-8,false)===0x49454e44)return "image/png";
 if(ext==="webp"&&b.length>=16&&new TextDecoder().decode(b.subarray(0,4))==="RIFF"&&new TextDecoder().decode(b.subarray(8,12))==="WEBP")return "image/webp";
 if(ext==="txt"){try{const text=new TextDecoder("utf-8",{fatal:true}).decode(b);if(!text.includes("\u0000"))return "text/plain";}catch{}}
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
 let admin:AdminClient|null=null,quarantinePath:string|null=null,quarantineCreated=false;
 try{
  const authorization=req.headers.get("Authorization");if(!authorization?.startsWith("Bearer "))return response({error:"Sessão inválida."},401);
  const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const gatewayUrl=Deno.env.get("FKT_SCANNER_GATEWAY_URL")??"",accessClientId=Deno.env.get("FKT_SCANNER_GATEWAY_ACCESS_CLIENT_ID")??"",accessClientSecret=Deno.env.get("FKT_SCANNER_GATEWAY_ACCESS_CLIENT_SECRET")??Deno.env.get("FKT_SCANNER_GATEWAY_HMAC_SECRET")??"";
  if(!url||!anon||!service)throw new Error("Supabase configuration missing");
  if(!gatewayUrl||!accessClientId||!accessClientSecret)return response({error:"Serviço de análise de segurança indisponível."},503);
  const user=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:authorization}}});
  const {data:authData,error:authError}=await user.auth.getUser(authorization.slice(7));
  if(authError||!authData.user)return response({error:"Sessão inválida ou expirada."},401);
  if(!await hasFktAccountAccess(()=>user.rpc("fkt_account_access_status")))return response({error:"A conta não está autorizada."},403);
  const contentType=req.headers.get("content-type")??"";
  if(!contentType.toLowerCase().startsWith("multipart/form-data;"))return response({error:"Pedido multipart obrigatório."},415);
  const length=req.headers.get("content-length");if(length!==null&&(!Number.isSafeInteger(Number(length))||Number(length)>MAX_SIZE+128*1024))return response({error:"Ficheiro superior a 10 MiB."},413);
  let raw:Uint8Array;try{raw=await readLimited(req);}catch(e){if(e instanceof RangeError)return response({error:"Ficheiro superior a 10 MiB."},413);throw e;}
  const headers=new Headers(req.headers);headers.delete("content-length");const body=new ArrayBuffer(raw.byteLength);new Uint8Array(body).set(raw);
  const form=await new Request(req.url,{method:"POST",headers,body}).formData();
  if([...form.keys()].some(k=>!["ticket_id","file"].includes(k))||form.getAll("ticket_id").length!==1||form.getAll("file").length!==1)return response({error:"Campos inválidos."},400);
  const ticketId=form.get("ticket_id"),file=form.get("file");
  if(typeof ticketId!=="string"||!isUuid(ticketId)||!(file instanceof File))return response({error:"Anexo inválido."},400);
  if(file.size<1||file.size>MAX_SIZE||file.name.length<1||file.name.length>180)return response({error:"Ficheiro inválido ou superior a 10 MiB."},413);
  admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:ticket,error:ticketError}=await admin.from("fkt_support_tickets").select("id,created_by").eq("id",ticketId).maybeSingle();
  if(ticketError)throw ticketError;
  if(!ticket||ticket.created_by!==authData.user.id)return response({error:"Pedido de suporte não encontrado ou sem autorização."},403);
  const bytes=new Uint8Array(await file.arrayBuffer()),mime=detectMime(bytes,file.name);
  if(!mime||mime!==file.type)return response({error:"O conteúdo não corresponde a PDF, JPEG, PNG, WebP ou texto válido."},415);
  const quarantineName=safeName(file.name),storageName=crypto.randomUUID()+"-"+quarantineName;
  quarantinePath=authData.user.id+"/"+ticketId+"/"+storageName;
  const {error:uploadError}=await admin.storage.from(QUARANTINE_BUCKET).upload(quarantinePath,bytes,{contentType:mime,upsert:false});
  if(uploadError)throw uploadError;quarantineCreated=true;
  const scan=await scanWithAntimalware(bytes,mime,{gatewayUrl,accessClientId,accessClientSecret});
  if(scan.status!=="clean"){
   await admin.storage.from(QUARANTINE_BUCKET).remove([quarantinePath]);
   return response({error:"O anexo foi bloqueado pela análise de segurança."},422);
  }
  const {error:promoteError}=await admin.storage.from(FINAL_BUCKET).upload(quarantinePath,bytes,{contentType:mime,upsert:false});
  if(promoteError)throw promoteError;
  const {error:recordError}=await admin.from("fkt_support_attachments").insert({
   ticket_id:ticketId,uploaded_by:authData.user.id,file_name:file.name,storage_path:quarantinePath,content_type:mime,file_size:bytes.byteLength,security_status:'clean',
   checksum_sha256:scan.sha256,scan_sha256:scan.sha256,scan_engine:scan.engine,scan_engine_version:scan.engine_version,
   scan_signature_version:scan.signature_version,scanned_at:new Date().toISOString()
  });
  if(recordError){await admin.storage.from(FINAL_BUCKET).remove([quarantinePath]);throw recordError;}
  const {error:cleanupError}=await admin.storage.from(QUARANTINE_BUCKET).remove([quarantinePath]);
  if(cleanupError)console.error("support_quarantine_cleanup_failed");
  return response({security_status:"clean"});
 }catch(error){
  console.error("support_attachment_upload_failed");
  if(admin&&quarantinePath&&quarantineCreated)await admin.storage.from(QUARANTINE_BUCKET).remove([quarantinePath]);
  return response({error:"Não foi possível carregar o anexo."},500);
 }
});
