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

type CaseRow = { id: string; reference: string; title: string; status: string; received_at: string | null; due_at: string | null };
type InspectionRow = { id: string; case_id: string; status: string; scheduled_at: string | null; performed_at: string | null };
type CaseProperty = { case_id: string; property_id: string; is_primary: boolean };
type PropertyRow = { id: string; address: string; postal_code: string | null; locality: string | null; property_type: string };

type ReportRow = { id: string; kind: 'Processo' | 'Vistoria'; reference: string; title: string; status: string; locality: string; address: string; date: string; secondaryDate: string };

const caseStatus: Record<string, string> = {
  draft: 'Rascunho', open: 'Aberto', in_progress: 'Em curso',
  under_review: 'Em revisão', closed: 'Concluído', archived: 'Arquivado',
};
const inspectionStatus: Record<string, string> = {
  planned: 'Planeada', in_progress: 'Em curso', completed: 'Concluída', cancelled: 'Cancelada',
};
const csvCell = (value: unknown) => {
  const raw = value == null ? '' : String(value);
  const safe = /^[=+@-]/.test(raw.trimStart()) ? "'" + raw : raw;
  return '"' + safe.replace(/"/g, '""') + '"';
};
const dateLabel = (value: string | null) => value ? new Date(value).toLocaleDateString('pt-PT') : '';

export function PeritoReportsQuery() {
  const { workspace } = useModuloActivo();
  const [kind, setKind] = useState<'all' | 'case' | 'inspection'>('all');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');

  const dataQuery = useQuery({
    queryKey: ['reports-perito-query', workspace?.id],
    enabled: !!workspace?.id,
    queryFn: async () => {
      const [cases, inspections, links, properties] = await Promise.all([
        fetchAllPages<CaseRow>((from, to) => supabase.from('perito_cases').select('id,reference,title,status,received_at,due_at').eq('workspace_id', workspace!.id).order('created_at', { ascending: false }).range(from, to)),
        fetchAllPages<InspectionRow>((from, to) => supabase.from('perito_inspections').select('id,case_id,status,scheduled_at,performed_at').eq('workspace_id', workspace!.id).order('created_at', { ascending: false }).range(from, to)),
        fetchAllPages<CaseProperty>((from, to) => supabase.from('perito_case_properties').select('case_id,property_id,is_primary').eq('workspace_id', workspace!.id).order('id', { ascending: true }).range(from, to)),
        fetchAllPages<PropertyRow>((from, to) => supabase.from('perito_properties').select('id,address,postal_code,locality,property_type').eq('workspace_id', workspace!.id).order('id', { ascending: true }).range(from, to)),
      ]);
      return { cases, inspections, links, properties };
    },
  });

  const rows = useMemo<ReportRow[]>(() => {
    const data = dataQuery.data;
    if (!data) return [];
    const caseById = new Map(data.cases.map(item => [item.id, item]));
    const propertiesByCase = new Map<string, PropertyRow[]>();
    for (const link of data.links) {
      const property = data.properties.find(item => item.id === link.property_id);
      if (!property) continue;
      const current = propertiesByCase.get(link.case_id) ?? [];
      current.push(property);
      propertiesByCase.set(link.case_id, current);
    }
    const term = search.trim().toLocaleLowerCase('pt-PT');
    const matches = (row: ReportRow) =>
      (status === 'all' || row.status === status) &&
      (!term || [row.reference, row.title, row.locality, row.address].some(value => value.toLocaleLowerCase('pt-PT').includes(term)));
    const output: ReportRow[] = [];
    if (kind !== 'inspection') {
      for (const item of data.cases) {
        const linked = propertiesByCase.get(item.id) ?? [];
        const primary = linked.find(property => data.links.some(link => link.case_id === item.id && link.property_id === property.id && link.is_primary)) ?? linked[0];
        const row: ReportRow = {
          id: item.id, kind: 'Processo', reference: item.reference, title: item.title,
          status: item.status, locality: primary?.locality ?? '', address: primary?.address ?? '',
          date: item.received_at ?? '', secondaryDate: item.due_at ?? '',
        };
        if (matches(row)) output.push(row);
      }
    }
    if (kind !== 'case') {
      for (const item of data.inspections) {
        const parent = caseById.get(item.case_id);
        if (!parent) continue;
        const linked = propertiesByCase.get(parent.id) ?? [];
        const primary = linked.find(property => data.links.some(link => link.case_id === parent.id && link.property_id === property.id && link.is_primary)) ?? linked[0];
        const row: ReportRow = {
          id: item.id, kind: 'Vistoria', reference: parent.reference, title: parent.title,
          status: item.status, locality: primary?.locality ?? '', address: primary?.address ?? '',
          date: item.scheduled_at ?? '', secondaryDate: item.performed_at ?? '',
        };
        if (matches(row)) output.push(row);
      }
    }
    return output.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [dataQuery.data, kind, status, search]);

  const statusOptions = kind === 'case'
    ? Object.entries(caseStatus)
    : kind === 'inspection'
      ? Object.entries(inspectionStatus)
      : [...new Map([...Object.entries(caseStatus), ...Object.entries(inspectionStatus)]).entries()];
  const headers = ['Tipo', 'Referência', 'Processo', 'Estado', 'Localidade', 'Morada', 'Data principal', 'Data secundária'];
  const exportCsv = () => {
    const csv = [headers, ...rows.map(row => [
      row.kind, row.reference, row.title, row.status, row.locality, row.address,
      dateLabel(row.date || null), dateLabel(row.secondaryDate || null),
    ])].map(line => line.map(csvCell).join(';')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'fkt-vistoria-' + new Date().toISOString().slice(0, 10) + '.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <style>{`@media print { .perito-query-no-print { display: none !important; } .perito-query-table { overflow: visible !important; } .perito-query-table table { min-width: 0 !important; width: 100% !important; } .perito-query-table th, .perito-query-table td { padding: 4pt !important; font-size: 9pt !important; } }`}</style>
      <CardHeader>
        <CardTitle>Vistoria — processos e vistorias</CardTitle>
        <CardDescription>Consulte processos, estados e localização dos imóveis associados. Os resultados respeitam o acesso ao módulo e ao espaço de trabalho.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="perito-query-no-print grid gap-3 md:grid-cols-3">
          <div className="space-y-2"><Label>Registos</Label><Select value={kind} onValueChange={value => { setKind(value as typeof kind); setStatus('all'); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Processos e vistorias</SelectItem><SelectItem value="case">Processos</SelectItem><SelectItem value="inspection">Vistorias</SelectItem></SelectContent></Select></div>
          <div className="space-y-2"><Label>Estado</Label><Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem>{statusOptions.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label>Pesquisar</Label><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Referência, processo, localidade ou morada…" /></div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{dataQuery.isLoading ? 'A carregar…' : dataQuery.isError ? 'Não foi possível carregar os dados.' : rows.length + ' registos'}</p>
          <div className="perito-query-no-print flex gap-2"><Button variant="outline" size="sm" onClick={() => window.print()} disabled={dataQuery.isLoading || dataQuery.isError || rows.length === 0}><Printer className="mr-2 h-4 w-4" />Imprimir</Button><Button variant="outline" size="sm" onClick={exportCsv} disabled={dataQuery.isLoading || dataQuery.isError || rows.length === 0}><Download className="mr-2 h-4 w-4" />CSV</Button></div>
        </div>
        {dataQuery.isError ? <p role="alert" className="text-sm text-destructive">A consulta foi recusada ou não pôde ser carregada. Confirme as permissões do módulo Vistoria.</p> : dataQuery.isLoading ? <p className="text-sm text-muted-foreground">A carregar registos…</p> : rows.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Não existem registos para os filtros seleccionados.</p> : (
          <div className="perito-query-table overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead><tr className="border-b text-left">{headers.map(header => <th key={header} className="px-3 py-3 font-medium text-muted-foreground">{header}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.kind + row.id} className="border-b last:border-0"><td className="px-3 py-3">{row.kind}</td><td className="px-3 py-3">{row.reference}</td><td className="px-3 py-3">{row.title}</td><td className="px-3 py-3">{(row.kind === 'Processo' ? caseStatus : inspectionStatus)[row.status] ?? row.status}</td><td className="px-3 py-3">{row.locality || '—'}</td><td className="px-3 py-3">{row.address || '—'}</td><td className="px-3 py-3">{dateLabel(row.date || null) || '—'}</td><td className="px-3 py-3">{dateLabel(row.secondaryDate || null) || '—'}</td></tr>)}</tbody></table></div>
        )}
      </CardContent>
    </Card>
  );
}
