import { PageHeader } from '@/modules/experience/components/PageHeader';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useAuth } from '@/contexts/AuthContext';
import { inspectDb } from '../types';
import { InspectRecordEvidenceList } from '../components/InspectRecordEvidenceList';
import { downloadOperationalCsv } from '../utils/exportOperationalCsv';
import { fetchAllPages } from '@/lib/fetchAllPages';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { ArrowLeft, ClipboardCheck, Loader2, Plus, History, ShieldAlert, FileText, Download, RefreshCw } from 'lucide-react';
import './inspect-monitoring-print.css';

// Supabase client and legacy row payloads are not fully represented in the generated Inspect types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = inspectDb as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

function MonitoringWorkspace() {
  const { establishmentId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const fieldMode = searchParams.get('campo') === '1';
  const requestedTaskId = searchParams.get('taskId');
  const { activeModules, isLoading: contextLoading, isError: contextError, isModulesError, error: contextErrorDetails, refetchModules } = useModuloActivo();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [selectedVersionId, setSelectedVersionId] = useState('');
  const [selectedMeasureId, setSelectedMeasureId] = useState('');
  const [selectedParameterId, setSelectedParameterId] = useState('');
  const [areaId, setAreaId] = useState('');
  const [equipmentId, setEquipmentId] = useState('');
  const [controlCode, setControlCode] = useState('');
  const [controlTitle, setControlTitle] = useState('');
  const [controlMethod, setControlMethod] = useState('');
  const [frequencyValue, setFrequencyValue] = useState('1');
  const [frequencyUnit, setFrequencyUnit] = useState('day');
  const [firstDueAt, setFirstDueAt] = useState('');
  const [dueWindow, setDueWindow] = useState('');
  const [assignmentControl, setAssignmentControl] = useState('');
  const [assignmentUser, setAssignmentUser] = useState('');
  const [recordTask, setRecordTask] = useState<Row | null>(null);
  const [observedValue, setObservedValue] = useState('');
  const [observedText, setObservedText] = useState('');
  const [recordComment, setRecordComment] = useState('');
  const [observedAt, setObservedAt] = useState('');
  const [retroactive, setRetroactive] = useState(false);
  const [retroactiveReason, setRetroactiveReason] = useState('');
  const [correctionRecord, setCorrectionRecord] = useState<Row | null>(null);
  const [correctionValue, setCorrectionValue] = useState('');
  const [correctionText, setCorrectionText] = useState('');
  const [correctionComment, setCorrectionComment] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [showPrintReport, setShowPrintReport] = useState(false);

  const establishmentQuery = useQuery({
    queryKey: ['inspect-monitoring-establishment', establishmentId],
    enabled: !!establishmentId && activeModules.includes('inspect'),
    queryFn: async () => {
      const { data, error } = await db.from('inspect_establishments').select('*').eq('id', establishmentId).maybeSingle();
      if (error) throw error;
      return data as Row | null;
    },
  });
  const establishment = establishmentQuery.data;
  const organisationId = establishment?.inspect_organisation_id;

  const membershipQuery = useQuery({
    queryKey: ['inspect-monitoring-membership', establishmentId, user?.id],
    enabled: !!organisationId && !!user?.id,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_establishment_memberships').select('role,status,valid_from,valid_until')
        .eq('establishment_id', establishmentId).eq('user_id', user!.id)
        .eq('status', 'active').lte('valid_from', new Date().toISOString())
        .or('valid_until.is.null,valid_until.gt.' + new Date().toISOString());
      if (error) throw error;
      return data as Row[];
    },
  });
  const roles = membershipQuery.data ?? [];
  const canManage = roles.some(r => r.role === 'manager' || r.role === 'haccp_responsible');
  const canRecord = roles.some(r => ['manager', 'haccp_responsible', 'staff'].includes(r.role));
  const isManager = roles.some(r => r.role === 'manager');

  const versionsQuery = useQuery({
    queryKey: ['inspect-monitoring-published-versions', establishmentId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_food_safety_plan_versions').select('id,plan_id,version_number,status,valid_from')
        .eq('establishment_id', establishmentId).eq('status', 'published').order('version_number', { ascending: false });
      if (error) throw error;
      return data as Row[];
    },
  });
  const plansQuery = useQuery({
    queryKey: ['inspect-monitoring-plans', establishmentId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_food_safety_plans').select('id,code,title').eq('establishment_id', establishmentId);
      if (error) throw error;
      return data as Row[];
    },
  });
  const measuresQuery = useQuery({
    queryKey: ['inspect-monitoring-measures', selectedVersionId],
    enabled: !!selectedVersionId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_control_measures').select('id,description,measure_type,plan_id,plan_version_id')
        .eq('plan_version_id', selectedVersionId).order('created_at');
      if (error) throw error;
      return data as Row[];
    },
  });
  const parametersQuery = useQuery({
    queryKey: ['inspect-monitoring-parameters', selectedVersionId],
    enabled: !!selectedVersionId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_control_parameters').select('*')
        .eq('plan_version_id', selectedVersionId).order('parameter_name');
      if (error) throw error;
      return data as Row[];
    },
  });
  const areasQuery = useQuery({
    queryKey: ['inspect-monitoring-areas', establishmentId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_areas').select('id,name,status').eq('establishment_id', establishmentId).eq('status', 'active').order('name');
      if (error) throw error;
      return data as Row[];
    },
  });
  const equipmentQuery = useQuery({
    queryKey: ['inspect-monitoring-equipment', establishmentId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_equipment').select('id,name,code,area_id,status')
        .eq('establishment_id', establishmentId).eq('status', 'active').order('name');
      if (error) throw error;
      return data as Row[];
    },
  });
  const membershipsQuery = useQuery({
    queryKey: ['inspect-monitoring-team', establishmentId],
    enabled: !!organisationId && canManage,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_establishment_memberships').select('user_id,role,valid_until')
        .eq('establishment_id', establishmentId).is('valid_until', null).order('role');
      if (error) throw error;
      return data as Row[];
    },
  });
  const controlsQuery = useQuery({
    queryKey: ['inspect-monitoring-controls', establishmentId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_monitoring_controls').select('*')
        .eq('establishment_id', establishmentId).order('created_at', { ascending: false });
      if (error) throw error;
      return data as Row[];
    },
  });
  const taskGenerationQuery = useQuery({
    queryKey: ['inspect-monitoring-task-generation', establishmentId],
    enabled: !!organisationId && canManage && !fieldMode,
    queryFn: async () => {
      const from = new Date();
      const through = new Date(from.getTime() + 7 * 86400000);
      const { data, error } = await db.rpc('inspect_generate_monitoring_tasks', {
        _establishment_id: establishmentId, _from: from.toISOString(), _through: through.toISOString(),
      });
      if (error) throw error;
      return data;
    },
    refetchInterval: 60000,
  });
  const tasksQuery = useQuery({
    queryKey: ['inspect-monitoring-tasks', establishmentId],
    enabled: !!organisationId && roles.length > 0 && (fieldMode || !canManage || taskGenerationQuery.isSuccess),
    queryFn: async () => {
      const through = new Date(Date.now() + 7 * 86400000);
      const { data, error } = await db.from('inspect_monitoring_tasks').select('*')
        .eq('establishment_id', establishmentId)
        .gte('scheduled_for', new Date(Date.now() - 14 * 86400000).toISOString())
        .lte('scheduled_for', through.toISOString()).order('scheduled_for');
      if (error) throw error;
      return data as Row[];
    },
    refetchInterval: 60000,
  });
  const recordsQuery = useQuery({
    queryKey: ['inspect-monitoring-records', establishmentId],
    enabled: !!organisationId && roles.length > 0,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_monitoring_records').select('*')
        .eq('establishment_id', establishmentId).order('observed_at', { ascending: false }).limit(30);
      if (error) throw error;
      return data as Row[];
    },
  });

  const versions = versionsQuery.data ?? [];
  const plans = plansQuery.data ?? [];
  const measures = measuresQuery.data ?? [];
  const parameters = parametersQuery.data ?? [];
  const controls = controlsQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];
  const records = recordsQuery.data ?? [];
  const eventsQuery = useQuery({
    queryKey: ['inspect-monitoring-events', establishmentId, records.map(r => r.id).join(',')],
    enabled: records.length > 0,
    queryFn: async () => {
      return fetchAllPages<Row>((from, to) => db.from('inspect_monitoring_record_events').select('*')
        .eq('establishment_id', establishmentId)
        .in('monitoring_record_id', records.map(r => r.id))
        .order('occurred_at', { ascending: false })
        .order('id')
        .range(from, to));
    },
  });
  const pageQueries = [
    establishmentQuery, membershipQuery, versionsQuery, plansQuery, measuresQuery, parametersQuery,
    areasQuery, equipmentQuery, membershipsQuery, controlsQuery, taskGenerationQuery, tasksQuery,
    recordsQuery, eventsQuery,
  ];
  const failedQueries = pageQueries.filter((query) => query.isError);
  const retryFailedQueries = async () => {
    await Promise.all(failedQueries.map((query) => query.refetch()));
  };

  const latestCorrection = (recordId: string) => (eventsQuery.data ?? []).find(e => e.monitoring_record_id === recordId && e.event_type === 'corrected');
  const activeVersion = versions.find(v => v.id === selectedVersionId);
  const selectedMeasure = measures.find(m => m.id === selectedMeasureId);
  const availableParameters = parameters.filter(p => p.control_measure_id === selectedMeasureId);
  const planTitle = (planId: string) => {
    const plan = plans.find(p => p.id === planId);
    return plan ? `${plan.code} · ${plan.title}` : 'Plano HACCP';
  };
  const taskControl = (task: Row) => controls.find(c => c.id === task.monitoring_control_id);
  const controlLocation = (control: Row) => {
    const area = areasQuery.data?.find(a => a.id === control.area_id);
    const equipment = equipmentQuery.data?.find(e => e.id === control.equipment_id);
    return equipment ? equipment.name : area?.name ?? 'Local não identificado';
  };
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['inspect-monitoring-controls', establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-monitoring-tasks', establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-monitoring-records', establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-monitoring-events', establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-monitoring-team', establishmentId] }),
    ]);
  };
  const run = async (action: () => Promise<void>, success: string) => {
    setBusy(true);
    try { await action(); await refresh(); toast({ title: success }); }
    catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      const networkFailure = /failed to fetch|networkerror|load failed|fetch failed|network request failed|timeout|connection|err_internet_disconnected|econnreset|enotfound/i.test(message);
      toast({
        title: networkFailure ? 'Ligação perdida — gravação não confirmada' : 'Não foi possível concluir',
        description: networkFailure
          ? 'O servidor não confirmou o resultado. Recupera a ligação e consulta o registo antes de tentares novamente.'
          : message,
        variant: 'destructive',
      });
    }
    finally { setBusy(false); }
  };

  const createControl = (event: FormEvent) => {
    event.preventDefault();
    if (!organisationId || !activeVersion || !selectedMeasure || !selectedParameterId) return;
    if ((areaId === '') === (equipmentId === '')) return;
    void run(async () => {
      const { error } = await db.from('inspect_monitoring_controls').insert({
        inspect_organisation_id: organisationId, establishment_id: establishmentId,
        plan_id: activeVersion.plan_id, plan_version_id: activeVersion.id,
        control_measure_id: selectedMeasureId, control_parameter_id: selectedParameterId,
        area_id: areaId || null, equipment_id: equipmentId || null,
        control_code: controlCode.trim(), title: controlTitle.trim(), method: controlMethod.trim(),
        frequency_value: Number(frequencyValue), frequency_unit: frequencyUnit,
        first_due_at: new Date(firstDueAt).toISOString(), due_window_minutes: dueWindow ? Number(dueWindow) : null,
      });
      if (error) throw error;
      setControlCode(''); setControlTitle(''); setControlMethod(''); setFrequencyValue('1'); setFirstDueAt(''); setDueWindow('');
    }, 'Controlo criado');
  };

  const createAssignment = (event: FormEvent) => {
    event.preventDefault();
    if (!organisationId || !assignmentControl || !assignmentUser) return;
    void run(async () => {
      const { error } = await db.from('inspect_monitoring_assignments').insert({
        inspect_organisation_id: organisationId, establishment_id: establishmentId,
        monitoring_control_id: assignmentControl, user_id: assignmentUser,
      });
      if (error) throw error;
      setAssignmentControl(''); setAssignmentUser('');
    }, 'Atribuição criada');
  };

  const taskIsOverdue = (task: Row) => task.status === 'missed' || new Date(task.due_until ?? task.scheduled_for).getTime() < Date.now();
  const openRecord = (task: Row) => {
    const overdue = taskIsOverdue(task);
    setRecordTask(task); setObservedValue(''); setObservedText(''); setRecordComment('');
    setObservedAt(overdue ? '' : new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0,16));
    setRetroactive(overdue); setRetroactiveReason('');
  };
  useEffect(() => {
    if (!fieldMode || !requestedTaskId || !canRecord || recordTask?.id === requestedTaskId) return;
    const requestedTask = tasks.find(task => task.id === requestedTaskId && ['pending', 'missed'].includes(task.status));
    if (!requestedTask) return;
    const overdue = requestedTask.status === 'missed' || new Date(requestedTask.due_until ?? requestedTask.scheduled_for).getTime() < Date.now();
    setRecordTask(requestedTask);
    setObservedValue('');
    setObservedText('');
    setRecordComment('');
    setObservedAt(overdue ? '' : new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16));
    setRetroactive(overdue);
    setRetroactiveReason('');
  }, [fieldMode, requestedTaskId, canRecord, tasks, recordTask?.id]);

  const submitRecord = (event: FormEvent) => {
    event.preventDefault();
    if (!recordTask || !observedAt || (taskIsOverdue(recordTask) && (!retroactive || retroactiveReason.trim().length < 3))) return;
    const comparison = recordTask.instruction_snapshot?.comparison_operator;
    void run(async () => {
      const { error } = await db.rpc('inspect_submit_monitoring_record', {
        _task_id: recordTask.id,
        _observed_value: ['lt','lte','eq','gte','gt','between'].includes(comparison) && observedValue !== '' ? Number(observedValue) : null,
        _observed_text: observedText.trim() || null,
        _result_override: null,
        _comment: recordComment.trim() || null,
        _observed_at: new Date(observedAt).toISOString(),
        _is_retroactive: retroactive,
        _retroactive_reason: retroactive ? retroactiveReason.trim() : null,
      });
      if (error) throw error;
      setRecordTask(null);
    }, 'Registo submetido');
  };

  const correctRecord = (event: FormEvent) => {
    event.preventDefault();
    if (!correctionRecord) return;
    const comparison = correctionRecord.parameter_snapshot?.comparison_operator;
    void run(async () => {
      const { error } = await db.rpc('inspect_correct_monitoring_record', {
        _record_id: correctionRecord.id,
        _observed_value: ['lt','lte','eq','gte','gt','between'].includes(comparison) && correctionValue !== '' ? Number(correctionValue) : null,
        _observed_text: correctionText.trim() || null,
        _comment: correctionComment.trim() || null,
        _reason: correctionReason.trim(),
      });
      if (error) throw error;
      setCorrectionRecord(null);
    }, 'Correcção registada no histórico');
  };

  if (contextLoading) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></div>;
  if (contextError) return <div className="mx-auto max-w-2xl p-6"><Card role="alert"><CardHeader><CardTitle>Não foi possível confirmar o acesso ao Inspect</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">{contextErrorDetails instanceof Error ? contextErrorDetails.message : 'Confirme a ligação e tente novamente.'}</p><Button type="button" variant="outline" onClick={() => { if (isModulesError) void refetchModules(); else window.location.reload(); }}>Tentar novamente</Button></CardContent></Card></div>;
  if (!activeModules.includes('inspect')) return <div className="mx-auto max-w-2xl p-6"><Card><CardHeader><CardTitle>Inspect indisponível</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">O módulo Inspect não está activo nesta sessão.</p></CardContent></Card></div>;
  if (establishmentQuery.isLoading || membershipQuery.isLoading || taskGenerationQuery.isLoading) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></div>;
  if (failedQueries.length > 0) return <div className="mx-auto max-w-2xl p-6"><Card role="alert"><CardHeader><CardTitle>Não foi possível carregar a monitorização</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">Uma ou mais consultas falharam. Os dados em falta não serão apresentados como listas vazias.</p><Button type="button" onClick={() => void retryFailedQueries()} disabled={pageQueries.some((query) => query.isFetching)}><RefreshCw className="mr-2 h-4 w-4" />Tentar novamente</Button></CardContent></Card></div>;
  if (!establishment || !activeModules.includes('inspect')) return <div className="mx-auto max-w-2xl p-8"><Card><CardHeader><CardTitle>Monitorização indisponível</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Confirma o estabelecimento, o módulo activo e a atribuição de equipa.</p><Button asChild className="mt-4" variant="outline"><Link to="/inspect">Voltar à carteira</Link></Button></CardContent></Card></div>;
  if (roles.length === 0) return <div className="mx-auto max-w-2xl p-6"><Card><CardHeader><CardTitle>Acesso não atribuído</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">É necessária uma atribuição activa de gerente, responsável HACCP ou colaborador neste estabelecimento.</p></CardContent></Card></div>;

  const numeric = (operator: string) => ['lt','lte','eq','gte','gt','between'].includes(operator);
  if (showPrintReport) {
    return <main className="inspect-print-report">
      <div className="no-print flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setShowPrintReport(false)}><ArrowLeft className="mr-2 h-4 w-4" />Voltar aos registos</Button>
        <Button onClick={() => window.print()}><FileText className="mr-2 h-4 w-4" />Imprimir / Guardar PDF</Button>
      </div>
      <header className="inspect-print-header">
        <p>FKT INSPECT · REGISTOS OPERACIONAIS</p>
        <h1>Relatório de monitorização</h1>
        <h2>{establishment.display_name}</h2>
        <p>Emitido em {new Date().toLocaleString('pt-PT')}</p>
        <p className="inspect-print-note">Este relatório apresenta os últimos {records.length} registos carregados (máximo de 30), sujeitos às permissões de acesso do utilizador. Não representa um arquivo integral do estabelecimento.</p>
      </header>
      <table className="inspect-print-table">
        <thead><tr><th>Data / hora</th><th>Controlo</th><th>Local</th><th>Resultado observado</th><th>Estado</th><th>Observações</th><th>Registado por</th></tr></thead>
        <tbody>{records.map(record => {
          const correction = latestCorrection(record.id);
          const effectiveValue = correction?.new_value?.observed_value ?? correction?.new_value?.observed_text ?? record.observed_value ?? record.observed_text ?? '—';
          const effectiveStatus = correction?.new_value?.result_status ?? record.result_status;
          const control = controls.find(item => item.id === record.monitoring_control_id);
          return <tr key={record.id}>
            <td>{new Date(record.observed_at).toLocaleString('pt-PT')}</td>
            <td>{control?.title ?? record.parameter_snapshot?.parameter_name ?? 'Controlo'}</td>
            <td>{control ? controlLocation(control) : '—'}</td>
            <td>{String(effectiveValue)} {record.unit_code ?? ''}</td>
            <td>{effectiveStatus ?? '—'}</td>
            <td>{correction ? `Correcção: ${correction.reason ?? 'motivo registado'} · ` : ''}{correction?.new_value?.comment ?? record.comment ?? '—'}</td>
            <td>{record.recorded_by ?? '—'}</td>
          </tr>;
        })}</tbody>
      </table>
      {records.length === 0 && <p>Não existem registos disponíveis para este relatório.</p>}
      <footer className="inspect-print-footer">Documento de consulta dos registos de monitorização visíveis ao utilizador. As correcções posteriores são apresentadas como estado efectivo, sem apagar o registo original.</footer>
    </main>;
  }
  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><Button variant="ghost" size="sm" asChild><Link to={fieldMode ? '/inspect/campo' : `/inspect/estabelecimento/${establishmentId}`}><ArrowLeft className="mr-1 h-4 w-4" />{fieldMode ? 'Campo' : 'Estabelecimento'}</Link></Button><PageHeader title={fieldMode ? 'Executar monitorizações' : 'Controlos diários'} description={<>{establishment.display_name}</>} /></div>
        <Badge variant="outline">{canManage ? 'Gestão HACCP' : canRecord ? 'Colaborador' : 'Consulta (só leitura)'}</Badge>
      </div>

      {canRecord && <Card><CardHeader><CardTitle className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5" />{fieldMode ? 'Tarefas para executar' : 'Tarefas previstas'}</CardTitle></CardHeader><CardContent className="space-y-3">
        {tasksQuery.isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : tasks.map(task => {
          const control = taskControl(task);
          const snapshot = task.instruction_snapshot ?? {};
          const isOpen = recordTask?.id === task.id;
          return <div key={task.id} className="rounded-lg border p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-medium">{snapshot.title ?? control?.title ?? 'Controlo'}</p><p className="text-xs text-muted-foreground">{snapshot.control_code ?? control?.control_code} · {control ? controlLocation(control) : 'Local'} · {new Date(task.scheduled_for).toLocaleString('pt-PT')}</p></div><Badge variant={task.status === 'pending' ? 'secondary' : task.status === 'completed' ? 'default' : 'destructive'}>{task.status === 'pending' ? 'Pendente' : task.status === 'completed' ? 'Concluída' : task.status === 'missed' ? 'Atrasada' : task.status}</Badge></div>
            <p className="text-sm text-muted-foreground">{snapshot.parameter_name} · {snapshot.comparison_operator} {snapshot.lower_value ?? snapshot.text_value ?? ''} {snapshot.upper_value ? `– ${snapshot.upper_value}` : ''} {snapshot.unit_code ?? ''}</p>
            {['pending','missed'].includes(task.status) && canRecord && <Button size="sm" className="min-h-11 w-full sm:w-auto" onClick={() => openRecord(task)}>Registar execução</Button>}
            {isOpen && canRecord && <form onSubmit={submitRecord} className="grid gap-2 rounded-md bg-muted/40 p-3">
              {numeric(snapshot.comparison_operator) ? <div className="space-y-1"><Label>Valor observado ({snapshot.unit_code ?? 'unidade não definida'})</Label><Input type="number" step="any" value={observedValue} onChange={e => setObservedValue(e.target.value)} required /></div> : <div className="space-y-1"><Label>Resultado observado</Label><Input value={observedText} onChange={e => setObservedText(e.target.value)} required /></div>}
              <div className="space-y-1"><Label>Data/hora da observação</Label><Input type="datetime-local" value={observedAt} onChange={e => setObservedAt(e.target.value)} required /></div>
              <div className="space-y-1"><Label>Observações</Label><Textarea value={recordComment} onChange={e => setRecordComment(e.target.value)} /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={retroactive} disabled={taskIsOverdue(recordTask)} onChange={e => setRetroactive(e.target.checked)} />Registo retroactivo {taskIsOverdue(recordTask) ? '(obrigatório por atraso)' : ''}</label>
              {retroactive && <div className="space-y-1"><Label>Motivo do registo retroactivo</Label><Input value={retroactiveReason} onChange={e => setRetroactiveReason(e.target.value)} minLength={3} required /></div>}
              <div className="flex flex-col-reverse gap-2 sm:flex-row"><Button className="min-h-11 w-full sm:w-auto" type="submit" disabled={busy || !observedAt || (numeric(snapshot.comparison_operator) ? !observedValue : !observedText.trim()) || (retroactive && retroactiveReason.trim().length<3) || (taskIsOverdue(recordTask) && !retroactive)}>{busy ? "A submeter…" : "Submeter"}</Button><Button className="min-h-11 w-full sm:w-auto" type="button" variant="outline" onClick={() => setRecordTask(null)}>Cancelar</Button></div>
            </form>}
          </div>;
        })}
        {tasks.length === 0 && <p className="text-sm text-muted-foreground">Não existem tarefas previstas nesta janela. Confirma se há controlos activos e uma versão HACCP publicada.</p>}
      </CardContent></Card>}

      {!fieldMode && canManage && <Card><CardHeader><CardTitle className="flex items-center gap-2"><Plus className="h-5 w-5" />Configurar controlo</CardTitle></CardHeader><CardContent>
        <form onSubmit={createControl} className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1 md:col-span-2"><Label>Versão HACCP publicada</Label><Select value={selectedVersionId} onValueChange={v => { setSelectedVersionId(v); setSelectedMeasureId(''); setSelectedParameterId(''); }}><SelectTrigger><SelectValue placeholder="Seleccionar versão publicada" /></SelectTrigger><SelectContent>{versions.map(v => <SelectItem key={v.id} value={v.id}>{planTitle(v.plan_id)} · v{v.version_number}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>Medida de controlo</Label><Select value={selectedMeasureId} onValueChange={v => { setSelectedMeasureId(v); setSelectedParameterId(''); }} disabled={!selectedVersionId}><SelectTrigger><SelectValue placeholder="Seleccionar medida" /></SelectTrigger><SelectContent>{measures.map(m => <SelectItem key={m.id} value={m.id}>{m.description}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>Parâmetro e regra</Label><Select value={selectedParameterId} onValueChange={setSelectedParameterId} disabled={!selectedMeasureId}><SelectTrigger><SelectValue placeholder="Seleccionar parâmetro" /></SelectTrigger><SelectContent>{availableParameters.map(p => <SelectItem key={p.id} value={p.id}>{p.parameter_name} · {p.unit_code ?? 'sem unidade'}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>Código do controlo</Label><Input value={controlCode} onChange={e => setControlCode(e.target.value)} maxLength={40} required /></div>
          <div className="space-y-1"><Label>Título</Label><Input value={controlTitle} onChange={e => setControlTitle(e.target.value)} maxLength={160} required /></div>
          <div className="space-y-1 md:col-span-2"><Label>Método de verificação</Label><Textarea value={controlMethod} onChange={e => setControlMethod(e.target.value)} maxLength={1000} required /></div>
          <div className="space-y-1"><Label>Área</Label><Select value={areaId} onValueChange={v => { setAreaId(v); setEquipmentId(''); }}><SelectTrigger><SelectValue placeholder="Seleccionar área" /></SelectTrigger><SelectContent>{(areasQuery.data ?? []).map(a => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>Equipamento</Label><Select value={equipmentId} onValueChange={v => { setEquipmentId(v); setAreaId(''); }}><SelectTrigger><SelectValue placeholder="Seleccionar equipamento" /></SelectTrigger><SelectContent>{(equipmentQuery.data ?? []).map(e => <SelectItem key={e.id} value={e.id}>{e.name} · {e.code}</SelectItem>)}</SelectContent></Select></div>
          <div className="grid grid-cols-2 gap-2"><div className="space-y-1"><Label>Frequência</Label><Input type="number" min="1" step="1" value={frequencyValue} onChange={e => setFrequencyValue(e.target.value)} required /></div><div className="space-y-1"><Label>Unidade</Label><Select value={frequencyUnit} onValueChange={setFrequencyUnit}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="minute">Minutos</SelectItem><SelectItem value="hour">Horas</SelectItem><SelectItem value="day">Dias</SelectItem><SelectItem value="week">Semanas</SelectItem></SelectContent></Select></div></div>
          <div className="space-y-1"><Label>Primeira execução prevista</Label><Input type="datetime-local" value={firstDueAt} onChange={e => setFirstDueAt(e.target.value)} required /></div>
          <div className="space-y-1"><Label>Janela de execução (minutos, opcional)</Label><Input type="number" min="1" value={dueWindow} onChange={e => setDueWindow(e.target.value)} /></div>
          <div className="md:col-span-2"><Button type="submit" disabled={busy || !selectedVersionId || !selectedMeasureId || !selectedParameterId || !controlCode.trim() || !controlTitle.trim() || !controlMethod.trim() || !firstDueAt || (areaId === '') === (equipmentId === '')}><Plus className="mr-1 h-4 w-4" />Guardar controlo</Button></div>
        </form>
      </CardContent></Card>}

      {!fieldMode && canManage && <Card><CardHeader><CardTitle>Atribuir controlo a colaborador</CardTitle></CardHeader><CardContent><form onSubmit={createAssignment} className="grid gap-3 md:grid-cols-3">
        <Select value={assignmentControl} onValueChange={setAssignmentControl}><SelectTrigger><SelectValue placeholder="Controlo" /></SelectTrigger><SelectContent>{controls.map(c => <SelectItem key={c.id} value={c.id}>{c.control_code} · {c.title}</SelectItem>)}</SelectContent></Select>
        <Select value={assignmentUser} onValueChange={setAssignmentUser}><SelectTrigger><SelectValue placeholder="Membro da equipa" /></SelectTrigger><SelectContent>{(membershipsQuery.data ?? []).map(m => <SelectItem key={m.user_id} value={m.user_id}>{m.user_id.slice(0,8)}… · {m.role}</SelectItem>)}</SelectContent></Select>
        <Button type="submit" disabled={busy || !assignmentControl || !assignmentUser}>Atribuir</Button>
      </form></CardContent></Card>}

      <Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="flex items-center gap-2"><History className="h-5 w-5" />Registos recentes</CardTitle><Button type="button" size="sm" variant="outline" onClick={() => setShowPrintReport(true)} disabled={records.length === 0}><FileText className="mr-2 h-4 w-4" />Relatório / PDF</Button><Button type="button" size="sm" variant="outline" onClick={() => downloadOperationalCsv(`monitorizacao-${establishmentId}-${new Date().toISOString().slice(0, 10)}`, ['Data / hora', 'Controlo', 'Local', 'Valor observado', 'Unidade', 'Estado', 'Observações', 'Motivo da correcção', 'Registado por'], records.map(record => {
            const correction = latestCorrection(record.id);
            const control = controls.find(item => item.id === record.monitoring_control_id);
            const value = correction?.new_value?.observed_value ?? correction?.new_value?.observed_text ?? record.observed_value ?? record.observed_text ?? '';
            return [new Date(record.observed_at).toISOString(), control?.title ?? record.parameter_snapshot?.parameter_name ?? 'Controlo', control ? controlLocation(control) : '', String(value), record.unit_code ?? '', correction?.new_value?.result_status ?? record.result_status ?? '', correction?.new_value?.comment ?? record.comment ?? '', correction?.reason ?? '', record.recorded_by ?? ''];
          }))} disabled={records.length === 0}><Download className="mr-2 h-4 w-4" />Exportar CSV</Button></div></CardHeader><CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">O relatório e o CSV incluem apenas os últimos 30 registos carregados, sujeitos às permissões de acesso.</p>
        {records.map(record => {
          const correction = latestCorrection(record.id);
          const effectiveStatus = correction?.new_value?.result_status ?? record.result_status;
          return <div key={record.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 last:border-0"><div><p className="font-medium">{record.observed_value ?? record.observed_text} {record.unit_code ?? ''}</p><p className="text-xs text-muted-foreground">{new Date(record.observed_at).toLocaleString('pt-PT')} · {effectiveStatus} · actor {record.recorded_by.slice(0,8)}…</p>{correction && <p className="text-xs text-amber-700">Correcção posterior: {correction.new_value?.observed_value ?? correction.new_value?.observed_text} · {correction.new_value?.result_status}</p>}{effectiveStatus === 'deviation' && <Link className="mt-2 inline-flex text-sm font-medium text-destructive underline underline-offset-4" to={`/inspect/nao-conformidades?establishmentId=${encodeURIComponent(establishmentId)}&sourceKind=monitoring_record&sourceRecordId=${encodeURIComponent(record.id)}`}>Registar não conformidade</Link>}</div>{canManage && <Button size="sm" variant="outline" onClick={() => { setCorrectionRecord(record); setCorrectionValue(record.observed_value?.toString() ?? ''); setCorrectionText(record.observed_text ?? ''); setCorrectionComment(record.comment ?? ''); setCorrectionReason(''); }}>Corrigir com histórico</Button>}</div>;
        })}
        <InspectRecordEvidenceList recordKind="monitoring" preferCamera={fieldMode} records={records.map(record => ({ id: record.id, observed_at: record.observed_at }))} />
        {records.length===0 && <p className="text-sm text-muted-foreground">Ainda não existem registos.</p>}
        {correctionRecord && <form onSubmit={correctRecord} className="rounded-lg border p-3 space-y-2"><p className="font-medium">Nova correcção — o registo original não será alterado</p>{numeric(correctionRecord.parameter_snapshot?.comparison_operator) ? <Input aria-label="Novo valor" type="number" step="any" value={correctionValue} onChange={e=>setCorrectionValue(e.target.value)} required /> : <Input aria-label="Novo resultado" value={correctionText} onChange={e=>setCorrectionText(e.target.value)} required />}<Textarea aria-label="Observação da correcção" placeholder="Observação (opcional)" value={correctionComment} onChange={e=>setCorrectionComment(e.target.value)} /><Input aria-label="Motivo da correcção" placeholder="Motivo obrigatório" value={correctionReason} onChange={e=>setCorrectionReason(e.target.value)} minLength={3} required /><div className="flex gap-2"><Button type="submit" disabled={busy || correctionReason.trim().length<3}>Guardar evento de correcção</Button><Button type="button" variant="outline" onClick={()=>setCorrectionRecord(null)}>Cancelar</Button></div></form>}
      </CardContent></Card>

      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-muted-foreground flex gap-2"><ShieldAlert className="h-5 w-5 shrink-0" />A avaliação de cada leitura usa apenas o parâmetro da versão HACCP publicada. Limites e frequências são definidos pelo estabelecimento e validados por profissional competente.</div>
    </div>
  );
}

export default function InspectMonitoring() {
  const [searchParams] = useSearchParams();
  if (searchParams.get('campo') === '1') return <MonitoringWorkspace />;
  return <ProtectedRoute><AppLayout><MonitoringWorkspace /></AppLayout></ProtectedRoute>;
}