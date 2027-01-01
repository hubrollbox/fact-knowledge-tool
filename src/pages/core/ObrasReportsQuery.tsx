import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages } from '@/lib/fetchAllPages';
import { useObrasWorkspace } from '@/modules/obras/hooks/useObrasWorkspace';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Work = { id: string; nome: string; codigo: string | null; morada: string | null; dono_obra: string | null; estado: string; data_prevista_fim: string | null; data_inicio: string | null };
type Occurrence = { id: string; obra_id: string; titulo: string; estado: string; gravidade: string; localizacao: string | null; created_at: string };
type Action = { id: string; obra_id: string; descricao: string; estado: string; prioridade: string; responsavel: string | null; prazo: string | null; created_at: string };
type Diary = { id: string; obra_id: string; tipo_registo: string; data_visita: string; tecnico: string | null; trabalhos_executados: string | null };
type Measurement = { id: string; obra_id: string; estado: string; periodo_inicio: string; periodo_fim: string; data_medicao: string };
type Execution = { id: string; obra_id: string; estado: string; periodo_inicio: string; periodo_fim: string; data_execucao: string };

type Row = { id: string; workId: string; type: string; work: string; reference: string; title: string; status: string; priority: string; responsible: string; date: string; due: string; location: string };
const labels: Record<string, string> = {
  ativa: 'Activa', suspensa: 'Suspensa', concluida: 'Concluída',
  aberta: 'Aberta', em_resolucao: 'Em resolução', resolvida: 'Resolvida',
  pendente: 'Pendente', em_curso: 'Em curso', bloqueada: 'Bloqueada', concluida_acao: 'Concluída', cancelada: 'Cancelada',
  rascunho: 'Rascunho', submetida: 'Submetida', aprovada: 'Aprovada', rejeitada: 'Rejeitada',
  confirmada: 'Confirmada', diario: 'Diário', visita: 'Visita', reuniao: 'Reunião', fiscalizacao: 'Fiscalização',
};
const dateText = (value: string | null | undefined) => value ? new Date(value + (value.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('pt-PT') : '';
const csvCell = (value: unknown) => {
  const raw = value == null ? '' : String(value);
  const safe = /^[=+@-]/.test(raw.trimStart()) ? "'" + raw : raw;
  return '"' + safe.replace(/"/g, '""') + '"';
};

export function ObrasReportsQuery() {
  const workspaceId = useObrasWorkspace();
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [onlyOverdue, setOnlyOverdue] = useState(false);

  const query = useQuery({
    queryKey: ['reports-obras-query', workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const [works, occurrences, actions, diary, measurements, executions] = await Promise.all([
        fetchAllPages<Work>((from, to) => supabase.from('obras').select('id,nome,codigo,morada,dono_obra,estado,data_inicio,data_prevista_fim').eq('workspace_id', workspaceId!).order('created_at', { ascending: false }).range(from, to)),
        fetchAllPages<Occurrence>((from, to) => supabase.from('obras_ocorrencias').select('id,obra_id,titulo,estado,gravidade,localizacao,created_at').eq('workspace_id', workspaceId!).order('created_at', { ascending: false }).range(from, to)),
        fetchAllPages<Action>((from, to) => supabase.from('obras_acoes').select('id,obra_id,descricao,estado,prioridade,responsavel,prazo,created_at').eq('workspace_id', workspaceId!).order('created_at', { ascending: false }).range(from, to)),
        fetchAllPages<Diary>((from, to) => supabase.from('obras_visitas').select('id,obra_id,tipo_registo,data_visita,tecnico,trabalhos_executados').eq('workspace_id', workspaceId!).order('data_visita', { ascending: false }).range(from, to)),
        fetchAllPages<Measurement>((from, to) => supabase.from('obras_medicoes').select('id,obra_id,estado,periodo_inicio,periodo_fim,data_medicao').eq('workspace_id', workspaceId!).order('data_medicao', { ascending: false }).range(from, to)),
        fetchAllPages<Execution>((from, to) => supabase.from('obras_execucoes').select('id,obra_id,estado,periodo_inicio,periodo_fim,data_execucao').eq('workspace_id', workspaceId!).order('data_execucao', { ascending: false }).range(from, to)),
      ]);
      return { works, occurrences, actions, diary, measurements, executions };
    },
  });

  const rows = useMemo(() => {
    if (!query.data) return [];
    const workMap = new Map(query.data.works.map(work => [work.id, work]));
    const output: Row[] = [];
    const add = (row: Row) => output.push(row);
    if (type === 'all' || type === 'works') for (const work of query.data.works) add({
      id: work.id, workId: work.id, type: 'Obra', work: work.nome, reference: work.codigo ?? '',
      title: work.nome, status: work.estado, priority: '', responsible: work.dono_obra ?? '',
      date: work.data_inicio ?? '', due: work.data_prevista_fim ?? '', location: work.morada ?? '',
    });
    if (type === 'all' || type === 'occurrences') for (const item of query.data.occurrences) {
      const work = workMap.get(item.obra_id); if (!work) continue;
      add({ id: item.id, workId: item.obra_id, type: 'Ocorrência', work: work.nome, reference: work.codigo ?? '',
        title: item.titulo, status: item.estado, priority: item.gravidade, responsible: '',
        date: item.created_at, due: '', location: item.localizacao ?? work.morada ?? '' });
    }
    if (type === 'all' || type === 'actions') for (const item of query.data.actions) {
      const work = workMap.get(item.obra_id); if (!work) continue;
      add({ id: item.id, workId: item.obra_id, type: 'Acção', work: work.nome, reference: work.codigo ?? '',
        title: item.descricao, status: item.estado, priority: item.prioridade, responsible: item.responsavel ?? '',
        date: item.created_at, due: item.prazo ?? '', location: work.morada ?? '' });
    }
    if (type === 'all' || type === 'diary') for (const item of query.data.diary) {
      const work = workMap.get(item.obra_id); if (!work) continue;
      add({ id: item.id, workId: item.obra_id, type: 'Diário/visita', work: work.nome, reference: work.codigo ?? '',
        title: item.trabalhos_executados ?? item.tipo_registo, status: item.tipo_registo, priority: '',
        responsible: item.tecnico ?? '', date: item.data_visita, due: '', location: work.morada ?? '' });
    }
    if (type === 'all' || type === 'measurements') for (const item of query.data.measurements) {
      const work = workMap.get(item.obra_id); if (!work) continue;
      add({ id: item.id, workId: item.obra_id, type: 'Medição', work: work.nome, reference: work.codigo ?? '',
        title: item.periodo_inicio + ' — ' + item.periodo_fim, status: item.estado, priority: '',
        responsible: '', date: item.data_medicao, due: '', location: work.morada ?? '' });
    }
    if (type === 'all' || type === 'executions') for (const item of query.data.executions) {
      const work = workMap.get(item.obra_id); if (!work) continue;
      add({ id: item.id, workId: item.obra_id, type: 'Execução', work: work.nome, reference: work.codigo ?? '',
        title: item.periodo_inicio + ' — ' + item.periodo_fim, status: item.estado, priority: '',
        responsible: '', date: item.data_execucao, due: '', location: work.morada ?? '' });
    }
    const term = search.trim().toLocaleLowerCase('pt-PT');
    const today = new Date().toISOString().slice(0, 10);
    return output.filter(row =>
      (status === 'all' || row.status === status) &&
      (!onlyOverdue || (row.due !== '' && row.due < today && !['concluida','resolvida','cancelada','aprovada','confirmada'].includes(row.status))) &&
      (!term || [row.work, row.reference, row.title, row.location, row.responsible].some(value => value.toLocaleLowerCase('pt-PT').includes(term)))
    ).sort((a,b) => (b.date || '').localeCompare(a.date || ''));
  }, [query.data, type, status, search, onlyOverdue]);

  const statusOptions = type === 'works' ? ['ativa','suspensa','concluida']
    : type === 'occurrences' ? ['aberta','em_resolucao','resolvida']
    : type === 'actions' ? ['pendente','em_curso','bloqueada','concluida','cancelada']
    : type === 'measurements' ? ['rascunho','submetida','aprovada','rejeitada','cancelada']
    : type === 'executions' ? ['rascunho','submetida','confirmada','rejeitada','cancelada']
    : type === 'diary' ? ['diario','visita','reuniao','fiscalizacao']
    : [...new Set(['ativa','suspensa','concluida','aberta','em_resolucao','resolvida','pendente','em_curso','bloqueada','cancelada','rascunho','submetida','aprovada','rejeitada','confirmada','diario','visita','reuniao','fiscalizacao'])];
  const headers = ['Tipo', 'Obra', 'Referência', 'Descrição', 'Estado', 'Prioridade/gravidade', 'Responsável', 'Data', 'Prazo', 'Localização', 'Relatório'];
  const exportCsv = () => {
    const csv = [headers.filter(header => header !== 'Relatório'), ...rows.map(row => [row.type,row.work,row.reference,row.title,labels[row.status] ?? row.status,row.priority,row.responsible,dateText(row.date),dateText(row.due),row.location])]
      .map(line => line.map(csvCell).join(';')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'fkt-obras-' + new Date().toISOString().slice(0,10) + '.csv'; anchor.click(); URL.revokeObjectURL(url);
  };

  return <Card>
    <style>{`@media print { .obras-query-no-print { display:none !important; } .obras-query-table { overflow:visible !important; } .obras-query-table table { min-width:0 !important; width:100% !important; } .obras-query-table th,.obras-query-table td { padding:4pt !important; font-size:8pt !important; } }`}</style>
    <CardHeader><CardTitle>Obras — consultas operacionais</CardTitle><CardDescription>Obras, ocorrências, acções, diário, medições e execuções registadas. Consulta limitada ao espaço de trabalho e às permissões existentes.</CardDescription></CardHeader>
    <CardContent className="space-y-4">
      <div className="obras-query-no-print grid gap-3 md:grid-cols-4">
        <div className="space-y-2"><Label>Tipo de registo</Label><Select value={type} onValueChange={value => { setType(value); setStatus('all'); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="works">Obras</SelectItem><SelectItem value="occurrences">Ocorrências</SelectItem><SelectItem value="actions">Acções</SelectItem><SelectItem value="diary">Diário e visitas</SelectItem><SelectItem value="measurements">Medições</SelectItem><SelectItem value="executions">Execuções</SelectItem></SelectContent></Select></div>
        <div className="space-y-2"><Label>Estado</Label><Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem>{statusOptions.map(value => <SelectItem key={value} value={value}>{labels[value] ?? value}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label>Pesquisar</Label><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Obra, referência, texto, responsável…" /></div>
        <div className="flex items-end"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyOverdue} onChange={event => setOnlyOverdue(event.target.checked)} /> Apenas prazos vencidos</label></div>
      </div>
      <div className="flex items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{query.isLoading ? 'A carregar…' : query.isError ? 'Não foi possível carregar os dados.' : rows.length + ' registos'}</p><div className="obras-query-no-print flex gap-2"><Button variant="outline" size="sm" onClick={() => window.print()} disabled={query.isLoading || query.isError || rows.length === 0}><Printer className="mr-2 h-4 w-4" />Imprimir</Button><Button variant="outline" size="sm" onClick={exportCsv} disabled={query.isLoading || query.isError || rows.length === 0}><Download className="mr-2 h-4 w-4" />CSV</Button></div></div>
      {query.isError ? <p role="alert" className="text-sm text-destructive">A consulta não pôde ser carregada. Confirme as permissões do módulo Obras.</p> : query.isLoading ? <p className="text-sm text-muted-foreground">A carregar registos…</p> : rows.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Não existem registos para os filtros seleccionados.</p> : <div className="obras-query-table overflow-x-auto"><table className="w-full min-w-[980px] text-sm"><thead><tr className="border-b text-left">{headers.map(header => <th key={header} className="px-3 py-3 font-medium text-muted-foreground">{header}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.type + row.id} className="border-b last:border-0"><td className="px-3 py-3">{row.type}</td><td className="px-3 py-3">{row.work}</td><td className="px-3 py-3">{row.reference || '—'}</td><td className="px-3 py-3">{row.title}</td><td className="px-3 py-3">{labels[row.status] ?? row.status}</td><td className="px-3 py-3">{row.priority || '—'}</td><td className="px-3 py-3">{row.responsible || '—'}</td><td className="px-3 py-3">{dateText(row.date) || '—'}</td><td className="px-3 py-3">{dateText(row.due) || '—'}</td><td className="px-3 py-3">{row.location || '—'}</td><td className="px-3 py-3">{row.type === 'Obra' || row.type === 'Diário/visita' || row.type === 'Medição' || row.type === 'Execução' ? <Link className="inline-flex items-center gap-1 underline" to={row.type === 'Diário/visita' && row.status === 'visita' ? `/obras/${row.workId}/visita/${row.id}/relatorio` : row.type === 'Medição' ? `/obras/${row.workId}/medicoes/${row.id}/relatorio` : row.type === 'Execução' ? `/obras/${row.workId}/execucoes/${row.id}/relatorio` : `/obras/${row.workId}/diario/relatorio`}><FileText className="h-4 w-4"/>Abrir</Link> : '—'}</td></tr>)}</tbody></table></div>}
    </CardContent>
  </Card>;
}
