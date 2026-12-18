import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, ClipboardList, Download, Plus } from 'lucide-react';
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

type FleetAssetOption = { id: string; display_name: string };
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
  insert: (values: Record<string, unknown>) => PromiseLike<{ error: { message: string } | null }>;
};
type EventsClient = {
  from: (table: 'fleet_events') => EventsQuery;
  rpc: (fn: 'fkt_fleet_event_economics', args: { _workspace_id: string }) => PromiseLike<{ data: { event_id: string; amount: number | null; currency: string }[] | null; error: { message: string } | null }>;
};
const eventsDb = supabase as unknown as EventsClient;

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
    await Promise.all([queryClient.invalidateQueries({ queryKey: ['fleet-events', workspaceId] }), queryClient.invalidateQueries({ queryKey: ['fleet-odometer-summary', workspaceId] })]);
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
          {canManage && <Button size="sm" onClick={() => setDialogOpen(true)} disabled={assets.length === 0}><Plus className="mr-2 h-4 w-4" />Registar evento</Button>}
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
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                  {event.odometer_reading !== null && <span>Odómetro: {Number(event.odometer_reading).toLocaleString('pt-PT')} km</span>}
                  {canViewEconomics && event.amount != null && <span>Custo: {new Intl.NumberFormat('pt-PT', { style: 'currency', currency: event.currency }).format(Number(event.amount))}</span>}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}</div>}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Registar evento operacional</DialogTitle><DialogDescription>O registo fica associado ao activo e é preservado no histórico. Depois de criado, não pode ser editado nem eliminado nesta versão.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label>Activo *</Label><Select value={assetId} onValueChange={setAssetId}><SelectTrigger><SelectValue placeholder="Seleccionar activo" /></SelectTrigger><SelectContent>{assets.map(asset => <SelectItem key={asset.id} value={asset.id}>{asset.display_name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Tipo de evento *</Label><Select value={eventType} onValueChange={value => setEventType(value as FleetEventType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(eventLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="fleet-event-title">Descrição curta *</Label><Input id="fleet-event-title" value={title} onChange={event => setTitle(event.target.value)} maxLength={180} placeholder="Ex.: Revisão periódica" /></div>
            <div className="space-y-2"><Label htmlFor="fleet-event-date">Data e hora *</Label><Input id="fleet-event-date" type="datetime-local" value={occurredAt} onChange={event => setOccurredAt(event.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label htmlFor="fleet-event-odometer">Odómetro (km)</Label><Input id="fleet-event-odometer" inputMode="decimal" value={odometer} onChange={event => setOdometer(event.target.value)} placeholder="Ex.: 85000" /></div>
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
