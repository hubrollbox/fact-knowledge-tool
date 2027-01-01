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

type Animal={id:string;nome:string;raca:string|null;sexo:string|null;numero_chip:string|null;numero_lop:string|null;activo:boolean;data_nascimento:string|null;proprietario_nome:string|null;proprietario_contacto:string|null};
type Clinical={id:string;animal_id:string;tipo:string;descricao:string|null;data_registo:string;data_proxima:string|null;data_conclusao:string|null;estado_acompanhamento:string;veterinario:string|null;custo:number|null;produto:string|null};
type Reservation={id:string;animal_id:string;data_entrada:string;data_saida:string;estado:string;pago:boolean;total:number|null;preco_dia:number|null;box:string|null;instrucoes:string|null};
type Litter={id:string;mae_id:string|null;pai_id:string|null;data_cobertura:string|null;data_parto:string|null;numero_cachorros:number|null;numero_sobreviventes:number|null;observacoes:string|null};
type Puppy={id:string;ninhada_id:string;animal_id:string|null;estado:string;sexo:string|null;cor:string|null;data_saida:string|null;comprador_nome:string|null;preco_venda:number|null};
type Row={id:string;type:string;animal:string;reference:string;title:string;status:string;date:string;due:string;detail:string};
const csvCell=(v:unknown)=>{const s=v==null?'':String(v);return '"'+(/^[\s\u0000-\u001F]*[=+@-]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';};
const dateLabel=(v:string|null|undefined)=>v?new Date(v).toLocaleDateString('pt-PT'):'';
export function CanilReportsQuery(){
 const {workspace,activeModules}=useModuloActivo();
 const [kind,setKind]=useState('all'),[status,setStatus]=useState('all'),[search,setSearch]=useState(''),[overdue,setOverdue]=useState(false);
 const query=useQuery({queryKey:['reports-canil-query',workspace?.id],enabled:!!workspace?.id&&activeModules.includes('canil'),queryFn:async()=>{
  const [animals,clinical,reservations,litters,puppies]=await Promise.all([
   fetchAllPages<Animal>((from,to)=>supabase.from('canil_animais').select('id,nome,raca,sexo,numero_chip,numero_lop,activo,data_nascimento,proprietario_nome,proprietario_contacto').eq('workspace_id',workspace!.id).order('nome').range(from,to)),
   fetchAllPages<Clinical>((from,to)=>supabase.from('canil_registos_clinicos').select('id,animal_id,tipo,descricao,data_registo,data_proxima,data_conclusao,estado_acompanhamento,veterinario,custo,produto').eq('workspace_id',workspace!.id).order('data_registo',{ascending:false}).range(from,to)),
   fetchAllPages<Reservation>((from,to)=>supabase.from('canil_reservas').select('id,animal_id,data_entrada,data_saida,estado,pago,total,preco_dia,box,instrucoes').eq('workspace_id',workspace!.id).order('data_entrada',{ascending:false}).range(from,to)),
   fetchAllPages<Litter>((from,to)=>supabase.from('canil_ninhadas').select('id,mae_id,pai_id,data_cobertura,data_parto,numero_cachorros,numero_sobreviventes,observacoes').eq('workspace_id',workspace!.id).order('data_parto',{ascending:false}).range(from,to)),
   fetchAllPages<Puppy>((from,to)=>supabase.from('canil_cachorros').select('id,ninhada_id,animal_id,estado,sexo,cor,data_saida,comprador_nome,preco_venda').eq('workspace_id',workspace!.id).order('created_at',{ascending:false}).range(from,to)),
  ]);
  return {animals,clinical,reservations,litters,puppies};
 }});
 const rows=useMemo(()=>{
  if(!query.data)return [];
  const d=query.data, animals=new Map(d.animals.map(a=>[a.id,a])), litters=new Map(d.litters.map(l=>[l.id,l]));
  const result:Row[]=[];
  if(kind==='all'||kind==='animals')for(const a of d.animals)result.push({id:a.id,type:'Animal',animal:a.nome,reference:a.numero_chip||a.numero_lop||'',title:[a.raca,a.sexo].filter(Boolean).join(' · '),status:a.activo?'Activo':'Inactivo',date:a.data_nascimento??'',due:'',detail:[a.proprietario_nome,a.proprietario_contacto].filter(Boolean).join(' · ')});
  if(kind==='all'||kind==='clinical')for(const c of d.clinical){const a=animals.get(c.animal_id);if(a)result.push({id:c.id,type:'Registo clínico',animal:a.nome,reference:a.numero_chip||'',title:c.tipo,status:c.estado_acompanhamento,date:c.data_registo,due:c.data_proxima??'',detail:[c.descricao,c.produto,c.veterinario,c.custo!=null?'Custo: '+c.custo:null].filter(Boolean).join(' · ')});}
  if(kind==='all'||kind==='reservations')for(const r of d.reservations){const a=animals.get(r.animal_id);if(a)result.push({id:r.id,type:'Reserva / estadia',animal:a.nome,reference:a.numero_chip||'',title:r.box?'Box '+r.box:'Estadia',status:r.estado,date:r.data_entrada,due:r.data_saida,detail:[r.pago?'Pago':'Por pagar',r.total!=null?'Total: '+r.total:null,r.instrucoes].filter(Boolean).join(' · ')});}
  if(kind==='all'||kind==='litters')for(const l of d.litters){const mother=animals.get(l.mae_id??''),father=animals.get(l.pai_id??'');result.push({id:l.id,type:'Ninhada',animal:mother?.nome??'—',reference:father?.nome??'',title:'Ninhada',status:'Registada',date:l.data_parto??l.data_cobertura??'',due:'',detail:[l.numero_cachorros!=null?'Cachorros: '+l.numero_cachorros:null,l.numero_sobreviventes!=null?'Sobreviventes: '+l.numero_sobreviventes:null,l.observacoes].filter(Boolean).join(' · ')});}
  if(kind==='all'||kind==='puppies')for(const p of d.puppies){const l=litters.get(p.ninhada_id),a=animals.get(p.animal_id??'');result.push({id:p.id,type:'Cachorro',animal:a?.nome??(l?.mae_id?animals.get(l.mae_id)?.nome??'Ninhada':'Ninhada'),reference:p.comprador_nome??'',title:[p.sexo,p.cor].filter(Boolean).join(' · '),status:p.estado,date:p.data_saida??'',due:'',detail:p.preco_venda!=null?'Preço de venda: '+p.preco_venda:''});}
  const term=search.trim().toLocaleLowerCase('pt-PT'),today=new Date().toISOString().slice(0,10);
  return result.filter(r=>(status==='all'||r.status===status)&&(!overdue||(!!r.due&&r.due<today&&!['concluído','concluido','cancelada','cancelado','fechada','fechado'].includes(r.status.toLocaleLowerCase('pt-PT'))))&&(!term||[r.animal,r.reference,r.title,r.detail].some(v=>v.toLocaleLowerCase('pt-PT').includes(term)))).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
 },[query.data,kind,status,search,overdue]);
 const statuses=[...new Set((query.data?[...query.data.animals.map(a=>a.activo?'Activo':'Inactivo'),...query.data.clinical.map(x=>x.estado_acompanhamento),...query.data.reservations.map(x=>x.estado),...query.data.puppies.map(x=>x.estado)]:[]))].sort();
 const headers=['Tipo','Animal','Identificação/Referência','Título','Estado','Data','Próxima data/Fim','Detalhe'];
 const exportCsv=()=>{const csv=[headers,...rows.map(r=>[r.type,r.animal,r.reference,r.title,r.status,dateLabel(r.date),dateLabel(r.due),r.detail])].map(line=>line.map(csvCell).join(';')).join('\r\n');const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='fkt-veterinaria-consultas-'+new Date().toISOString().slice(0,10)+'.csv';a.click();URL.revokeObjectURL(url);};
 if(!activeModules.includes('canil'))return null;
 return <Card><style>{`@media print{.canil-query-no-print{display:none!important}.canil-query-table{overflow:visible!important}.canil-query-table table{min-width:0!important;width:100%!important}.canil-query-table th,.canil-query-table td{padding:4pt!important;font-size:8pt!important}}`}</style>
 <CardHeader><CardTitle>Veterinária — consultas operacionais</CardTitle><CardDescription>Animais, registos clínicos, reservas, ninhadas e cachorros da organização.</CardDescription></CardHeader>
 <CardContent className="space-y-4">
 <div className="canil-query-no-print grid gap-3 md:grid-cols-4">
 <div className="space-y-2"><Label>Tipo</Label><Select value={kind} onValueChange={v=>{setKind(v);setStatus('all')}}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="animals">Animais</SelectItem><SelectItem value="clinical">Registos clínicos</SelectItem><SelectItem value="reservations">Reservas / estadias</SelectItem><SelectItem value="litters">Ninhadas</SelectItem><SelectItem value="puppies">Cachorros</SelectItem></SelectContent></Select></div>
 <div className="space-y-2"><Label>Estado</Label><Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem>{statuses.map(v=><SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
 <div className="space-y-2"><Label>Pesquisar</Label><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Animal, chip, raça, proprietário…"/></div>
 <div className="flex items-end"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={overdue} onChange={e=>setOverdue(e.target.checked)}/> Apenas datas vencidas</label></div>
 </div>
 {query.isLoading?<p className="text-sm text-muted-foreground">A carregar registos…</p>:query.isError?<p role="alert" className="text-sm text-destructive">Não foi possível carregar os dados de Veterinária. Confirme as permissões e a configuração do módulo.</p>:<>
 <div className="flex items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{rows.length} registos</p><div className="canil-query-no-print flex gap-2"><Button variant="outline" size="sm" onClick={()=>window.print()} disabled={!rows.length}><Printer className="mr-2 h-4 w-4"/>Imprimir</Button><Button variant="outline" size="sm" onClick={exportCsv} disabled={!rows.length}><Download className="mr-2 h-4 w-4"/>CSV</Button></div></div>
 {rows.length===0?<p className="py-6 text-center text-sm text-muted-foreground">Não existem registos para os filtros seleccionados.</p>:<div className="canil-query-table overflow-x-auto"><table className="w-full min-w-[950px] text-sm"><thead><tr className="border-b text-left">{headers.map(h=><th key={h} className="px-3 py-3 font-medium text-muted-foreground">{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.type+r.id} className="border-b last:border-0"><td className="px-3 py-3">{r.type}</td><td className="px-3 py-3">{r.animal}</td><td className="px-3 py-3">{r.reference||'—'}</td><td className="px-3 py-3">{r.title||'—'}</td><td className="px-3 py-3">{r.status}</td><td className="px-3 py-3">{dateLabel(r.date)||'—'}</td><td className="px-3 py-3">{dateLabel(r.due)||'—'}</td><td className="px-3 py-3">{r.detail||'—'}</td></tr>)}</tbody></table></div>}
 </>}
 </CardContent></Card>;
}
