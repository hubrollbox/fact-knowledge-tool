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

type Asset={id:string;asset_type:string;display_name:string;internal_reference:string|null;registration_number:string|null;make:string|null;model:string|null;status:string};
type Event={id:string;asset_id:string;event_type:string;title:string;description:string|null;occurred_at:string;odometer_reading:number|null;amount:number|null;currency:string};
type Maintenance={id:string;asset_id:string;title:string;status:string;due_date:string|null;due_odometer:number|null;completed_at:string|null};
type Assignment={id:string;asset_id:string;person_entity_id:string;assignment_type:string;starts_at:string;ends_at:string|null;status:string};
type Row={id:string;type:string;asset:string;reference:string;title:string;status:string;date:string;due:string;detail:string};
const csvCell=(v:unknown)=>{const s=v==null?'':String(v);return '"'+(/^[=+@-]/.test(s.trimStart())?"'"+s:s).replace(/"/g,'""')+'"';};
const dateLabel=(v:string|null|undefined)=>v?new Date(v).toLocaleDateString('pt-PT'):'';
export function FleetReportsQuery(){
 const {workspace,activeModules}=useModuloActivo();
 const [kind,setKind]=useState('all'),[status,setStatus]=useState('all'),[search,setSearch]=useState(''),[overdue,setOverdue]=useState(false);
 const query=useQuery({queryKey:['reports-fleet-query',workspace?.id],enabled:!!workspace?.id&&activeModules.includes('fleet'),queryFn:async()=>{
  const {data:canView,error:capError}=await supabase.rpc('fkt_fleet_can',{_workspace_id:workspace!.id,_capability:'view_fleet'});
  if(capError)throw capError;
  if(canView!==true)return {denied:true,assets:[] as Asset[],events:[] as Event[],maintenance:[] as Maintenance[],assignments:[] as Assignment[]};
  const [assets,events,maintenance,assignments]=await Promise.all([
   fetchAllPages<Asset>((from,to)=>supabase.from('fleet_assets').select('id,asset_type,display_name,internal_reference,registration_number,make,model,status').eq('workspace_id',workspace!.id).order('display_name').range(from,to)),
   fetchAllPages<Event>((from,to)=>supabase.from('fleet_events').select('id,asset_id,event_type,title,description,occurred_at,odometer_reading,amount,currency').eq('workspace_id',workspace!.id).order('occurred_at',{ascending:false}).range(from,to)),
   fetchAllPages<Maintenance>((from,to)=>supabase.from('fleet_maintenance_plans').select('id,asset_id,title,status,due_date,due_odometer,completed_at').eq('workspace_id',workspace!.id).order('due_date',{ascending:true}).range(from,to)),
   fetchAllPages<Assignment>((from,to)=>supabase.from('fleet_assignments').select('id,asset_id,person_entity_id,assignment_type,starts_at,ends_at,status').eq('workspace_id',workspace!.id).order('starts_at',{ascending:false}).range(from,to)),
  ]);
  return {denied:false,assets,events,maintenance,assignments};
 }});
 const rows=useMemo(()=>{
  if(!query.data||query.data.denied)return [];
  const d=query.data, assets=new Map(d.assets.map(a=>[a.id,a]));
  const result:Row[]=[];
  if(kind==='all'||kind==='assets')for(const a of d.assets)result.push({id:a.id,type:'Activo',asset:a.display_name,reference:a.registration_number||a.internal_reference||'',title:[a.make,a.model].filter(Boolean).join(' '),status:a.status,date:'',due:'',detail:a.asset_type});
  if(kind==='all'||kind==='events')for(const e of d.events){const a=assets.get(e.asset_id);if(a)result.push({id:e.id,type:'Evento',asset:a.display_name,reference:a.registration_number||a.internal_reference||'',title:e.title,status:e.event_type,date:e.occurred_at,due:'',detail:[e.description,e.odometer_reading!=null?'Odómetro: '+e.odometer_reading:null,e.amount!=null?'Valor: '+e.amount+' '+e.currency:null].filter(Boolean).join(' · ')});}
  if(kind==='all'||kind==='maintenance')for(const m of d.maintenance){const a=assets.get(m.asset_id);if(a)result.push({id:m.id,type:'Manutenção',asset:a.display_name,reference:a.registration_number||a.internal_reference||'',title:m.title,status:m.status,date:m.completed_at??'',due:m.due_date??'',detail:m.due_odometer!=null?'Odómetro previsto: '+m.due_odometer:''});}
  if(kind==='all'||kind==='assignments')for(const a of d.assignments){const asset=assets.get(a.asset_id);if(asset)result.push({id:a.id,type:'Afectação',asset:asset.display_name,reference:asset.registration_number||asset.internal_reference||'',title:a.assignment_type,status:a.status,date:a.starts_at,due:a.ends_at??'',detail:'Entidade: '+a.person_entity_id});}
  const term=search.trim().toLocaleLowerCase('pt-PT'),today=new Date().toISOString().slice(0,10);
  return result.filter(r=>(status==='all'||r.status===status)&&(!overdue||(!!r.due&&r.due<today&&!['completed','cancelled','inactive','archived'].includes(r.status)))&&(!term||[r.asset,r.reference,r.title,r.detail].some(v=>v.toLocaleLowerCase('pt-PT').includes(term)))).sort((a,b)=>(b.date||b.due).localeCompare(a.date||a.due));
 },[query.data,kind,status,search,overdue]);
 const statuses=[...new Set((query.data&&!query.data.denied?[...query.data.assets.map(x=>x.status),...query.data.events.map(x=>x.event_type),...query.data.maintenance.map(x=>x.status),...query.data.assignments.map(x=>x.status)]:[]))].sort();
 const headers=['Tipo','Activo','Matrícula/Referência','Título','Estado/Tipo','Data','Prazo/Fim','Detalhe'];
 const exportCsv=()=>{const csv=[headers,...rows.map(r=>[r.type,r.asset,r.reference,r.title,r.status,dateLabel(r.date),dateLabel(r.due),r.detail])].map(line=>line.map(csvCell).join(';')).join('\r\n');const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='fkt-frotas-consultas-'+new Date().toISOString().slice(0,10)+'.csv';a.click();URL.revokeObjectURL(url);};
 if(!activeModules.includes('fleet'))return null;
 return <Card><style>{`@media print{.fleet-query-no-print{display:none!important}.fleet-query-table{overflow:visible!important}.fleet-query-table table{min-width:0!important;width:100%!important}.fleet-query-table th,.fleet-query-table td{padding:4pt!important;font-size:8pt!important}}`}</style>
 <CardHeader><CardTitle>Frotas — consultas operacionais</CardTitle><CardDescription>Activos, eventos, planos de manutenção e afectações do espaço de trabalho.</CardDescription></CardHeader>
 <CardContent className="space-y-4">
 <div className="fleet-query-no-print grid gap-3 md:grid-cols-4">
 <div className="space-y-2"><Label>Tipo</Label><Select value={kind} onValueChange={v=>{setKind(v);setStatus('all')}}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="assets">Activos</SelectItem><SelectItem value="events">Eventos</SelectItem><SelectItem value="maintenance">Manutenção</SelectItem><SelectItem value="assignments">Afectações</SelectItem></SelectContent></Select></div>
 <div className="space-y-2"><Label>Estado / Tipo</Label><Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem>{statuses.map(v=><SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
 <div className="space-y-2"><Label>Pesquisar</Label><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Activo, matrícula, título…"/></div>
 <div className="flex items-end"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={overdue} onChange={e=>setOverdue(e.target.checked)}/> Apenas prazos vencidos</label></div>
 </div>
 {query.isLoading?<p className="text-sm text-muted-foreground">A carregar registos…</p>:query.isError?<p role="alert" className="text-sm text-destructive">Não foi possível carregar os dados de Frotas. Confirme as permissões e a configuração do módulo.</p>:query.data?.denied?<p className="text-sm text-muted-foreground">Não tem permissão para consultar os dados de Frotas.</p>:<>
 <div className="flex items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{rows.length} registos</p><div className="fleet-query-no-print flex gap-2"><Button variant="outline" size="sm" onClick={()=>window.print()} disabled={!rows.length}><Printer className="mr-2 h-4 w-4"/>Imprimir</Button><Button variant="outline" size="sm" onClick={exportCsv} disabled={!rows.length}><Download className="mr-2 h-4 w-4"/>CSV</Button></div></div>
 {rows.length===0?<p className="py-6 text-center text-sm text-muted-foreground">Não existem registos para os filtros seleccionados.</p>:<div className="fleet-query-table overflow-x-auto"><table className="w-full min-w-[850px] text-sm"><thead><tr className="border-b text-left">{headers.map(h=><th key={h} className="px-3 py-3 font-medium text-muted-foreground">{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.type+r.id} className="border-b last:border-0"><td className="px-3 py-3">{r.type}</td><td className="px-3 py-3">{r.asset}</td><td className="px-3 py-3">{r.reference||'—'}</td><td className="px-3 py-3">{r.title||'—'}</td><td className="px-3 py-3">{r.status}</td><td className="px-3 py-3">{dateLabel(r.date)||'—'}</td><td className="px-3 py-3">{dateLabel(r.due)||'—'}</td><td className="px-3 py-3">{r.detail||'—'}</td></tr>)}</tbody></table></div>}
 </>}
 </CardContent></Card>;
}
