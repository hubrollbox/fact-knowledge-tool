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
import { ArrowLeft, Loader2, Plus, ClipboardList, History, ShieldAlert, FileText, Download, RefreshCw } from 'lucide-react';
import './inspect-cleaning-print.css';

// Supabase client and legacy row payloads are not fully represented in the generated Inspect types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = inspectDb as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const taskIsOverdue = (task: Row) => task.status === 'missed' || new Date(task.due_until ?? task.scheduled_for).getTime() < Date.now();

function CleaningWorkspace() {
  const { establishmentId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const fieldMode = searchParams.get('campo') === '1';
  const requestedTaskId = searchParams.get('taskId');
  const { activeModules, isLoading: contextLoading, isError: contextError, isModulesError, error: contextErrorDetails, refetchModules } = useModuloActivo();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [planVersionId, setPlanVersionId] = useState('');
  const [areaId, setAreaId] = useState('');
  const [equipmentId, setEquipmentId] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [method, setMethod] = useState('');
  const [productsDescription, setProductsDescription] = useState('');
  const [frequencyValue, setFrequencyValue] = useState('1');
  const [frequencyUnit, setFrequencyUnit] = useState('day');
  const [firstDueAt, setFirstDueAt] = useState('');
  const [dueWindow, setDueWindow] = useState('');
  const [assignmentPlan, setAssignmentPlan] = useState('');
  const [assignmentUser, setAssignmentUser] = useState('');
  const [activeTask, setActiveTask] = useState<Row | null>(null);
  const [resultStatus, setResultStatus] = useState('completed');
  const [productsUsed, setProductsUsed] = useState('');
  const [methodUsed, setMethodUsed] = useState('');
  const [comment, setComment] = useState('');
  const [performedAt, setPerformedAt] = useState('');
  const [retroactive, setRetroactive] = useState(false);
  const [retroactiveReason, setRetroactiveReason] = useState('');
  const [correctionRecord, setCorrectionRecord] = useState<Row | null>(null);
  const [correctionStatus, setCorrectionStatus] = useState('completed');
  const [correctionProducts, setCorrectionProducts] = useState('');
  const [correctionMethod, setCorrectionMethod] = useState('');
  const [correctionComment, setCorrectionComment] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [showPrintReport, setShowPrintReport] = useState(false);

  const establishmentQuery = useQuery({
    queryKey: ['inspect-cleaning-establishment', establishmentId],
    enabled: !!establishmentId && activeModules.includes('inspect'),
    queryFn: async () => {
      const { data, error } = await db.from('inspect_establishments').select('id,inspect_organisation_id,display_name,status').eq('id', establishmentId).maybeSingle();
      if (error) throw error;
      return data as Row | null;
    },
  });
  const establishment = establishmentQuery.data;
  const organisationId = establishment?.inspect_organisation_id;

  const membershipQuery = useQuery({
    queryKey: ['inspect-cleaning-membership', establishmentId, user?.id],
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
    queryKey: ['inspect-cleaning-published-versions', establishmentId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_food_safety_plan_versions').select('id,plan_id,version_number,status')
        .eq('establishment_id', establishmentId).eq('status', 'published').order('version_number', { ascending: false });
      if (error) throw error;
      return data as Row[];
    },
  });
  const plansQuery = useQuery({
    queryKey: ['inspect-cleaning-plans', establishmentId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_cleaning_plans').select('*')
        .eq('establishment_id', establishmentId).order('created_at', { ascending: false });
      if (error) throw error;
      return data as Row[];
    },
  });
  const areasQuery = useQuery({
    queryKey: ['inspect-cleaning-areas', establishmentId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_areas').select('id,name,status')
        .eq('establishment_id', establishmentId).eq('status', 'active').order('name');
      if (error) throw error;
      return data as Row[];
    },
  });
  const equipmentQuery = useQuery({
    queryKey: ['inspect-cleaning-equipment', establishmentId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_equipment').select('id,name,status')
        .eq('establishment_id', establishmentId).eq('status', 'active').order('name');
      if (error) throw error;
      return data as Row[];
    },
  });
  const membersQuery = useQuery({
    queryKey: ['inspect-cleaning-team', establishmentId],
    enabled: !!organisationId && isManager,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_establishment_memberships').select('user_id,role')
        .eq('establishment_id', establishmentId).eq('role', 'staff').eq('status', 'active')
        .lte('valid_from', new Date().toISOString())
        .or('valid_until.is.null,valid_until.gt.' + new Date().toISOString()).order('role');
      if (error) throw error;
      return data as Row[];
    },
  });
  const assignmentsQuery = useQuery({
    queryKey: ['inspect-cleaning-assignments', establishmentId],
    enabled: !!organisationId && canManage,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_cleaning_assignments').select('*')
        .eq('establishment_id', establishmentId)
        .lte('valid_from', new Date().toISOString())
        .or('valid_until.is.null,valid_until.gt.' + new Date().toISOString());
      if (error) throw error;
      return data as Row[];
    },
  });
  const taskGenerationQuery = useQuery({
    queryKey: ['inspect-cleaning-task-generation', establishmentId],
    enabled: !!organisationId && canManage && !fieldMode,
    queryFn: async () => {
      const from = new Date();
      const through = new Date(from.getTime() + 7 * 86400000);
      const { data, error } = await db.rpc('inspect_generate_cleaning_tasks', {
        _establishment_id: establishmentId, _from: from.toISOString(), _through: through.toISOString(),
      });
      if (error) throw error;
      return data;
    },
    refetchInterval: 60000,
  });
  const tasksQuery = useQuery({
    queryKey: ['inspect-cleaning-tasks', establishmentId, user?.id],
    enabled: !!organisationId && roles.length > 0 && (fieldMode || !canManage || taskGenerationQuery.isSuccess),
    queryFn: async () => {
      const through = new Date(Date.now() + 7 * 86400000);
      const { data, error } = await db.from('inspect_cleaning_tasks').select('*')
        .eq('establishment_id', establishmentId)
        .gte('scheduled_for', new Date(Date.now() - 14 * 86400000).toISOString())
        .lte('scheduled_for', through.toISOString()).order('scheduled_for');
      if (error) throw error;
      return data as Row[];
    },
    refetchInterval: 60000,
  });
  const recordsQuery = useQuery({
    queryKey: ['inspect-cleaning-records', establishmentId],
    enabled: !!organisationId && roles.length > 0,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_cleaning_records').select('*')
        .eq('establishment_id', establishmentId).order('performed_at', { ascending: false }).limit(30);
      if (error) throw error;
      return data as Row[];
    },
  });
  const eventsQuery = useQuery({
    queryKey: ['inspect-cleaning-events', establishmentId, (recordsQuery.data ?? []).map((r: Row) => r.id).join(',')],
    enabled: (recordsQuery.data ?? []).length > 0,
    queryFn: async () => {
      return fetchAllPages<Row>((from, to) => db.from('inspect_cleaning_record_events').select('*')
        .eq('establishment_id', establishmentId)
        .in('cleaning_record_id', (recordsQuery.data ?? []).map((r: Row) => r.id))
        .order('occurred_at', { ascending: false }).order('id')
        .range(from, to));
    },
  });

  const versions = versionsQuery.data ?? [];
  const plans = plansQuery.data ?? [];
  const areas = areasQuery.data ?? [];
  const equipment = equipmentQuery.data ?? [];
  const members = membersQuery.data ?? [];
  const assignments = assignmentsQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];
  const records = recordsQuery.data ?? [];
  const taskPlan = (task: Row) => plans.find(p => p.id === task.cleaning_plan_id);
  const locationName = (plan: Row) => equipment.find(e => e.id === plan.equipment_id)?.name ?? areas.find(a => a.id === plan.area_id)?.name ?? 'Local não identificado';
  const latestCorrection = (recordId: string) => (eventsQuery.data ?? []).find((e: Row) => e.cleaning_record_id === recordId && e.event_type === 'corrected');
  const effectiveRecord = (record: Row) => latestCorrection(record.id)?.new_value ?? record;
  const pageQueries = [
    establishmentQuery, membershipQuery, versionsQuery, plansQuery, areasQuery, equipmentQuery,
    membersQuery, assignmentsQuery, taskGenerationQuery, tasksQuery, recordsQuery, eventsQuery,
  ];
  const failedQueries = pageQueries.filter((query) => query.isError);
  const pageQueriesLoading = pageQueries.some((query) => query.isLoading || query.isFetching);
  const retryFailedQueries = async () => {
    await Promise.all(failedQueries.map((query) => query.refetch()));
  };

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['inspect-cleaning-plans', establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-cleaning-assignments', establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-cleaning-tasks', establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-cleaning-records', establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-cleaning-events', establishmentId] }),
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

  const createPlan = (event: FormEvent) => {
    event.preventDefault();
    const version = versions.find(v => v.id === planVersionId);
    if (!organisationId || !version || (areaId === '') === (equipmentId === '')) return;
    void run(async () => {
      const { error } = await db.from('inspect_cleaning_plans').insert({
        inspect_organisation_id: organisationId, establishment_id: establishmentId,
        plan_id: version.plan_id, plan_version_id: version.id, area_id: areaId || null,
        equipment_id: equipmentId || null, code: code.trim(), name: name.trim(), method: method.trim(),
        products_description: productsDescription.trim() || null,
        frequency_value: Number(frequencyValue), frequency_unit: frequencyUnit,
        first_due_at: new Date(firstDueAt).toISOString(), due_window_minutes: dueWindow ? Number(dueWindow) : null,
      });
      if (error) throw error;
      setCode(''); setName(''); setMethod(''); setProductsDescription('');
    }, 'Plano de higienização criado');
  };

  const assignMember = (event: FormEvent) => {
    event.preventDefault();
    if (!organisationId || !assignmentPlan || !assignmentUser) return;
    void run(async () => {
      const { error } = await db.from('inspect_cleaning_assignments').insert({
        inspect_organisation_id: organisationId, establishment_id: establishmentId,
        cleaning_plan_id: assignmentPlan, user_id: assignmentUser,
      });
      if (error) throw error;
      setAssignmentPlan(''); setAssignmentUser('');
    }, 'Responsável atribuído');
  };

  useEffect(() => {
    if (!fieldMode || !requestedTaskId || !canRecord || activeTask?.id === requestedTaskId) return;
    const requestedTask = tasks.find(task => task.id === requestedTaskId && ['pending', 'missed'].includes(task.status));
    if (!requestedTask) return;
    const overdue = requestedTask.status === 'missed' || new Date(requestedTask.due_until ?? requestedTask.scheduled_for).getTime() < Date.now();
    setActiveTask(requestedTask);
    setPerformedAt(overdue ? '' : new Date().toISOString().slice(0, 16));
    setRetroactive(overdue);
    setRetroactiveReason('');
  }, [fieldMode, requestedTaskId, canRecord, tasks, activeTask?.id]);

  const submitRecord = (event: FormEvent) => {
    event.preventDefault();
    if (!activeTask || !performedAt || (taskIsOverdue(activeTask) && (!retroactive || retroactiveReason.trim().length < 3))) return;
    void run(async () => {
      const { error } = await db.rpc('inspect_submit_cleaning_record', {
        _task_id: activeTask.id, _result_status: resultStatus, _products_used: productsUsed || null,
        _dilution_or_method: methodUsed || null, _comment: comment || null,
        _performed_at: new Date(performedAt).toISOString(),
        _is_retroactive: retroactive, _retroactive_reason: retroactive ? retroactiveReason.trim() : null,
      });
      if (error) throw error;
      setActiveTask(null); setProductsUsed(''); setMethodUsed(''); setComment(''); setRetroactive(false); setRetroactiveReason('');
    }, 'Execução registada');
  };

  const correctRecord = (event: FormEvent) => {
    event.preventDefault();
    if (!correctionRecord) return;
    void run(async () => {
      const { error } = await db.rpc('inspect_correct_cleaning_record', {
        _record_id: correctionRecord.id, _result_status: correctionStatus,
        _products_used: correctionProducts || null, _dilution_or_method: correctionMethod || null,
        _comment: correctionComment || null, _reason: correctionReason,
      });
      if (error) throw error;
      setCorrectionRecord(null); setCorrectionReason('');
    }, 'Correcção guardada no histórico');
  };

  if (contextLoading) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></div>;
  if (contextError) return <div className="mx-auto max-w-2xl p-6"><Card role="alert"><CardHeader><CardTitle>Não foi possível confirmar o acesso ao Inspect</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">{contextErrorDetails instanceof Error ? contextErrorDetails.message : 'Confirme a ligação e tente novamente.'}</p><Button type="button" variant="outline" onClick={() => { if (isModulesError) void refetchModules(); else window.location.reload(); }}>Tentar novamente</Button></CardContent></Card></div>;
  if (!activeModules.includes('inspect')) return <div className="mx-auto max-w-2xl p-6"><Card><CardHeader><CardTitle>Inspect indisponível</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">O módulo Inspect não está activo nesta sessão.</p></CardContent></Card></div>;
  if (failedQueries.length > 0) return <div className="mx-auto max-w-2xl p-6"><Card role="alert"><CardHeader><CardTitle>Não foi possível carregar a higienização</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">Uma ou mais consultas falharam. Os dados em falta não serão apresentados como listas vazias e o relatório fica indisponível até recuperar.</p><Button type="button" onClick={() => void retryFailedQueries()} disabled={pageQueriesLoading}><RefreshCw className="mr-2 h-4 w-4" />Tentar novamente</Button></CardContent></Card></div>;
  if (showPrintReport && pageQueriesLoading) return <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  if (showPrintReport) {
    return <main className="inspect-cleaning-print-report">
      <div className="no-print flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setShowPrintReport(false)}><ArrowLeft className="mr-2 h-4 w-4" />Voltar às execuções</Button>
        <Button onClick={() => window.print()}><FileText className="mr-2 h-4 w-4" />Imprimir / Guardar PDF</Button>
      </div>
      <header className="inspect-cleaning-print-header">
        <p>FKT INSPECT · REGISTOS OPERACIONAIS</p>
        <h1>Relatório de higienização</h1>
        <h2>{establishment?.display_name}</h2>
        <p>Emitido em {new Date().toLocaleString('pt-PT')}</p>
        <p className="inspect-cleaning-print-note">Este relatório apresenta as últimas {records.length} execuções carregadas (máximo de 30), sujeitas às permissões de acesso do utilizador. Não representa um arquivo integral do estabelecimento.</p>
      </header>
      <table className="inspect-cleaning-print-table">
        <thead><tr><th>Data / hora</th><th>Plano</th><th>Local</th><th>Resultado</th><th>Produto</th><th>Método / diluição</th><th>Observações / correcção</th><th>Executante</th></tr></thead>
        <tbody>{records.map(record => {
          const effective = effectiveRecord(record) as Row;
          const correction = latestCorrection(record.id);
          const plan = plans.find(item => item.id === record.cleaning_plan_id);
          const status = effective.result_status ?? record.result_status;
          return <tr key={record.id}>
            <td>{new Date(record.performed_at).toLocaleString('pt-PT')}</td>
            <td>{plan?.name ?? record.instruction_snapshot?.name ?? 'Higienização'}</td>
            <td>{plan ? locationName(plan) : '—'}</td>
            <td>{status === 'completed' ? 'Concluída' : status === 'incomplete' ? 'Incompleta' : status === 'failed' ? 'Falhada' : status ?? '—'}</td>
            <td>{effective.products_used ?? record.products_used ?? '—'}</td>
            <td>{effective.dilution_or_method ?? record.dilution_or_method ?? '—'}</td>
            <td>{correction ? `Correcção: ${correction.reason ?? 'motivo registado'} · ` : ''}{effective.comment ?? record.comment ?? '—'}</td>
            <td>{record.performed_by ?? '—'}</td>
          </tr>;
        })}</tbody>
      </table>
      {records.length === 0 && <p>Não existem execuções disponíveis para este relatório.</p>}
      <footer className="inspect-cleaning-print-footer">Documento de consulta das execuções de higienização visíveis ao utilizador. As correcções posteriores são apresentadas como estado efectivo, sem apagar a execução original.</footer>
    </main>;
  }

  if (establishmentQuery.isLoading || membershipQuery.isLoading || taskGenerationQuery.isLoading) return <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!establishment || roles.length === 0) return <div className="mx-auto max-w-2xl p-4"><Card><CardHeader><CardTitle>Acesso à higienização indisponível</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Confirma a função activa neste estabelecimento. Não foram alterados dados.</p><Button className="mt-4" variant="outline" asChild><Link to={`/inspect/estabelecimento/${establishmentId}`}>Voltar ao estabelecimento</Link></Button></CardContent></Card></div>;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button variant="ghost" size="sm" asChild><Link to={fieldMode ? '/inspect/campo' : `/inspect/estabelecimento/${establishmentId}`}><ArrowLeft className="mr-2 h-4 w-4" />{fieldMode ? 'Campo' : 'Voltar ao estabelecimento'}</Link></Button>
        <p className="text-sm font-medium text-muted-foreground">FKT Inspect · Higienização</p>
        <div className="flex flex-wrap items-center justify-between gap-3"><PageHeader title={<>{establishment.display_name}</>} description={fieldMode ? <>Executar tarefas de higienização atribuídas.</> : <>Planos, tarefas e registos de higienização definidos para este estabelecimento.</>} /><Badge variant="outline">{canManage ? 'Gestão HACCP' : canRecord ? 'Colaborador' : 'Consulta (só leitura)'}</Badge></div>
      </div><Card><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><ClipboardList className="h-5 w-5" />Tarefas previstas</CardTitle></CardHeader><CardContent className="space-y-3">
        {tasksQuery.isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : tasks.map(task => {
          const plan = taskPlan(task); const snapshot = task.instruction_snapshot ?? {}; const open = activeTask?.id === task.id;
          return <div key={task.id} className="space-y-2 rounded-lg border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-medium">{snapshot.name ?? plan?.name ?? 'Higienização'}</p><p className="text-xs text-muted-foreground">{locationName(plan ?? {})} · {new Date(task.scheduled_for).toLocaleString('pt-PT')}</p></div><Badge variant={task.status === 'pending' ? 'secondary' : task.status === 'completed' ? 'default' : 'destructive'}>{task.status === 'pending' ? 'Pendente' : task.status === 'completed' ? 'Executada' : task.status === 'missed' ? 'Atrasada' : task.status}</Badge></div>
            <p className="text-sm text-muted-foreground">{snapshot.method ?? plan?.method}</p>
            {['pending','missed'].includes(task.status) && canRecord && <Button size="sm" className="min-h-11 w-full sm:w-auto" onClick={() => { const overdue = taskIsOverdue(task); setActiveTask(task); setPerformedAt(overdue ? '' : new Date().toISOString().slice(0,16)); setRetroactive(overdue); setRetroactiveReason(''); }}>Registar execução</Button>}
            {open && canRecord && <form onSubmit={submitRecord} className="grid gap-2 rounded-md bg-muted/40 p-3">
              <Label>Resultado</Label><Select value={resultStatus} onValueChange={setResultStatus}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="completed">Concluída</SelectItem><SelectItem value="incomplete">Incompleta</SelectItem><SelectItem value="failed">Falhada</SelectItem></SelectContent></Select>
              <div className="space-y-1"><Label>Produto utilizado (opcional)</Label><Input value={productsUsed} onChange={e => setProductsUsed(e.target.value)} /></div>
              <div className="space-y-1"><Label>Método / diluição efectivamente usados</Label><Textarea value={methodUsed} onChange={e => setMethodUsed(e.target.value)} /></div>
              <div className="space-y-1"><Label>Data/hora da execução</Label><Input type="datetime-local" value={performedAt} onChange={e => setPerformedAt(e.target.value)} required /></div>
              <div className="space-y-1"><Label>Observações {resultStatus !== 'completed' ? '(obrigatórias)' : '(opcional)'}</Label><Textarea value={comment} onChange={e => setComment(e.target.value)} required={resultStatus !== 'completed'} /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={retroactive} disabled={taskIsOverdue(activeTask)} onChange={e => setRetroactive(e.target.checked)} />Registo retroactivo {taskIsOverdue(activeTask) ? '(obrigatório por atraso)' : ''}</label>
              {retroactive && <div className="space-y-1"><Label>Motivo do registo retroactivo</Label><Input value={retroactiveReason} onChange={e => setRetroactiveReason(e.target.value)} minLength={3} required /></div>}
              <div className="flex flex-col-reverse gap-2 sm:flex-row"><Button className="min-h-11 w-full sm:w-auto" type="submit" disabled={busy || !performedAt || (resultStatus !== 'completed' && comment.trim().length < 3) || (retroactive && retroactiveReason.trim().length < 3) || (taskIsOverdue(activeTask) && !retroactive)}>{busy ? "A submeter…" : "Submeter"}</Button><Button className="min-h-11 w-full sm:w-auto" type="button" variant="outline" onClick={() => setActiveTask(null)}>Cancelar</Button></div>
            </form>}
          </div>;
        })}
        {tasks.length === 0 && <p className="text-sm text-muted-foreground">Não existem tarefas nesta janela. Confirma se há planos activos.</p>}
      </CardContent></Card>

<Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="flex items-center gap-2 text-lg"><History className="h-5 w-5" />Execuções recentes</CardTitle><Button type="button" size="sm" variant="outline" onClick={() => setShowPrintReport(true)} disabled={records.length === 0 || pageQueriesLoading || failedQueries.length > 0}><FileText className="mr-2 h-4 w-4" />Relatório / PDF</Button><Button type="button" size="sm" variant="outline" onClick={() => downloadOperationalCsv(`higienizacao-${establishmentId}-${new Date().toISOString().slice(0, 10)}`, ['Data / hora', 'Plano', 'Local', 'Resultado', 'Produto', 'Método / diluição', 'Observações', 'Motivo da correcção', 'Executante'], records.map(record => {
            const effective = effectiveRecord(record) as Row;
            const correction = latestCorrection(record.id);
            const plan = plans.find(item => item.id === record.cleaning_plan_id);
            return [new Date(record.performed_at).toISOString(), plan?.name ?? record.instruction_snapshot?.name ?? 'Higienização', plan ? locationName(plan) : '', effective.result_status ?? record.result_status ?? '', effective.products_used ?? record.products_used ?? '', effective.dilution_or_method ?? record.dilution_or_method ?? '', effective.comment ?? record.comment ?? '', correction?.reason ?? '', record.performed_by ?? ''];
          }))} disabled={records.length === 0}><Download className="mr-2 h-4 w-4" />Exportar CSV</Button></div></CardHeader><CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">O relatório e o CSV incluem apenas os últimos 30 registos carregados, sujeitos às permissões de acesso.</p>
        {records.map(record => {
          const effective = effectiveRecord(record) as Row;
          const correction = latestCorrection(record.id);
          const status = effective.result_status ?? record.result_status;
          return <div key={record.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 last:border-0"><div>
            <p className="font-medium">{status === 'completed' ? 'Concluída' : status === 'incomplete' ? 'Incompleta' : 'Falhada'}</p>
            <p className="text-xs text-muted-foreground">{new Date(record.performed_at).toLocaleString('pt-PT')} · {record.performed_by.slice(0,8)}…</p>
            {(effective.products_used ?? record.products_used) && <p className="text-xs text-muted-foreground">Produto: {effective.products_used ?? record.products_used}</p>}
            {(effective.dilution_or_method ?? record.dilution_or_method) && <p className="text-xs text-muted-foreground">Método: {effective.dilution_or_method ?? record.dilution_or_method}</p>}
            {(effective.comment ?? record.comment) && <p className="text-xs text-muted-foreground">{effective.comment ?? record.comment}</p>}
            {correction && <p className="text-xs text-amber-700">Correcção registada em {new Date(correction.occurred_at).toLocaleString('pt-PT')}: {correction.reason}</p>}
            {(status === 'incomplete' || status === 'failed') && <Link className="mt-2 inline-flex text-sm font-medium text-destructive underline underline-offset-4" to={`/inspect/nao-conformidades?establishmentId=${encodeURIComponent(establishmentId)}&sourceKind=cleaning_record&sourceRecordId=${encodeURIComponent(record.id)}`}>Registar não conformidade</Link>}
          </div>{canManage && <Button size="sm" variant="outline" onClick={() => { setCorrectionRecord(record); setCorrectionStatus(status); setCorrectionProducts(effective.products_used ?? record.products_used ?? ''); setCorrectionMethod(effective.dilution_or_method ?? record.dilution_or_method ?? ''); setCorrectionComment(effective.comment ?? record.comment ?? ''); setCorrectionReason(''); }}>Corrigir com histórico</Button>}</div>;
        })}
        <InspectRecordEvidenceList recordKind="cleaning" preferCamera={fieldMode} records={records.map(record => ({ id: record.id, performed_at: record.performed_at }))} />
        {records.length === 0 && <p className="text-sm text-muted-foreground">Ainda não existem execuções.</p>}
        {correctionRecord && <form onSubmit={correctRecord} className="rounded-lg border p-3 space-y-2"><p className="font-medium">Nova correcção — o original será preservado</p><Select value={correctionStatus} onValueChange={setCorrectionStatus}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="completed">Concluída</SelectItem><SelectItem value="incomplete">Incompleta</SelectItem><SelectItem value="failed">Falhada</SelectItem></SelectContent></Select><Input aria-label="Produto utilizado" placeholder="Produto utilizado" value={correctionProducts} onChange={e => setCorrectionProducts(e.target.value)} /><Textarea aria-label="Método usado" placeholder="Método/diluição" value={correctionMethod} onChange={e => setCorrectionMethod(e.target.value)} /><Textarea aria-label="Observação" placeholder={correctionStatus !== 'completed' ? 'Observação (obrigatória)' : 'Observação'} value={correctionComment} onChange={e => setCorrectionComment(e.target.value)} required={correctionStatus !== 'completed'} /><Input aria-label="Motivo da correcção" placeholder="Motivo obrigatório" value={correctionReason} onChange={e => setCorrectionReason(e.target.value)} minLength={3} required /><div className="flex gap-2"><Button type="submit" disabled={busy || correctionReason.trim().length < 3 || (correctionStatus !== 'completed' && correctionComment.trim().length < 3)}>Guardar correcção</Button><Button type="button" variant="outline" onClick={() => setCorrectionRecord(null)}>Cancelar</Button></div></form>}
      </CardContent></Card>

{canManage && !fieldMode && <Card><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Plus className="h-5 w-5" />Novo plano</CardTitle></CardHeader><CardContent>
        <form onSubmit={createPlan} className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1 md:col-span-2"><Label>Versão HACCP publicada</Label><Select value={planVersionId} onValueChange={setPlanVersionId}><SelectTrigger><SelectValue placeholder="Seleccionar versão publicada" /></SelectTrigger><SelectContent>{versions.map(v => <SelectItem key={v.id} value={v.id}>Versão {v.version_number}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>Código</Label><Input value={code} onChange={e => setCode(e.target.value)} maxLength={40} required /></div>
          <div className="space-y-1"><Label>Designação</Label><Input value={name} onChange={e => setName(e.target.value)} minLength={2} maxLength={160} required /></div>
          <div className="space-y-1 md:col-span-2"><Label>Área</Label><Select value={areaId || 'none'} onValueChange={v => { setAreaId(v === 'none' ? '' : v); setEquipmentId(''); }}><SelectTrigger><SelectValue placeholder="Seleccionar área" /></SelectTrigger><SelectContent><SelectItem value="none">Nenhuma</SelectItem>{areas.map(a => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1 md:col-span-2"><Label>Equipamento (alternativa à área)</Label><Select value={equipmentId || 'none'} onValueChange={v => { setEquipmentId(v === 'none' ? '' : v); setAreaId(''); }}><SelectTrigger><SelectValue placeholder="Seleccionar equipamento" /></SelectTrigger><SelectContent><SelectItem value="none">Nenhum</SelectItem>{equipment.map(e => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1 md:col-span-2"><Label>Método / procedimento</Label><Textarea value={method} onChange={e => setMethod(e.target.value)} minLength={2} maxLength={2000} required /></div>
          <div className="space-y-1 md:col-span-2"><Label>Produtos previstos (descrição livre)</Label><Input value={productsDescription} onChange={e => setProductsDescription(e.target.value)} maxLength={1000} /></div>
          <div className="space-y-1"><Label>Frequência</Label><Input type="number" min="1" step="1" value={frequencyValue} onChange={e => setFrequencyValue(e.target.value)} required /></div>
          <div className="space-y-1"><Label>Unidade</Label><Select value={frequencyUnit} onValueChange={setFrequencyUnit}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="minute">Minutos</SelectItem><SelectItem value="hour">Horas</SelectItem><SelectItem value="day">Dias</SelectItem><SelectItem value="week">Semanas</SelectItem></SelectContent></Select></div>
          <div className="space-y-1"><Label>Primeira execução prevista</Label><Input type="datetime-local" value={firstDueAt} onChange={e => setFirstDueAt(e.target.value)} required /></div>
          <div className="space-y-1"><Label>Janela de execução (minutos, opcional)</Label><Input type="number" min="1" value={dueWindow} onChange={e => setDueWindow(e.target.value)} /></div>
          <div className="md:col-span-2"><Button type="submit" disabled={busy || !planVersionId || (areaId === '') === (equipmentId === '') || Number(frequencyValue) < 1 || !firstDueAt}>Criar plano</Button></div>
        </form>
        {versions.length === 0 && <p className="mt-3 text-sm text-muted-foreground">É necessário existir uma versão HACCP publicada antes de configurar higienização.</p>}
      </CardContent></Card>}

<Card><CardHeader><CardTitle className="text-lg">Planos activos</CardTitle></CardHeader><CardContent className="space-y-3">
        {plans.filter(p => p.is_active).map(plan => <div key={plan.id} className="rounded-lg border p-3"><div className="flex flex-wrap justify-between gap-2"><div><p className="font-medium">{plan.name}</p><p className="text-xs text-muted-foreground">{plan.code} · {locationName(plan)} · cada {plan.frequency_value} {plan.frequency_unit === 'day' ? 'dia(s)' : plan.frequency_unit === 'week' ? 'semana(s)' : plan.frequency_unit === 'hour' ? 'hora(s)' : 'minuto(s)'}</p><p className="mt-1 text-sm text-muted-foreground">{plan.method}</p></div><Badge variant="secondary">Activo</Badge></div></div>)}
        {plans.filter(p => p.is_active).length === 0 && <p className="text-sm text-muted-foreground">Ainda não existem planos activos.</p>}
      </CardContent></Card>

{isManager && !fieldMode && (<Card><CardHeader><CardTitle className="text-lg">Atribuir responsável</CardTitle></CardHeader><CardContent><form onSubmit={assignMember} className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
        <Select value={assignmentPlan} onValueChange={setAssignmentPlan}><SelectTrigger><SelectValue placeholder="Plano" /></SelectTrigger><SelectContent>{plans.filter(p => p.is_active).map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
        <Select value={assignmentUser} onValueChange={setAssignmentUser}><SelectTrigger><SelectValue placeholder="Colaborador" /></SelectTrigger><SelectContent>{members.map(m => <SelectItem key={m.user_id} value={m.user_id}>{m.role} · {m.user_id.slice(0,8)}…</SelectItem>)}</SelectContent></Select>
        <Button type="submit" disabled={busy || !assignmentPlan || !assignmentUser}>Atribuir</Button>
      </form><div className="mt-3 space-y-1">{assignments.map(a => <p key={a.id} className="text-xs text-muted-foreground">{plans.find(p => p.id === a.cleaning_plan_id)?.name ?? 'Plano'} · {a.user_id}</p>)}</div></CardContent></Card>)}

      <div className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-muted-foreground"><ShieldAlert className="h-5 w-5 shrink-0" />O FKT não define produtos, concentrações, tempos de contacto ou frequências universais. Os procedimentos devem corresponder ao plano e às instruções aplicáveis no estabelecimento.</div>
    </div>
  );
}

export default function InspectCleaning() {
  const [searchParams] = useSearchParams();
  if (searchParams.get('campo') === '1') return <CleaningWorkspace />;
  return <ProtectedRoute><AppLayout><CleaningWorkspace /></AppLayout></ProtectedRoute>;
}
