import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, ClipboardList, Download, Plus, Upload } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { QueryState } from '@/components/common/QueryState';
import { toast } from 'sonner';
import { parseFleetCsv } from '../lib/parseFleetCsv';
import { downloadFleetImportExample, downloadFleetImportTemplate } from '../lib/fleetImportTemplates';

type FleetAssetOption = { id: string; display_name: string; registration_number?: string | null; internal_reference?: string | null };
type FleetEventType = 'maintenance' | 'breakdown' | 'inspection' | 'refuelling' | 'accident' | 'cleaning' | 'other';
type FleetEvent = {
  id: string;
  asset_id: string;
  event_type: FleetEventType;
  title: string;
  description: string | null;
  occurred_at: string;
  odometer_reading: number | null;
  amount?: number | null;
  currency: string;
  created_at: string;
};
type EventsQuery = PromiseLike<{ data: FleetEvent[] | null; error: { message: string } | null }> & {
  select: (columns: string) => EventsQuery;
  eq: (column: string, value: string) => EventsQuery;
  order: (column: string, options?: { ascending?: boolean }) => EventsQuery;
  insert: (values: Record<string, unknown> | Record<string, unknown>[]) => PromiseLike<{ error: { message: string } | null }>;
};
type EventsClient = {
  from: (table: 'fleet_events') => EventsQuery;
  rpc: (fn: 'fkt_fleet_event_economics', args: { _workspace_id: string }) => PromiseLike<{ data: { event_id: string; amount: number | null; currency: string }[] | null; error: { message: string } | null }>;
};
const eventsDb = supabase as unknown as EventsClient;

type CoreTask = { id: string };
type CoreTaskSelectQuery = PromiseLike<{ data: CoreTask[] | null; error: { message: string } | null }> & {
  select: (columns: string) => CoreTaskSelectQuery;
  eq: (column: string, value: string) => CoreTaskSelectQuery;
};
type CoreTaskClient = {
  from: (table: 'core_tasks') => {
    select: (columns: string) => CoreTaskSelectQuery;
    insert: (values: Record<string, unknown>) => PromiseLike<{ error: { message: string } | null }>;
  };
};
const coreTasksDb = supabase as unknown as CoreTaskClient;

const eventLabels: Record<FleetEventType, string> = {
  maintenance: 'Manutenção',
  breakdown: 'Avaria',
  inspection: 'Inspecção',
  refuelling: 'Abastecimento',
  accident: 'Sinistro',
  cleaning: 'Limpeza',
  other: 'Outro',
};

function localDateTimeValue(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function FleetEventsPanel({ workspaceId, assets, canManage, canViewEconomics, canExport }: {
  workspaceId: string;
  assets: FleetAssetOption[];
  canManage: boolean;
  canViewEconomics: boolean;
  canExport: boolean;
}) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [assetId, setAssetId] = useState('');
  const [eventType, setEventType] = useState<FleetEventType>('maintenance');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [occurredAt, setOccurredAt] = useState(() => localDateTimeValue(new Date()));
  const [odometer, setOdometer] = useState('');
  const [amount, setAmount] = useState('');
  const [filterAssetId, setFilterAssetId] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [importingCsv, setImportingCsv] = useState(false);
  const [taskCreatingId, setTaskCreatingId] = useState<string | null>(null);

  const eventsQuery = useQuery({
    queryKey: ['fleet-events', workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await eventsDb.from('fleet_events')
        .select('id,asset_id,event_type,title,description,occurred_at,odometer_reading,created_at')
        .eq('workspace_id', workspaceId)
        .order('occurred_at', { ascending: false });
      if (error) throw error;
      const events = data ?? [];
      if (!canViewEconomics || events.length === 0) return events;
      const { data: economics, error: economicsError } = await eventsDb.rpc('fkt_fleet_event_economics', { _workspace_id: workspaceId });
      if (economicsError) throw economicsError;
      const byEvent = new Map((economics ?? []).map(item => [item.event_id, item]));
      return events.map(event => ({
        ...event,
        amount: byEvent.get(event.id)?.amount ?? null,
        currency: byEvent.get(event.id)?.currency ?? 'EUR',
      }));
    },
  });

  const createEvent = async () => {
    if (!canManage || !assetId || !title.trim() || !occurredAt) return;
    const parsedAmount = amount.trim() ? Number(amount.replace(',', '.')) : null;
    const parsedOdometer = odometer.trim() ? Number(odometer.replace(',', '.')) : null;
    if (parsedAmount !== null && (!Number.isFinite(parsedAmount) || parsedAmount < 0)) {
      toast.error('Indique um custo válido, igual ou superior a zero.');
      return;
    }
    if (parsedOdometer !== null && (!Number.isFinite(parsedOdometer) || parsedOdometer < 0)) {
      toast.error('Indique uma leitura de odómetro válida.');
      return;
    }
    const { error } = await eventsDb.from('fleet_events').insert({
      workspace_id: workspaceId,
      asset_id: assetId,
      event_type: eventType,
      title: title.trim(),
      description: description.trim() || null,
      occurred_at: new Date(occurredAt).toISOString(),
      odometer_reading: parsedOdometer,
      ...(canViewEconomics ? { amount: parsedAmount } : {}),
      currency: 'EUR',
    });
    if (error) {
      toast.error('Não foi possível registar o evento: ' + error.message);
      return;
    }
    toast.success('Evento registado no histórico do activo.');
    setDialogOpen(false);
    setAssetId('');
    setTitle('');
    setDescription('');
    setOdometer('');
    setAmount('');
    setOccurredAt(localDateTimeValue(new Date()));
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['fleet-events', workspaceId] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-odometer-summary', workspaceId] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-odometer-readings', workspaceId] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-maintenance-summary', workspaceId] }),
    ]);
  };

  const createCoreTask = async (event: FleetEvent) => {
    if (!canManage || taskCreatingId) return;
    setTaskCreatingId(event.id);
    try {
      const existing = await coreTasksDb.from('core_tasks')
        .select('id')
        .eq('workspace_id', workspaceId)
        .eq('related_module', 'fleet')
        .eq('related_record_id', event.id);
      if (existing.error) throw existing.error;
      if ((existing.data ?? []).length > 0) {
        toast.info('Já existe uma tarefa do Core associada a este evento.');
        return;
      }
      const { error } = await coreTasksDb.from('core_tasks').insert({
        workspace_id: workspaceId,
        title: 'Acompanhar evento Fleet: ' + event.title,
        description: [
          'Evento Fleet: ' + eventLabels[event.event_type],
          'Activo: ' + assetName(event.asset_id),
          'Data: ' + new Date(event.occurred_at).toLocaleString('pt-PT'),
          event.odometer_reading !== null ? 'Odómetro: ' + Number(event.odometer_reading).toLocaleString('pt-PT') + ' km' : '',
          event.description?.trim() || '',
        ].filter(Boolean).join('\n'),
        priority: event.event_type === 'breakdown' || event.event_type === 'accident' ? 'high' : 'normal',
        status: 'open',
        related_module: 'fleet',
        related_record_id: event.id,
      });
      if (error) throw error;
      toast.success('Tarefa criada no FKT Core.');
    } catch (error) {
      toast.error('Não foi possível criar a tarefa no Core: ' + (error instanceof Error ? error.message : 'erro desconhecido'));
    } finally {
      setTaskCreatingId(null);
    }
  };

  const importEventsCsv = async (file: File) => {
    if (!canManage) return;
    if (eventsQuery.isLoading || eventsQuery.isError) {
      toast.error('Aguarde pelo carregamento do histórico antes de importar.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('O ficheiro não pode exceder 10 MiB.');
      return;
    }
    setImportingCsv(true);
    try {
      const preview = parseFleetCsv(await file.text());
      const normalize = (value: string) => value.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLocaleLowerCase('pt-PT').replace(/[^a-z0-9]/g, '');
      const aliases: Record<string, string[]> = {
        asset: ['activo', 'ativo', 'viatura', 'matricula', 'registration', 'asset', 'referenciainterna'],
        type: ['tipo', 'tipoevento', 'tipodeevento', 'eventtype'],
        title: ['titulo', 'descricao', 'evento', 'intervencao', 'title', 'description'],
        occurred_at: ['data', 'datahora', 'datadoevento', 'occurredat', 'datetime', 'date'],
        odometer: ['odometro', 'quilometragem', 'km', 'odometer', 'mileage'],
        details: ['detalhes', 'observacoes', 'notas', 'details', 'notes'],
        amount: ['custo', 'valor', 'amount', 'cost'],
      };
      const columns = new Map<string, number>();
      preview.headers.forEach((header, index) => {
        const normalized = normalize(header);
        for (const [field, names] of Object.entries(aliases)) {
          if (!columns.has(field) && names.includes(normalized)) columns.set(field, index);
        }
      });
      const assetColumn = columns.get('asset');
      const titleColumn = columns.get('title');
      const dateColumn = columns.get('occurred_at');
      if (assetColumn === undefined || titleColumn === undefined || dateColumn === undefined) {
        toast.error('O CSV tem de incluir Activo/Matrícula, Evento/Descrição e Data.');
        return;
      }
      const assetIndex = new Map<string, FleetAssetOption[]>();
      assets.forEach(asset => {
        const keys = [asset.display_name, asset.registration_number, asset.internal_reference].filter(Boolean) as string[];
        keys.forEach(value => {
          const key = normalize(value);
          const matches = assetIndex.get(key) ?? [];
          if (!matches.some(item => item.id === asset.id)) assetIndex.set(key, [...matches, asset]);
        });
      });
      const existing = new Set(events.map(event => [event.asset_id, event.event_type, event.title.trim().toLocaleLowerCase('pt-PT'), new Date(event.occurred_at).toISOString()].join('|')));
      const pending = new Set<string>();
      const rows: Record<string, unknown>[] = [];
      let invalid = preview.malformedRows.length;
      let skipped = 0;
      const parseDate = (value: string): string | null => {
        const input = value.trim();
        let match = /^(\\d{4})-(\\d{2})-(\\d{2})(?:[ T](\\d{2}):(\\d{2})(?::(\\d{2}))?)?$/.exec(input);
        if (match) {
          const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4] ?? 0), Number(match[5] ?? 0), Number(match[6] ?? 0));
          if (date.getFullYear() !== Number(match[1]) || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[3]) || Number(match[4] ?? 0) > 23 || Number(match[5] ?? 0) > 59 || Number(match[6] ?? 0) > 59) return null;
          return date.toISOString();
        }
        match = /^(\\d{2})[/.](\\d{2})[/.](\\d{4})(?:[ T](\\d{2}):(\\d{2}))?$/.exec(input);
        if (!match) return null;
        const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]), Number(match[4] ?? 0), Number(match[5] ?? 0));
        if (date.getFullYear() !== Number(match[3]) || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[1]) || Number(match[4] ?? 0) > 23 || Number(match[5] ?? 0) > 59) return null;
        return date.toISOString();
      };
      const typeFor = (value: string): FleetEventType | null => {
        const key = normalize(value);
        const types: Record<string, FleetEventType> = {
          manutencao: 'maintenance', maintenance: 'maintenance', revisao: 'maintenance',
          avaria: 'breakdown', breakdown: 'breakdown',
          inspecao: 'inspection', inspeccao: 'inspection', inspection: 'inspection',
          abastecimento: 'refuelling', fuel: 'refuelling', refuelling: 'refuelling',
          sinistro: 'accident', acidente: 'accident', accident: 'accident',
          limpeza: 'cleaning', cleaning: 'cleaning',
          outro: 'other', other: 'other',
        };
        return types[key] ?? null;
      };
      preview.rows.forEach((values, index) => {
        const line = index + 2;
        if (preview.malformedRows.includes(line)) return;
        const assetKey = normalize(values[assetColumn] ?? '');
        const matches = assetIndex.get(assetKey) ?? [];
        const title = (values[titleColumn] ?? '').trim();
        const occurredAt = parseDate(values[dateColumn] ?? '');
        const type = columns.has('type') ? typeFor(values[columns.get('type')!] ?? '') : 'other';
        if (matches.length !== 1 || !title || title.length > 180 || !occurredAt || !type) { invalid += 1; return; }
        const key = [matches[0].id, type, title.toLocaleLowerCase('pt-PT'), occurredAt].join('|');
        if (existing.has(key) || pending.has(key)) { skipped += 1; return; }
        const odometerText = columns.has('odometer') ? (values[columns.get('odometer')!] ?? '').trim().replace(',', '.') : '';
        const odometerValue = odometerText ? Number(odometerText) : null;
        if (odometerText && (!Number.isFinite(odometerValue) || odometerValue! < 0)) { invalid += 1; return; }
        const amountText = canViewEconomics && columns.has('amount') ? (values[columns.get('amount')!] ?? '').trim().replace(',', '.') : '';
        const amountValue = amountText ? Number(amountText) : null;
        if (amountText && (!Number.isFinite(amountValue) || amountValue! < 0)) { invalid += 1; return; }
        pending.add(key);
        rows.push({
          workspace_id: workspaceId,
          asset_id: matches[0].id,
          event_type: type,
          title,
          description: columns.has('details') ? ((values[columns.get('details')!] ?? '').trim() || null) : null,
          occurred_at: occurredAt,
          odometer_reading: odometerValue,
          ...(canViewEconomics ? { amount: amountValue } : {}),
          currency: 'EUR',
        });
      });
      if (rows.length === 0) {
        toast.error('Não existem eventos válidos para importar. Ignorados: ' + skipped + '; inválidos: ' + invalid + '.');
        return;
      }
      const confirmed = window.confirm('Importar ' + rows.length + ' eventos? Ignorados: ' + skipped + '; inválidos: ' + invalid + '. A importação será registada no histórico e não poderá ser editada ou eliminada.');
      if (!confirmed) return;
      const { error } = await eventsDb.from('fleet_events').insert(rows);
      if (error) {
        toast.error('A importação não foi concluída: ' + error.message);
        return;
      }
      toast.success(rows.length + ' eventos importados. Ignorados: ' + skipped + '; inválidos: ' + invalid + '.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['fleet-events', workspaceId] }),
        queryClient.invalidateQueries({ queryKey: ['fleet-odometer-summary', workspaceId] }),
        queryClient.invalidateQueries({ queryKey: ['fleet-odometer-readings', workspaceId] }),
        queryClient.invalidateQueries({ queryKey: ['fleet-maintenance-summary', workspaceId] }),
      ]);
    } catch (error) {
      toast.error('Não foi possível ler o CSV: ' + (error instanceof Error ? error.message : 'erro desconhecido'));
    } finally {
      setImportingCsv(false);
    }
  };

  const assetName = (id: string) => assets.find(asset => asset.id === id)?.display_name ?? 'Activo não encontrado';
  const events = eventsQuery.data ?? [];
  const filteredEvents = events.filter(event => {
    const eventDate = event.occurred_at.slice(0, 10);
    const searchText = search.trim().toLocaleLowerCase('pt-PT');
    const matchesSearch = !searchText || [event.title, event.description ?? '', assetName(event.asset_id)]
      .some(value => value.toLocaleLowerCase('pt-PT').includes(searchText));
    return (filterAssetId === 'all' || event.asset_id === filterAssetId)
      && (filterType === 'all' || event.event_type === filterType)
      && (!dateFrom || eventDate >= dateFrom)
      && (!dateTo || eventDate <= dateTo)
      && matchesSearch;
  });
  const parsedOdometerForWarning = odometer.trim() ? Number(odometer.replace(',', '.')) : null;
  const odometerWarning = (() => {
    if (!assetId || !occurredAt || parsedOdometerForWarning === null || !Number.isFinite(parsedOdometerForWarning) || parsedOdometerForWarning < 0) return null;
    const readings = events
      .filter(event => event.asset_id === assetId && event.odometer_reading !== null)
      .map(event => ({ date: new Date(event.occurred_at).getTime(), reading: event.odometer_reading as number }))
      .filter(event => Number.isFinite(event.date))
      .sort((a, b) => a.date - b.date);
    const date = new Date(occurredAt).getTime();
    if (!Number.isFinite(date)) return null;
    const previous = [...readings].reverse().find(event => event.date <= date);
    const next = readings.find(event => event.date > date);
    if (previous && parsedOdometerForWarning < previous.reading) {
      return `A leitura indicada (${parsedOdometerForWarning.toLocaleString('pt-PT')} km) é inferior à leitura anterior registada (${previous.reading.toLocaleString('pt-PT')} km). Confirme a data e o valor.`;
    }
    if (next && parsedOdometerForWarning > next.reading) {
      return `A leitura indicada (${parsedOdometerForWarning.toLocaleString('pt-PT')} km) é superior a uma leitura posterior já registada (${next.reading.toLocaleString('pt-PT')} km). Confirme a data e o valor.`;
    }
    return null;
  })();

  const exportEvents = () => {
    if (!canExport || eventsQuery.isError || eventsQuery.isLoading || filteredEvents.length === 0) return;
    const cell = (value: string | number | null | undefined) => {
      let text = value == null ? '' : String(value);
      if (/^[\\s]*[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const headers = ['Data', 'Activo', 'Tipo', 'Evento', 'Descrição', 'Odómetro (km)', ...(canViewEconomics ? ['Custo (EUR)'] : [])];
    const rows = filteredEvents.map(event => [
      new Date(event.occurred_at).toLocaleString('pt-PT'),
      assetName(event.asset_id),
      eventLabels[event.event_type],
      event.title,
      event.description,
      event.odometer_reading,
      ...(canViewEconomics ? [event.amount ?? null] : []),
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map(row => row.map(cell).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fkt-fleet-historico-' + new Date().toISOString().slice(0, 10) + '.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Histórico operacional</h2>
          <p className="text-sm text-muted-foreground">Manutenção, avarias, inspecções e outros eventos associados a cada activo.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canExport && <Button size="sm" variant="outline" onClick={exportEvents} disabled={eventsQuery.isLoading || eventsQuery.isError || filteredEvents.length === 0}><Download className="mr-2 h-4 w-4" />Exportar histórico</Button>}
          {canManage && <Button size="sm" onClick={() => { setAssetId(''); setEventType('maintenance'); setTitle(''); setDescription(''); setOccurredAt(localDateTimeValue(new Date())); setOdometer(''); setAmount(''); setDialogOpen(true); }} disabled={assets.length === 0}><Plus className="mr-2 h-4 w-4" />Registar evento</Button>}
          {canManage && <Button size="sm" variant="outline" onClick={() => downloadFleetImportTemplate('events')}>Modelo CSV de eventos</Button>}
          {canManage && <Button size="sm" variant="secondary" onClick={() => downloadFleetImportExample('events')}>Exemplo fictício de eventos</Button>}
          {canManage && <label className="inline-flex cursor-pointer items-center"><input type="file" accept=".csv,text/csv" className="sr-only" disabled={importingCsv} onChange={event => { const file = event.target.files?.[0]; if (file) void importEventsCsv(file); event.currentTarget.value = ''; }} /><span className="inline-flex h-9 items-center rounded-md border px-3 text-sm hover:bg-accent"><Upload className="mr-2 h-4 w-4" />{importingCsv ? 'A importar…' : 'Importar CSV'}</span></label>}
        </div>
      </div>
      {events.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1 sm:col-span-2 lg:col-span-3">
            <Label htmlFor="fleet-events-search">Pesquisar histórico</Label>
            <Input id="fleet-events-search" placeholder="Evento, activo ou descrição" value={search} onChange={event => setSearch(event.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="fleet-events-filter-asset">Filtrar por activo</Label>
            <Select value={filterAssetId} onValueChange={setFilterAssetId}>
              <SelectTrigger id="fleet-events-filter-asset"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os activos</SelectItem>
                {assets.map(asset => <SelectItem key={asset.id} value={asset.id}>{asset.display_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="fleet-events-date-from">Desde</Label>
            <Input id="fleet-events-date-from" type="date" value={dateFrom} max={dateTo || undefined} onChange={event => setDateFrom(event.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="fleet-events-date-to">Até</Label>
            <Input id="fleet-events-date-to" type="date" min={dateFrom || undefined} value={dateTo} onChange={event => setDateTo(event.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="fleet-events-filter-type">Filtrar por tipo</Label>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger id="fleet-events-filter-type"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os tipos</SelectItem>
                {Object.entries(eventLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
      {eventsQuery.isLoading ? <QueryState loading skeletonRows={2}>{null}</QueryState> :
        eventsQuery.isError ? <p className="text-sm text-destructive">Não foi possível carregar o histórico operacional.</p> :
        events.length === 0 ? <Card><CardContent className="py-8 text-center"><ClipboardList className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" /><p className="font-medium">Ainda não existem eventos</p><p className="mt-1 text-sm text-muted-foreground">Registe uma manutenção, avaria, inspecção ou abastecimento para iniciar o histórico.</p></CardContent></Card> :
        filteredEvents.length === 0 ? <p className="rounded-md border p-4 text-sm text-muted-foreground">Não existem eventos que correspondam à pesquisa e aos filtros seleccionados.</p> :
        <div className="space-y-2">{filteredEvents.map(event => (
          <Card key={event.id}>
            <CardContent className="flex flex-wrap items-start gap-3 p-4">
              <div className="rounded-md bg-muted p-2"><CalendarClock className="h-4 w-4" /></div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><p className="font-medium">{event.title}</p><Badge variant="outline">{eventLabels[event.event_type]}</Badge></div>
                <p className="mt-1 text-xs text-muted-foreground">{assetName(event.asset_id)} · {new Date(event.occurred_at).toLocaleString('pt-PT')}</p>
                {event.description && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{event.description}</p>}
                {canManage && <div className="mt-3"><Button size="sm" variant="outline" onClick={() => void createCoreTask(event)} disabled={taskCreatingId !== null}><ClipboardList className="mr-2 h-4 w-4" />{taskCreatingId === event.id ? 'A criar tarefa…' : 'Criar tarefa Core'}</Button></div>}
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                  {event.odometer_reading !== null && <span>Odómetro: {Number(event.odometer_reading).toLocaleString('pt-PT')} km</span>}
                  {canViewEconomics && event.amount != null && <span>Custo: {new Intl.NumberFormat('pt-PT', { style: 'currency', currency: event.currency }).format(Number(event.amount))}</span>}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}</div>}
      <Dialog open={dialogOpen} onOpenChange={open => { setDialogOpen(open); if (!open) { setAssetId(''); setEventType('maintenance'); setTitle(''); setDescription(''); setOccurredAt(localDateTimeValue(new Date())); setOdometer(''); setAmount(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Registar evento operacional</DialogTitle><DialogDescription>O registo fica associado ao activo e é preservado no histórico. Depois de criado, não pode ser editado nem eliminado nesta versão.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label>Activo *</Label><Select value={assetId} onValueChange={setAssetId}><SelectTrigger><SelectValue placeholder="Seleccionar activo" /></SelectTrigger><SelectContent>{assets.map(asset => <SelectItem key={asset.id} value={asset.id}>{asset.display_name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Tipo de evento *</Label><Select value={eventType} onValueChange={value => setEventType(value as FleetEventType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(eventLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="fleet-event-title">Descrição curta *</Label><Input id="fleet-event-title" value={title} onChange={event => setTitle(event.target.value)} maxLength={180} placeholder="Ex.: Revisão periódica" /></div>
            <div className="space-y-2"><Label htmlFor="fleet-event-date">Data e hora *</Label><Input id="fleet-event-date" type="datetime-local" value={occurredAt} onChange={event => setOccurredAt(event.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label htmlFor="fleet-event-odometer">Odómetro (km)</Label><Input id="fleet-event-odometer" inputMode="decimal" value={odometer} onChange={event => setOdometer(event.target.value)} placeholder="Ex.: 85000" /></div>
              {odometerWarning && <p role="status" className="col-span-2 text-sm text-amber-700">{odometerWarning}</p>}
              {canViewEconomics && <div className="space-y-2"><Label htmlFor="fleet-event-amount">Custo (€)</Label><Input id="fleet-event-amount" inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} placeholder="Ex.: 145,50" /></div>}
            </div>
            <div className="space-y-2"><Label htmlFor="fleet-event-description">Notas e evidência de referência</Label><Textarea id="fleet-event-description" value={description} onChange={event => setDescription(event.target.value)} maxLength={4000} rows={3} placeholder="Descreva o ocorrido e identifique a referência documental, se existir." /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button><Button onClick={() => void createEvent()} disabled={!canManage || !assetId || !title.trim() || !occurredAt}>Guardar no histórico</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
