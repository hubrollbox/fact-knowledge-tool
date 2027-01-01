import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages } from '@/lib/fetchAllPages';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Treatment={id:string;reference:string;name:string;description:string|null;organisation_role:string;purposes:string[];data_subject_categories:string[];personal_data_categories:string[];recipient_categories:string[];third_country_transfers:boolean;transfer_destinations:string[];retention_period:string|null;status:string;updated_at:string};
type Profile={legal_name:string;trading_name:string|null;country_code:string;tax_id:string|null;registered_address:string|null};
type Row={id:string;reference:string;name:string;role:string;status:string;updated:string;description:string;purposes:string;subjects:string;data:string;recipients:string;transfers:string;retention:string};
const csvCell=(v:unknown)=>{const s=v==null?'':Array.isArray(v)?v.join(', '):String(v);return '"'+(/^[\s\u0000-\u001F]*[=+@-]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';};
const dateLabel=(v:string)=>v?new Date(v).toLocaleDateString('pt-PT'):'';
export function ComplianceReportsQuery(){
 const {workspace,activeModules}=useModuloActivo();
 const [status,setStatus]=useState('all'),[role,setRole]=useState('all'),[search,setSearch]=useState('');
 const query=useQuery({queryKey:['reports-compliance-query',workspace?.id],enabled:!!workspace?.id&&activeModules.includes('compliance'),queryFn:async()=>{
  const db=supabase as any;
  const [profileResult,treatments]=await Promise.all([
   db.from('compliance_profiles').select('legal_name,trading_name,country_code,tax_id,registered_address').eq('workspace_id',workspace!.id).maybeSingle(),
   fetchAllPages<Treatment>((from,to)=>db.from('compliance_treatments').select('id,reference,name,description,organisation_role,purposes,data_subject_categories,personal_data_categories,recipient_categories,third_country_transfers,transfer_destinations,retention_period,status,updated_at').eq('workspace_id',workspace!.id).order('updated_at',{ascending:false}).range(from,to)),
  ]);
  if(profileResult.error)throw profileResult.error;
  return {profile:profileResult.data as Profile|null,treatments};
 }});
 const rows=useMemo<Row[]>(()=> (query.data?.treatments??[]).map(t=>({id:t.id,reference:t.reference,name:t.name,role:t.organisation_role,status:t.status,updated:t.updated_at,description:t.description??'',purposes:(t.purposes??[]).join('; '),subjects:(t.data_subject_categories??[]).join('; '),data:(t.personal_data_categories??[]).join('; '),recipients:(t.recipient_categories??[]).join('; '),transfers:t.third_country_transfers?'Sim — '+(t.transfer_destinations??[]).join('; '):'Não',retention:t.retention_period??''})).filter(r=>(status==='all'||r.status===status)&&(role==='all'||r.role===role)&&(!search.trim()||[r.reference,r.name,r.description,r.purposes,r.subjects,r.data,r.recipients,r.transfers].some(v=>v.toLocaleLowerCase('pt-PT').includes(search.trim().toLocaleLowerCase('pt-PT'))))),[query.data,status,role,search]);
 const headers=['Referência','Actividade','Papel','Estado','Actualizado em','Descrição','Finalidades','Titulares','Dados pessoais','Destinatários','Transferências','Conservação'];
 const exportCsv=()=>{const csv=[headers,...rows.map(r=>[r.reference,r.name,r.role,r.status,dateLabel(r.updated),r.description,r.purposes,r.subjects,r.data,r.recipients,r.transfers,r.retention])].map(line=>line.map(csvCell).join(';')).join('\r\n');const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='fkt-conformidade-consultas-'+new Date().toISOString().slice(0,10)+'.csv';a.click();URL.revokeObjectURL(url);};
 if(!activeModules.includes('compliance'))return null;
 return <Card><style>{`@media print{.compliance-query-no-print{display:none!important}.compliance-query-table{overflow:visible!important}.compliance-query-table table{min-width:0!important;width:100%!important}.compliance-query-table th,.compliance-query-table td{padding:4pt!important;font-size:8pt!important}}`}</style>
 <CardHeader><CardTitle>Conformidade — consultas operacionais</CardTitle><CardDescription>Registo das actividades de tratamento e perfil organizacional da organização.</CardDescription></CardHeader>
 <CardContent className="space-y-4">
 {query.isLoading?<p className="text-sm text-muted-foreground">A carregar registos…</p>:query.isError?<p role="alert" className="text-sm text-destructive">Não foi possível carregar os registos de Conformidade. Confirme a instalação da estrutura de dados e as permissões.</p>:<>
 {query.data.profile&&<div className="rounded-md border p-3 text-sm"><p className="font-medium">{query.data.profile.trading_name||query.data.profile.legal_name}</p><p className="text-muted-foreground">{[query.data.profile.tax_id,query.data.profile.registered_address,query.data.profile.country_code].filter(Boolean).join(' · ')}</p></div>}
 <div className="compliance-query-no-print grid gap-3 md:grid-cols-3">
 <div className="space-y-2"><Label>Estado</Label><Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="draft">Rascunho</SelectItem><SelectItem value="active">Activo</SelectItem><SelectItem value="archived">Arquivado</SelectItem></SelectContent></Select></div>
 <div className="space-y-2"><Label>Papel</Label><Select value={role} onValueChange={setRole}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="controller">Responsável pelo tratamento</SelectItem><SelectItem value="processor">Subcontratante</SelectItem></SelectContent></Select></div>
 <div className="space-y-2"><Label>Pesquisar</Label><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Referência, actividade, finalidade…"/></div>
 </div>
 <div className="flex items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{rows.length} actividades de tratamento</p><div className="compliance-query-no-print flex gap-2"><Button variant="outline" size="sm" onClick={()=>window.print()} disabled={!rows.length}><Printer className="mr-2 h-4 w-4"/>Imprimir</Button><Button variant="outline" size="sm" onClick={exportCsv} disabled={!rows.length}><Download className="mr-2 h-4 w-4"/>CSV</Button></div></div>
 {rows.length===0?<p className="py-6 text-center text-sm text-muted-foreground">Não existem registos para os filtros seleccionados.</p>:<div className="compliance-query-table overflow-x-auto"><table className="w-full min-w-[1000px] text-sm"><thead><tr className="border-b text-left">{headers.map(h=><th key={h} className="px-3 py-3 font-medium text-muted-foreground">{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-b last:border-0"><td className="px-3 py-3">{r.reference}</td><td className="px-3 py-3">{r.name}</td><td className="px-3 py-3">{r.role==='controller'?'Responsável pelo tratamento':'Subcontratante'}</td><td className="px-3 py-3">{r.status}</td><td className="px-3 py-3">{dateLabel(r.updated)}</td><td className="px-3 py-3">{r.description||'—'}</td><td className="px-3 py-3">{r.purposes||'—'}</td><td className="px-3 py-3">{r.subjects||'—'}</td><td className="px-3 py-3">{r.data||'—'}</td><td className="px-3 py-3">{r.recipients||'—'}</td><td className="px-3 py-3">{r.transfers}</td><td className="px-3 py-3">{r.retention||'—'}</td></tr>)}</tbody></table></div>}
 </>}
 </CardContent></Card>;
}
