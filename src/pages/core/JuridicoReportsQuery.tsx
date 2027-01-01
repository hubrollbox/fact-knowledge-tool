import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages } from '@/lib/fetchAllPages';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Processo={id:string;titulo:string;numero_processo:string|null;referencia:string|null;tipo:string|null;estado:string;tribunal:string|null;created_at:string};
type Prazo={id:string;processo_id:string;descricao:string;data_limite:string;estado:string;estado_validacao:string;fundamento_legal:string|null;origem_tipo:string;data_limite_proposta:string|null};
type Acto={id:string;processo_id:string;tipo:string;titulo:string;descricao:string|null;data_acto:string|null;data_notificacao:string|null;referencia:string|null};
type Documento={id:string;processo_id:string;nome:string;categoria:string|null;data_documento:string|null;versao:number;notas:string|null};
type Row={id:string;type:string;process:string;reference:string;title:string;status:string;date:string;due:string;detail:string};
const csvCell=(v:unknown)=>{const s=v==null?'':String(v);return '"'+(/^[=+@-]/.test(s.trimStart())?"'"+s:s).replace(/"/g,'""')+'"';};
const dateLabel=(v:string|null|undefined)=>v?new Date(v).toLocaleDateString('pt-PT'):'';
export function JuridicoReportsQuery(){
 const {workspace,activeModules}=useModuloActivo();
 const [kind,setKind]=useState('all'),[status,setStatus]=useState('all'),[search,setSearch]=useState(''),[overdue,setOverdue]=useState(false);
 const query=useQuery({queryKey:['reports-juridico-query',workspace?.id],enabled:!!workspace?.id&&activeModules.includes('juridico'),queryFn:async()=>{
  const [processes,deadlines,acts,documents]=await Promise.all([
   fetchAllPages<Processo>((from,to)=>supabase.from('juridico_processos').select('id,titulo,numero_processo,referencia,tipo,estado,tribunal,created_at').eq('workspace_id',workspace!.id).order('created_at',{ascending:false}).range(from,to)),
   fetchAllPages<Prazo>((from,to)=>supabase.from('juridico_prazos').select('id,processo_id,descricao,data_limite,estado,estado_validacao,fundamento_legal,origem_tipo,data_limite_proposta').eq('workspace_id',workspace!.id).order('data_limite').range(from,to)),
   fetchAllPages<Acto>((from,to)=>supabase.from('juridico_actos_processuais').select('id,processo_id,tipo,titulo,descricao,data_acto,data_notificacao,referencia').eq('workspace_id',workspace!.id).order('data_acto',{ascending:false}).range(from,to)),
   fetchAllPages<Documento>((from,to)=>supabase.from('juridico_documentos').select('id,processo_id,nome,categoria,data_documento,versao,notas').eq('workspace_id',workspace!.id).order('data_documento',{ascending:false}).range(from,to)),
  ]);
  return {processes,deadlines,acts,documents};
 }});
 const rows=useMemo(()=>{
  if(!query.data)return [];
  const d=query.data, processes=new Map(d.processes.map(p=>[p.id,p]));
  const result:Row[]=[];
  if(kind==='all'||kind==='processes')for(const p of d.processes)result.push({id:p.id,type:'Processo',process:p.titulo,reference:p.numero_processo||p.referencia||'',title:[p.tipo,p.tribunal].filter(Boolean).join(' · '),status:p.estado,date:p.created_at,due:'',detail:p.referencia??''});
  if(kind==='all'||kind==='deadlines')for(const p of d.deadlines){const proc=processes.get(p.processo_id);if(proc)result.push({id:p.id,type:'Prazo',process:proc.titulo,reference:proc.numero_processo||proc.referencia||'',title:p.descricao,status:p.estado+(p.estado_validacao!=='confirmado'?' · '+p.estado_validacao:''),date:'',due:p.data_limite,detail:[p.fundamento_legal,p.origem_tipo,p.data_limite_proposta?'Data proposta: '+p.data_limite_proposta:null].filter(Boolean).join(' · ')});}
  if(kind==='all'||kind==='acts')for(const a of d.acts){const proc=processes.get(a.processo_id);if(proc)result.push({id:a.id,type:'Acto processual',process:proc.titulo,reference:proc.numero_processo||proc.referencia||'',title:a.titulo,status:a.tipo,date:a.data_acto??a.data_notificacao??'',due:'',detail:[a.referencia,a.descricao].filter(Boolean).join(' · ')});}
  if(kind==='all'||kind==='documents')for(const doc of d.documents){const proc=processes.get(doc.processo_id);if(proc)result.push({id:doc.id,type:'Documento',process:proc.titulo,reference:proc.numero_processo||proc.referencia||'',title:doc.nome,status:doc.categoria??'Documento',date:doc.data_documento??'',due:'',detail:['Versão '+doc.versao,doc.notas].filter(Boolean).join(' · ')});}
  const term=search.trim().toLocaleLowerCase('pt-PT'),today=new Date().toISOString().slice(0,10);
  return result.filter(r=>(status==='all'||r.status===status)&&(!overdue||(!!r.due&&r.due<today&&!r.status.toLocaleLowerCase('pt-PT').includes('conclu')&&!r.status.toLocaleLowerCase('pt-PT').includes('cancel')))&&(!term||[r.process,r.reference,r.title,r.detail].some(v=>v.toLocaleLowerCase('pt-PT').includes(term)))).sort((a,b)=>(b.date||b.due).localeCompare(a.date||a.due));
 },[query.data,kind,status,search,overdue]);
 const statuses=[...new Set((query.data?[...query.data.processes.map(x=>x.estado),...query.data.deadlines.map(x=>x.estado),...query.data.acts.map(x=>x.tipo),...query.data.documents.map(x=>x.categoria??'Documento')]:[]))].sort();
 const headers=['Tipo','Processo','Número/Referência','Título','Estado/Tipo','Data','Prazo','Detalhe','Relatório'];
 const exportCsv=()=>{const csv=[headers.filter(header=>header!=='Relatório'),...rows.map(r=>[r.type,r.process,r.reference,r.title,r.status,dateLabel(r.date),dateLabel(r.due),r.detail])].map(line=>line.map(csvCell).join(';')).join('\r\n');const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='fkt-juridico-consultas-'+new Date().toISOString().slice(0,10)+'.csv';a.click();URL.revokeObjectURL(url);};
 if(!activeModules.includes('juridico'))return null;
 return <Card><style>{`@media print{.jur-query-no-print{display:none!important}.jur-query-table{overflow:visible!important}.jur-query-table table{min-width:0!important;width:100%!important}.jur-query-table th,.jur-query-table td{padding:4pt!important;font-size:8pt!important}}`}</style>
 <CardHeader><CardTitle>Jurídico — consultas processuais</CardTitle><CardDescription>Processos, prazos, actos processuais e documentos da organização. O relatório FIRAC mantém-se no módulo Jurídico.</CardDescription></CardHeader>
 <CardContent className="space-y-4">
 <div className="jur-query-no-print grid gap-3 md:grid-cols-4">
 <div className="space-y-2"><Label>Tipo</Label><Select value={kind} onValueChange={v=>{setKind(v);setStatus('all')}}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="processes">Processos</SelectItem><SelectItem value="deadlines">Prazos</SelectItem><SelectItem value="acts">Actos processuais</SelectItem><SelectItem value="documents">Documentos</SelectItem></SelectContent></Select></div>
 <div className="space-y-2"><Label>Estado / Tipo</Label><Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem>{statuses.map(v=><SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
 <div className="space-y-2"><Label>Pesquisar</Label><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Processo, número, título…"/></div>
 <div className="flex items-end"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={overdue} onChange={e=>setOverdue(e.target.checked)}/> Apenas prazos vencidos</label></div>
 </div>
 {query.isLoading?<p className="text-sm text-muted-foreground">A carregar registos…</p>:query.isError?<p role="alert" className="text-sm text-destructive">Não foi possível carregar os dados do Jurídico. Confirme as permissões e a configuração do módulo.</p>:<>
 <div className="flex items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{rows.length} registos</p><div className="jur-query-no-print flex gap-2"><Button variant="outline" size="sm" onClick={()=>window.print()} disabled={!rows.length}><Printer className="mr-2 h-4 w-4"/>Imprimir</Button><Button variant="outline" size="sm" onClick={exportCsv} disabled={!rows.length}><Download className="mr-2 h-4 w-4"/>CSV</Button></div></div>
 {rows.length===0?<p className="py-6 text-center text-sm text-muted-foreground">Não existem registos para os filtros seleccionados.</p>:<div className="jur-query-table overflow-x-auto"><table className="w-full min-w-[950px] text-sm"><thead><tr className="border-b text-left">{headers.map(h=><th key={h} className="px-3 py-3 font-medium text-muted-foreground">{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.type+r.id} className="border-b last:border-0"><td className="px-3 py-3">{r.type}</td><td className="px-3 py-3">{r.process}</td><td className="px-3 py-3">{r.reference||'—'}</td><td className="px-3 py-3">{r.title||'—'}</td><td className="px-3 py-3">{r.status}</td><td className="px-3 py-3">{dateLabel(r.date)||'—'}</td><td className="px-3 py-3">{dateLabel(r.due)||'—'}</td><td className="px-3 py-3">{r.detail||'—'}</td><td className="px-3 py-3">{r.type === 'Processo' ? <Link className="inline-flex items-center gap-1 underline" to={`/juridico/${r.id}/relatorio`}><FileText className="h-4 w-4"/>Abrir FIRAC</Link> : '—'}</td></tr>)}</tbody></table></div>}
 </>}
 </CardContent></Card>;
}
