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

type NC = { id:string; reference_code:string; title:string; description:string; status:string; severity_code:string|null; detected_at:string; due_at:string|null; closed_at:string|null; establishment_id:string };
type NCAction = { id:string; nonconformity_id:string; title:string; status:string; action_type:string; due_at:string|null; completed_at:string|null; responsible_user_id:string };
type Audit = { id:string; title:string; status:string; planned_at:string|null; started_at:string|null; completed_at:string|null; submitted_at:string|null; closed_at:string|null; establishment_id:string; scope_description:string|null };
type Establishment = { id:string; display_name:string; locality:string|null };

type Row = { id:string; type:string; establishment:string; reference:string; title:string; status:string; severity:string; date:string; due:string; detail:string };
const statusNames:Record<string,string> = {
 open:'Aberta', in_progress:'Em curso', under_review:'Em revisão', closed:'Encerrada', verified:'Verificada',
 planned:'Planeada', started:'Iniciada', completed:'Concluída', submitted:'Submetida', cancelled:'Cancelada',
 pending:'Pendente', assigned:'Atribuída', completed_action:'Concluída', overdue:'Em atraso',
};
const dateLabel=(v:string|null|undefined)=>v?new Date(v).toLocaleDateString('pt-PT'):'';
const csvCell=(v:unknown)=>{const s=v==null?'':String(v);return '"'+(/^[=+@-]/.test(s.trimStart())?"'"+s:s).replace(/"/g,'""')+'"';};

export function InspectReportsQuery() {
 const {workspace,activeModules}=useModuloActivo();
 const [kind,setKind]=useState('all');
 const [status,setStatus]=useState('all');
 const [severity,setSeverity]=useState('all');
 const [search,setSearch]=useState('');
 const [overdue,setOverdue]=useState(false);
 const query=useQuery({
  queryKey:['reports-inspect-query',workspace?.id],
  enabled:!!workspace?.id&&activeModules.includes('inspect'),
  queryFn:async()=>{
   const {data:org,error:orgError}=await supabase.from('inspect_organisations').select('id').eq('workspace_id',workspace!.id).maybeSingle();
   if(orgError) throw orgError;
   if(!org) return {ncs:[] as NC[],actions:[] as NCAction[],audits:[] as Audit[],establishments:[] as Establishment[]};
   const [ncs,actions,audits,establishments]=await Promise.all([
    fetchAllPages<NC>((from,to)=>supabase.from('inspect_nonconformities').select('id,reference_code,title,description,status,severity_code,detected_at,due_at,closed_at,establishment_id').eq('inspect_organisation_id',org.id).order('detected_at',{ascending:false}).range(from,to)),
    fetchAllPages<NCAction>((from,to)=>supabase.from('inspect_nonconformity_actions').select('id,nonconformity_id,title,status,action_type,due_at,completed_at,responsible_user_id').eq('inspect_organisation_id',org.id).order('created_at',{ascending:false}).range(from,to)),
    fetchAllPages<Audit>((from,to)=>supabase.from('inspect_audits').select('id,title,status,planned_at,started_at,completed_at,submitted_at,closed_at,establishment_id,scope_description').eq('inspect_organisation_id',org.id).order('created_at',{ascending:false}).range(from,to)),
    fetchAllPages<Establishment>((from,to)=>supabase.from('inspect_establishments').select('id,display_name,locality').eq('inspect_organisation_id',org.id).range(from,to)),
   ]);
   return {ncs,actions,audits,establishments};
  }
 });
 const rows=useMemo(()=>{
  if(!query.data)return [];
  const establishments=new Map(query.data.establishments.map(e=>[e.id,e]));
  const ncById=new Map(query.data.ncs.map(n=>[n.id,n]));
  const result:Row[]=[];
  if(kind==='all'||kind==='ncs') for(const n of query.data.ncs){
   const e=establishments.get(n.establishment_id);
   result.push({id:n.id,type:'Não conformidade',establishment:e?.display_name??'',reference:n.reference_code,title:n.title,status:n.status,severity:n.severity_code??'',date:n.detected_at,due:n.due_at??'',detail:n.description});
  }
  if(kind==='all'||kind==='actions') for(const a of query.data.actions){
   const n=ncById.get(a.nonconformity_id); if(!n)continue;
   const e=establishments.get(n.establishment_id);
   result.push({id:a.id,type:'Acção correctiva',establishment:e?.display_name??'',reference:n.reference_code,title:a.title,status:a.status,severity:n.severity_code??'',date:n.detected_at,due:a.due_at??'',detail:a.action_type+' — '+a.responsible_user_id});
  }
  if(kind==='all'||kind==='audits') for(const a of query.data.audits){
   const e=establishments.get(a.establishment_id);
   result.push({id:a.id,type:'Auditoria',establishment:e?.display_name??'',reference:'',title:a.title,status:a.status,severity:'',date:a.planned_at??a.started_at??a.submitted_at??'',due:'',detail:a.scope_description??''});
  }
  const term=search.trim().toLocaleLowerCase('pt-PT');
  const today=new Date().toISOString().slice(0,10);
  return result.filter(r=>(status==='all'||r.status===status)&&(severity==='all'||r.severity===severity)&&(!overdue||(!!r.due&&r.due<today&&!['closed','verified','completed','completed_action','cancelled'].includes(r.status)))&&(!term||[r.establishment,r.reference,r.title,r.detail].some(v=>v.toLocaleLowerCase('pt-PT').includes(term)))).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
 },[query.data,kind,status,severity,search,overdue]);
 const statuses=[...new Set((query.data?[...query.data.ncs.map(x=>x.status),...query.data.actions.map(x=>x.status),...query.data.audits.map(x=>x.status)]:[]))].sort();
 const severities=[...new Set((query.data?.ncs??[]).map(x=>x.severity_code).filter((x):x is string=>!!x))].sort();
 const headers=['Tipo','Estabelecimento','Referência','Título','Estado','Gravidade','Data','Prazo','Detalhe'];
 const exportCsv=()=>{const csv=[headers,...rows.map(r=>[r.type,r.establishment,r.reference,r.title,statusNames[r.status]??r.status,r.severity,dateLabel(r.date),dateLabel(r.due),r.detail])].map(line=>line.map(csvCell).join(';')).join('\r\n');const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='fkt-inspeccao-consultas-'+new Date().toISOString().slice(0,10)+'.csv';a.click();URL.revokeObjectURL(url);};
 if(!activeModules.includes('inspect'))return null;
 return <Card><style>{`@media print{.inspect-query-no-print{display:none!important}.inspect-query-table{overflow:visible!important}.inspect-query-table table{min-width:0!important;width:100%!important}.inspect-query-table th,.inspect-query-table td{padding:4pt!important;font-size:8pt!important}}`}</style>
 <CardHeader><CardTitle>Inspecção — consultas operacionais</CardTitle><CardDescription>Não conformidades, acções correctivas e auditorias da organização Inspect activa neste espaço de trabalho.</CardDescription></CardHeader>
 <CardContent className="space-y-4">
 <div className="inspect-query-no-print grid gap-3 md:grid-cols-5">
 <div className="space-y-2"><Label>Tipo</Label><Select value={kind} onValueChange={v=>{setKind(v);setStatus('all');}}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="ncs">Não conformidades</SelectItem><SelectItem value="actions">Acções correctivas</SelectItem><SelectItem value="audits">Auditorias</SelectItem></SelectContent></Select></div>
 <div className="space-y-2"><Label>Estado</Label><Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem>{statuses.map(v=><SelectItem key={v} value={v}>{statusNames[v]??v}</SelectItem>)}</SelectContent></Select></div>
 <div className="space-y-2"><Label>Gravidade</Label><Select value={severity} onValueChange={setSeverity}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Todas</SelectItem>{severities.map(v=><SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
 <div className="space-y-2"><Label>Pesquisar</Label><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Estabelecimento, título, referência…"/></div>
 <div className="flex items-end"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={overdue} onChange={e=>setOverdue(e.target.checked)}/> Apenas prazos vencidos</label></div>
 </div>
 <div className="flex items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{query.isLoading?'A carregar…':query.isError?'Não foi possível carregar os dados.':rows.length+' registos'}</p><div className="inspect-query-no-print flex gap-2"><Button variant="outline" size="sm" onClick={()=>window.print()} disabled={query.isLoading||query.isError||rows.length===0}><Printer className="mr-2 h-4 w-4"/>Imprimir</Button><Button variant="outline" size="sm" onClick={exportCsv} disabled={query.isLoading||query.isError||rows.length===0}><Download className="mr-2 h-4 w-4"/>CSV</Button></div></div>
 {query.isLoading?<p className="text-sm text-muted-foreground">A carregar registos…</p>:query.isError?<p role="alert" className="text-sm text-destructive">Não foi possível carregar os dados de Inspecção. Confirme as permissões e a configuração da organização.</p>:rows.length===0?<p className="py-6 text-center text-sm text-muted-foreground">Não existem registos para os filtros seleccionados.</p>:<div className="inspect-query-table overflow-x-auto"><table className="w-full min-w-[900px] text-sm"><thead><tr className="border-b text-left">{headers.map(h=><th key={h} className="px-3 py-3 font-medium text-muted-foreground">{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.type+r.id} className="border-b last:border-0"><td className="px-3 py-3">{r.type}</td><td className="px-3 py-3">{r.establishment||'—'}</td><td className="px-3 py-3">{r.reference||'—'}</td><td className="px-3 py-3">{r.title}</td><td className="px-3 py-3">{statusNames[r.status]??r.status}</td><td className="px-3 py-3">{r.severity||'—'}</td><td className="px-3 py-3">{dateLabel(r.date)||'—'}</td><td className="px-3 py-3">{dateLabel(r.due)||'—'}</td><td className="px-3 py-3">{r.detail||'—'}</td></tr>)}</tbody></table></div>}
 </CardContent></Card>;
}
