import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, CheckCircle2, ClipboardList, Download, Pencil, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { QueryState } from '@/components/common/QueryState';
import { toast } from 'sonner';
import { buildFleetMaintenanceCsv } from '../lib/buildFleetMaintenanceCsv';
import { buildFleetMaintenanceCsv } from '../lib/buildFleetMaintenanceCsv';

type AssetOption = { id: string; display_name: string; counter_unit: string | null };
type MaintenancePlan = {
  id: string;
  asset_id: string;
  title: string;
  due_date: string | null;
  due_odometer: number | null;
  notes: string | null;
  status: 'planned' | 'completed' | 'cancelled';
  completed_at: string | null;
  created_at: string;
};
type PlanQuery = PromiseLike<{ data: MaintenancePlan[] | null; error: { message: string } | null }> & {
  select: (columns: string) => PlanQuery;
  eq: (column: string, value: string) => PlanQuery;
  order: (column: string, options?: { ascending?: boolean }) => PlanQuery;
  insert: (values: Record<string, unknown>) => PromiseLike<{ error: { message: string } | null }>;
  update: (values: Record<string, unknown>) => { eq: (column: string, value: string) => { eq: (column: string, value: string) => PromiseLike<{ error: { message: string } | null }> } };
};
type PlanClient = { from: (table: 'fleet_maintenance_plans') => PlanQuery };
const plansDb = supabase as unknown as PlanClient;
type OdometerReading = { asset_id: string; odometer_reading: number | null; occurred_at: string };
type OdometerQuery = PromiseLike<{ data: OdometerReading[] | null; error: { message: string } | null }> & {
  select: (columns: string) => OdometerQuery;
  eq: (column: string, value: string) => OdometerQuery;
  order: (column: string, options?: { ascending?: boolean }) => OdometerQuery;
};
type OdometerClient = { from: (table: 'fleet_events') => OdometerQuery };
const odometerDb = supabase as unknown as OdometerClient;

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

function localDateValue(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function FleetMaintenancePanel({ workspaceId, assets, canManage, canExport }: {
  workspaceId: string;
  assets: AssetOption[];
  canManage: boolean;
  canExport: boolean;
}) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<MaintenancePlan | null>(null);
  const [assetId, setAssetId] = useState('');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueOdometer, setDueOdometer] = useState('');
  const [notes, setNotes] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'planned' | 'upcoming' | 'overdue' | 'completed' | 'cancelled'>('all');
  const [search, setSearch] = useState('');
  const [taskCreatingId, setTaskCreatingId] = useState<string | null>(null);

  const plansQuery = useQuery({
    queryKey: ['fleet-maintenance-plans', workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await plansDb.from('fleet_maintenance_plans')
        .select('id,asset_id,title,due_date,due_odometer,notes,status,completed_at,created_at')
        .eq('workspace_id', workspaceId)
        .order('due_date', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const odometerQuery = useQuery({
    queryKey: ['fleet-odometer-readings', workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await odometerDb.from('fleet_events')
        .select('asset_id,odometer_reading,occurred_at')
        .eq('workspace_id', workspaceId)
        .order('occurred_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const createPlan = async () => {
    if (!canManage || !assetId || !title.trim() || (!dueDate && !dueOdometer.trim())) return;
    const parsedOdometer = dueOdometer.trim() ? Number(dueOdometer.replace(',', '.')) : null;
    if (parsedOdometer !== null && (!Number.isFinite(parsedOdometer) || parsedOdometer < 0)) {
      toast.error('Indique uma leitura de odómetro válida, igual ou superior a zero.');
      return;
    }
    const { error } = await plansDb.from('fleet_maintenance_plans').insert({
      workspace_id: workspaceId,
      asset_id: assetId,
      title: title.trim(),
      due_date: dueDate || null,
      due_odometer: parsedOdometer,
      notes: notes.trim() || null,
      status: 'planned',
    });
    if (error) {
      toast.error('Não foi possível agendar a manutenção: ' + error.message);
      return;
    }
    toast.success('Manutenção agendada.');
    setDialogOpen(false);
    setAssetId('');
    setTitle('');
    setDueDate('');
    setDueOdometer('');
    setNotes('');
    await Promise.all([queryClient.invalidateQueries({ queryKey: ['fleet-maintenance-plans', workspaceId] }), queryClient.invalidateQueries({ queryKey: ['fleet-maintenance-summary', workspaceId] })]);
  };

  const openPlanEditor = (plan: MaintenancePlan) => {
    if (!canManage || plan.status !== 'planned') return;
    setEditingPlan(plan);
    setAssetId(plan.asset_id);
    setTitle(plan.title);
    setDueDate(plan.due_date ?? '');
    setDueOdometer(plan.due_odometer === null ? '' : String(plan.due_odometer));
    setNotes(plan.notes ?? '');
    setDialogOpen(true);
  };

  const savePlanChanges = async () => {
    if (!canManage || !editingPlan || !title.trim() || (!dueDate && !dueOdometer.trim())) return;
    const parsedOdometer = dueOdometer.trim() ? Number(dueOdometer.replace(',', '.')) : null;
    if (parsedOdometer !== null && (!Number.isFinite(parsedOdometer) || parsedOdometer < 0)) {
      toast.error('Indique uma leitura de odómetro válida, igual ou superior a zero.');
      return;
    }
    const { error } = await plansDb.from('fleet_maintenance_plans')
      .update({ title: title.trim(), due_date: dueDate || null, due_odometer: parsedOdometer, notes: notes.trim() || null })
      .eq('id', editingPlan.id)
      .eq('workspace_id', workspaceId);
    if (error) {
      toast.error('Não foi possível actualizar o plano: ' + error.message);
      return;
    }
    toast.success('Plano de manutenção actualizado.');
    setDialogOpen(false);
    setEditingPlan(null);
    setAssetId('');
    setTitle('');
    setDueDate('');
    setDueOdometer('');
    setNotes('');
    await Promise.all([queryClient.invalidateQueries({ queryKey: ['fleet-maintenance-plans', workspaceId] }), queryClient.invalidateQueries({ queryKey: ['fleet-maintenance-summary', workspaceId] })]);
  };

  const updateStatus = async (plan: MaintenancePlan, status: 'completed' | 'cancelled') => {
    if (!canManage || plan.status !== 'planned') return;
    const { error } = await plansDb.from('fleet_maintenance_plans')
      .update({ status, completed_at: status === 'completed' ? new Date().toISOString() : null })
      .eq('id', plan.id)
      .eq('workspace_id', workspaceId);
    if (error) {
      toast.error('Não foi possível actualizar o plano: ' + error.message);
      return;
    }
    toast.success(status === 'completed' ? 'Manutenção marcada como concluída.' : 'Plano de manutenção cancelado.');
    await Promise.all([queryClient.invalidateQueries({ queryKey: ['fleet-maintenance-plans', workspaceId] }), queryClient.invalidateQueries({ queryKey: ['fleet-maintenance-summary', workspaceId] })]);
  };

  const plans = plansQuery.data ?? [];
  const latestOdometerByAsset = new Map<string, OdometerReading>();
  for (const reading of odometerQuery.data ?? []) {
    if (reading.odometer_reading !== null && !latestOdometerByAsset.has(reading.asset_id)) {
      latestOdometerByAsset.set(reading.asset_id, reading);
    }
  }
  const assetName = (id: string) => assets.find(asset => asset.id === id)?.display_name ?? 'Activo não encontrado';
  const createCoreTask = async (plan: MaintenancePlan) => {
    if (!canManage || plan.status !== 'planned' || taskCreatingId) return;
    setTaskCreatingId(plan.id);
    try {
      const existing = await coreTasksDb.from('core_tasks')
        .select('id')
        .eq('workspace_id', workspaceId)
        .eq('related_module', 'fleet')
        .eq('related_record_id', plan.id);
      if (existing.error) throw existing.error;
      if ((existing.data ?? []).length > 0) {
        toast.info('Já existe uma tarefa do Core associada a esta manutenção.');
        return;
      }
      const assetLabel = assetName(plan.asset_id);
      const counterUnit = assets.find(asset => asset.id === plan.asset_id)?.counter_unit?.trim();
      const dueDescription = [
        'Manutenção Fleet: ' + assetLabel,
        plan.due_date ? 'Data prevista: ' + new Date(plan.due_date + 'T00:00:00').toLocaleDateString('pt-PT') : '',
        plan.due_odometer !== null ? 'Leitura de contador prevista: ' + Number(plan.due_odometer).toLocaleString('pt-PT') + (counterUnit ? ' ' + counterUnit : '') : '',
        plan.notes?.trim() || '',
      ].filter(Boolean).join('\n');
      const { error } = await coreTasksDb.from('core_tasks').insert({
        workspace_id: workspaceId,
        title: 'Manutenção: ' + plan.title,
        description: dueDescription,
        due_date: plan.due_date,
        priority: isPlanOverdue(plan) ? 'high' : 'normal',
        status: 'open',
        related_module: 'fleet',
        related_record_id: plan.id,
      });
      if (error) throw error;
      toast.success('Tarefa criada no FKT Core.');
    } catch (error) {
      toast.error('Não foi possível criar a tarefa no Core: ' + (error instanceof Error ? error.message : 'erro desconhecido'));
    } finally {
      setTaskCreatingId(null);
    }
  };

  const exportPlans = () => {
    if (!canExport || plansQuery.isLoading || plansQuery.isError || visiblePlans.length === 0) return;
    const assetsById = new Map(assets.map(asset => [asset.id, {
      display_name: asset.display_name,
      counter_unit: asset.counter_unit,
    }]));
    const latestReadingsByAsset = new Map(
      Array.from(latestOdometerByAsset.entries()).map(([id, reading]) => [id, reading.odometer_reading]),
    );
    const csv = buildFleetMaintenanceCsv(visiblePlans, assetsById, latestReadingsByAsset);
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fkt-fleet-manutencao-filtrada-' + new Date().toISOString().slice(0, 10) + '.csv';
    link.click();
    URL.revokeObjectURL(url);
  };;
  const today = localDateValue(new Date());
  const upcomingLimit = new Date();
  upcomingLimit.setDate(upcomingLimit.getDate() + 30);
  const upcomingThrough = localDateValue(upcomingLimit);
  const isPlanUpcoming = (plan: MaintenancePlan) => plan.status === 'planned'
    && plan.due_date !== null && plan.due_date >= today && plan.due_date <= upcomingThrough;
  const isPlanOverdue = (plan: MaintenancePlan) => {
    if (plan.status !== 'planned') return false;
    const latestReading = latestOdometerByAsset.get(plan.asset_id);
    const dateOverdue = plan.due_date !== null && plan.due_date < today;
    const odometerReached = plan.due_odometer !== null && latestReading !== undefined
      && Number(latestReading.odometer_reading) >= Number(plan.due_odometer);
    return dateOverdue || odometerReached;
  };
  const visiblePlans = plans.filter(plan => {
    const matchesStatus = statusFilter === 'all' || (statusFilter === 'overdue'
      ? isPlanOverdue(plan)
      : statusFilter === 'upcoming'
        ? isPlanUpcoming(plan)
        : plan.status === statusFilter);
    const searchText = search.trim().toLocaleLowerCase('pt-PT');
    const matchesSearch = !searchText || [plan.title, assetName(plan.asset_id), plan.notes ?? '']
      .some(value => value.toLocaleLowerCase('pt-PT').includes(searchText));
    return matchesStatus && matchesSearch;
  });

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Manutenção planeada</h2>
          <p className="text-sm text-muted-foreground">Agende intervenções por data e/ou leitura de odómetro e acompanhe a sua conclusão.</p>
          <p className="mt-1 text-xs text-muted-foreground">{plans.filter(plan => plan.status === 'planned').length} planeada(s) · {plans.filter(isPlanUpcoming).length} nos próximos 30 dias · {plans.filter(isPlanOverdue).length} em atraso · {plans.filter(plan => plan.status === 'completed').length} concluída(s)</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canExport && <Button size="sm" variant="outline" onClick={exportPlans} disabled={plansQuery.isLoading || plansQuery.isError || plans.length === 0}><Download className="mr-2 h-4 w-4" />Exportar planeamento</Button>}
          {canManage && <Button size="sm" onClick={() => { setEditingPlan(null); setAssetId(''); setTitle(''); setDueDate(''); setDueOdometer(''); setNotes(''); setDialogOpen(true); }} disabled={assets.length === 0}><Plus className="mr-2 h-4 w-4" />Agendar manutenção</Button>}
        </div>
      </div>
      {odometerQuery.isError && plans.some(plan => plan.status === 'planned' && plan.due_odometer !== null) && <p role="status" className="rounded-md border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-sm text-amber-800">Não foi possível verificar os limites de odómetro. Os alertas por data continuam disponíveis, mas os planos dependentes de quilometragem podem não estar correctamente classificados.</p>}
      {!plansQuery.isLoading && !plansQuery.isError && plans.length > 0 && <div className="flex flex-wrap items-center gap-2">
        <Input aria-label="Pesquisar manutenção" placeholder="Pesquisar intervenção, activo ou notas" value={search} onChange={event => setSearch(event.target.value)} className="max-w-sm" />
        <Label htmlFor="fleet-maintenance-filter">Mostrar</Label>
        <select id="fleet-maintenance-filter" className="h-9 rounded-md border bg-background px-3 text-sm" value={statusFilter} onChange={event => setStatusFilter(event.target.value as typeof statusFilter)}>
          <option value="all">Todas ({plans.length})</option>
          <option value="planned">Planeadas ({plans.filter(plan => plan.status === 'planned').length})</option>
          <option value="upcoming">Próximas 30 dias ({plans.filter(isPlanUpcoming).length})</option>
          <option value="overdue">Em atraso ({plans.filter(isPlanOverdue).length})</option>
          <option value="completed">Concluídas ({plans.filter(plan => plan.status === 'completed').length})</option>
          <option value="cancelled">Canceladas ({plans.filter(plan => plan.status === 'cancelled').length})</option>
        </select>
      </div>}
      <QueryState
        loading={plansQuery.isLoading}
        error={plansQuery.isError ? 'Não foi possível carregar o planeamento de manutenção.' : null}
        empty={plans.length === 0}
        emptyMessage="Ainda não existem manutenções planeadas."
        onRetry={() => { void plansQuery.refetch(); }}
        skeletonRows={2}
      >
        {visiblePlans.length === 0 ? <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">Não existem manutenções que correspondam à pesquisa e ao filtro seleccionados.</p> :
        <div className="space-y-2">{visiblePlans.map(plan => {
          const latestReading = latestOdometerByAsset.get(plan.asset_id);
          const counterUnit = assets.find(asset => asset.id === plan.asset_id)?.counter_unit?.trim();
          const dateOverdue = plan.due_date !== null && plan.due_date < today;
          const odometerReached = plan.due_odometer !== null && latestReading !== undefined && Number(latestReading.odometer_reading) >= Number(plan.due_odometer);
          const overdue = plan.status === 'planned' && (dateOverdue || odometerReached);
          const overdueReasons = [dateOverdue ? 'data ultrapassada' : '', odometerReached ? 'odómetro atingido' : ''].filter(Boolean).join(' · ');
          return <Card key={plan.id}><CardContent className="flex flex-wrap items-center gap-3 p-4">
            <CalendarClock className="h-4 w-4 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{plan.title}</p>
              <p className="text-sm text-muted-foreground">{assetName(plan.asset_id)}{plan.due_date ? ' · Data: ' + new Date(plan.due_date + 'T00:00:00').toLocaleDateString('pt-PT') : ''}{plan.due_odometer !== null ? ' · Limite do contador: ' + plan.due_odometer.toLocaleString('pt-PT') + (counterUnit ? ' ' + counterUnit : ' (unidade não definida)') : ''}</p>
              {plan.due_odometer !== null && <p className="mt-1 text-xs text-muted-foreground">{latestReading ? 'Última leitura do contador: ' + Number(latestReading.odometer_reading).toLocaleString('pt-PT') + (counterUnit ? ' ' + counterUnit : '') + ' · ' + new Date(latestReading.occurred_at).toLocaleDateString('pt-PT') + (Number(latestReading.odometer_reading) >= Number(plan.due_odometer) ? ' · Limite atingido' : ' · Faltam ' + (Number(plan.due_odometer) - Number(latestReading.odometer_reading)).toLocaleString('pt-PT') + ' unidades') : 'Sem leitura de contador registada.'}</p>}
              {overdue && <p className="mt-1 text-xs font-medium text-destructive">Motivo: {overdueReasons}.</p>}
              {odometerQuery.isError && plan.due_odometer !== null && <p className="mt-1 text-xs text-destructive">Não foi possível verificar o odómetro.</p>}
              {plan.notes && <p className="mt-1 text-xs text-muted-foreground">{plan.notes}</p>}
              {plan.completed_at && <p className="mt-1 text-xs text-muted-foreground">Concluída em {new Date(plan.completed_at).toLocaleString('pt-PT')}</p>}
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={overdue ? 'destructive' : plan.status === 'completed' ? 'default' : 'outline'}>{overdue ? 'Em atraso' : plan.status === 'planned' ? 'Planeada' : plan.status === 'completed' ? 'Concluída' : 'Cancelada'}</Badge>
              {canManage && plan.status === 'planned' && <Button size="sm" variant="ghost" onClick={() => openPlanEditor(plan)}><Pencil className="mr-1 h-3.5 w-3.5" />Editar</Button>}
              {canManage && plan.status === 'planned' && <Button size="sm" variant="outline" onClick={() => void createCoreTask(plan)} disabled={taskCreatingId !== null}><ClipboardList className="mr-1 h-3.5 w-3.5" />{taskCreatingId === plan.id ? 'A criar…' : 'Criar tarefa Core'}</Button>}
              {canManage && plan.status === 'planned' && <Button size="sm" variant="outline" onClick={() => void updateStatus(plan, 'completed')}><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Concluir</Button>}
              {canManage && plan.status === 'planned' && <Button size="sm" variant="ghost" onClick={() => void updateStatus(plan, 'cancelled')}>Cancelar</Button>}
            </div>
          </CardContent></Card>;
        })}</div>}
      </QueryState>
      <Dialog open={dialogOpen} onOpenChange={open => { setDialogOpen(open); if (!open) { setEditingPlan(null); setAssetId(''); setTitle(''); setDueDate(''); setDueOdometer(''); setNotes(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingPlan ? 'Editar manutenção planeada' : 'Agendar manutenção'}</DialogTitle><DialogDescription>{editingPlan ? 'Actualize a intervenção ou reprograme os critérios de vencimento.' : 'Associe a intervenção a um activo e defina pelo menos um critério de vencimento.'}</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Activo</Label><select disabled={!!editingPlan} className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={assetId} onChange={event => setAssetId(event.target.value)}><option value="">Seleccione um activo</option>{assets.map(asset => <option key={asset.id} value={asset.id}>{asset.display_name}</option>)}</select></div>
            <div className="space-y-1"><Label htmlFor="fleet-maintenance-title">Intervenção</Label><Input id="fleet-maintenance-title" value={title} onChange={event => setTitle(event.target.value)} maxLength={180} placeholder="Ex.: revisão periódica" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label htmlFor="fleet-maintenance-date">Data prevista</Label><Input id="fleet-maintenance-date" type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} /></div>
              <div className="space-y-1"><Label htmlFor="fleet-maintenance-odometer">Leitura prevista do contador</Label><Input id="fleet-maintenance-odometer" inputMode="decimal" value={dueOdometer} onChange={event => setDueOdometer(event.target.value)} placeholder="Opcional" /></div>
            </div>
            <p className="text-xs text-muted-foreground">Pode definir uma data, uma leitura do contador ou ambos. A unidade deve corresponder ao contador utilizado pelo activo (por exemplo, quilómetros ou horas de funcionamento).</p>
            <div className="space-y-1"><Label htmlFor="fleet-maintenance-notes">Notas</Label><Textarea id="fleet-maintenance-notes" value={notes} onChange={event => setNotes(event.target.value)} maxLength={2000} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => { setDialogOpen(false); setEditingPlan(null); setAssetId(''); setTitle(''); setDueDate(''); setDueOdometer(''); setNotes(''); }}>Fechar</Button><Button onClick={() => void (editingPlan ? savePlanChanges() : createPlan())} disabled={!assetId || !title.trim() || (!dueDate && !dueOdometer.trim())}>{editingPlan ? 'Guardar alterações' : 'Agendar'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
