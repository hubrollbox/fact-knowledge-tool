import { PageHeader } from '@/modules/experience/components/PageHeader';
import { FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useAuth } from '@/contexts/AuthContext';
import { inspectDb } from '../types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import { ArrowLeft, ClipboardList, Loader2, Plus, ShieldAlert, History, Send, BadgeCheck, RefreshCw } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = inspectDb as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

function HACCPPlanEditor() {
  const { establishmentId = '' } = useParams();
  const { activeModules } = useModuloActivo();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [publishConfirmation, setPublishConfirmation] = useState('');
  const [editing, setEditing] = useState<{ table: string; id: string; values: Row } | null>(null);
  const [planId, setPlanId] = useState('');
  const [versionId, setVersionId] = useState('');
  const [planCode, setPlanCode] = useState('');
  const [planTitle, setPlanTitle] = useState('');
  const [planScope, setPlanScope] = useState('');
  const [versionNote, setVersionNote] = useState('');
  const [processCode, setProcessCode] = useState('');
  const [processName, setProcessName] = useState('');
  const [processDescription, setProcessDescription] = useState('');
  const [stepCode, setStepCode] = useState('');
  const [stepName, setStepName] = useState('');
  const [stepDescription, setStepDescription] = useState('');
  const [stepProcessId, setStepProcessId] = useState('');
  const [hazardStepId, setHazardStepId] = useState('');
  const [hazardCategory, setHazardCategory] = useState('biological');
  const [hazardDescription, setHazardDescription] = useState('');
  const [hazardCause, setHazardCause] = useState('');
  const [hazardDecision, setHazardDecision] = useState('pending');
  const [measureHazardId, setMeasureHazardId] = useState('');
  const [measureType, setMeasureType] = useState('prerequisite');
  const [measureDescription, setMeasureDescription] = useState('');
  const [measureRole, setMeasureRole] = useState('');
  const [parameterMeasureId, setParameterMeasureId] = useState('');
  const [parameterCode, setParameterCode] = useState('');
  const [parameterName, setParameterName] = useState('');
  const [operator, setOperator] = useState('lte');
  const [lowerValue, setLowerValue] = useState('');
  const [upperValue, setUpperValue] = useState('');
  const [textValue, setTextValue] = useState('');
  const [unitCode, setUnitCode] = useState('');
  const [limitClass, setLimitClass] = useState('internal');
  const [sourceReference, setSourceReference] = useState('');
  const [sourceVersion, setSourceVersion] = useState('');
  const [applicability, setApplicability] = useState('');

  const establishmentQuery = useQuery({
    queryKey: ['inspect-establishment', establishmentId],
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
    queryKey: ['inspect-haccp-membership', establishmentId, user?.id],
    enabled: !!organisationId && !!user?.id,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_establishment_memberships').select('role,valid_until').eq('establishment_id', establishmentId).eq('user_id', user!.id).is('valid_until', null);
      if (error) throw error;
      return data as Row[];
    },
  });
  const roles = membershipQuery.data ?? [];
  const canEdit = roles.some(r => r.role === 'manager' || r.role === 'haccp_responsible');

  const plansQuery = useQuery({
    queryKey: ['inspect-haccp-plans', establishmentId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_food_safety_plans').select('*').eq('establishment_id', establishmentId).order('created_at', { ascending: false });
      if (error) throw error;
      return data as Row[];
    },
  });
  const versionsQuery = useQuery({
    queryKey: ['inspect-haccp-versions', planId],
    enabled: !!planId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_food_safety_plan_versions').select('*').eq('plan_id', planId).order('version_number', { ascending: false });
      if (error) throw error;
      return data as Row[];
    },
  });
  const eventsQuery = useQuery({
    queryKey: ['inspect-haccp-events', versionId],
    enabled: !!versionId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_haccp_version_events').select('*')
        .eq('plan_version_id', versionId).order('created_at', { ascending: false });
      if (error) throw error;
      return data as Row[];
    },
  });
  const processesQuery = useQuery({
    queryKey: ['inspect-haccp-processes', versionId],
    enabled: !!versionId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_processes').select('*').eq('plan_version_id', versionId).order('sequence_no');
      if (error) throw error;
      return data as Row[];
    },
  });
  const stepsQuery = useQuery({
    queryKey: ['inspect-haccp-steps', versionId],
    enabled: !!versionId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_process_steps').select('*').eq('plan_version_id', versionId).order('sequence_no');
      if (error) throw error;
      return data as Row[];
    },
  });
  const hazardsQuery = useQuery({
    queryKey: ['inspect-haccp-hazards', versionId],
    enabled: !!versionId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_hazards').select('*').eq('plan_version_id', versionId).order('created_at');
      if (error) throw error;
      return data as Row[];
    },
  });
  const measuresQuery = useQuery({
    queryKey: ['inspect-haccp-measures', versionId],
    enabled: !!versionId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_control_measures').select('*').eq('plan_version_id', versionId).order('created_at');
      if (error) throw error;
      return data as Row[];
    },
  });
  const parametersQuery = useQuery({
    queryKey: ['inspect-haccp-parameters', versionId],
    enabled: !!versionId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_control_parameters').select('*').eq('plan_version_id', versionId).order('parameter_name');
      if (error) throw error;
      return data as Row[];
    },
  });

  const plans = plansQuery.data ?? [];
  const versions = versionsQuery.data ?? [];
  const processes = processesQuery.data ?? [];
  const steps = stepsQuery.data ?? [];
  const hazards = hazardsQuery.data ?? [];
  const measures = measuresQuery.data ?? [];
  const parameters = parametersQuery.data ?? [];
  const selectedPlan = plans.find(p => p.id === planId);
  const selectedVersion = versions.find(v => v.id === versionId);
  const hasOpenVersionCycle = versions.some(v => ['draft', 'in_review', 'approved'].includes(v.status));
  const pageQueries = [
    establishmentQuery, membershipQuery, plansQuery, versionsQuery, eventsQuery,
    processesQuery, stepsQuery, hazardsQuery, measuresQuery, parametersQuery,
  ];
  const failedQueries = pageQueries.filter((query) => query.isError);
  const pageQueriesLoading = pageQueries.some((query) => query.isLoading);
  const retryFailedQueries = async () => {
    await Promise.all(failedQueries.map((query) => query.refetch()));
  };
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['inspect-haccp-plans', establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-haccp-versions', planId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-haccp-processes', versionId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-haccp-steps', versionId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-haccp-hazards', versionId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-haccp-measures', versionId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-haccp-parameters', versionId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-haccp-events', versionId] }),
    ]);
  };
  const run = async (action: () => Promise<void>, success: string) => {
    setBusy(true);
    try { await action(); await refresh(); toast({ title: success }); }
    catch (error) {
      await queryClient.invalidateQueries({ queryKey: ['inspect-haccp-plans', establishmentId] });
      await queryClient.invalidateQueries({ queryKey: ['inspect-haccp-versions'] });
      toast({ title: 'Não foi possível guardar', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
    finally { setBusy(false); }
  };
  const scope = () => ({ inspect_organisation_id: organisationId, establishment_id: establishmentId, plan_id: planId, plan_version_id: versionId });
  const submitForReview = () => {
    if (!selectedVersion || selectedVersion.status !== 'draft' || !canEdit) return;
    void run(async () => {
      const { error } = await db.rpc('inspect_submit_haccp_version', { _version_id: versionId });
      if (error) throw error;
    }, 'Versão submetida para revisão independente');
  };
  const approveAndPublish = () => {
    if (!selectedVersion || selectedVersion.status !== 'in_review' || !canEdit || (selectedVersion.prepared_by === user?.id || selectedVersion.submitted_by === user?.id)) return;
    void run(async () => {
      const { error } = await db.rpc('inspect_approve_publish_haccp_version', { _version_id: versionId });
      if (error) throw error;
      setPublishDialogOpen(false);
      setPublishConfirmation('');
    }, 'Versão aprovada e publicada');
  };
  const eventLabels: Record<string, string> = {
    submitted_for_review: 'Submetida para revisão',
    approved: 'Aprovada',
    published: 'Publicada',
    superseded: 'Substituída por nova versão',
  };

  const editFields: Record<string, Array<{ key: string; label: string; kind?: 'long' | 'number' | 'select'; options?: Array<[string, string]> }>> = {
    inspect_food_safety_plans: [
      { key: 'title', label: 'Designação' },
      { key: 'scope_description', label: 'Âmbito e actividade', kind: 'long' },
    ],
    inspect_food_safety_plan_versions: [
      { key: 'version_note', label: 'Nota da versão', kind: 'long' },
      { key: 'valid_from', label: 'Válida desde' }, { key: 'valid_until', label: 'Válida até' },
      { key: 'external_validator_name', label: 'Validador externo' },
      { key: 'external_validator_qualification', label: 'Qualificação do validador' },
    ],
    inspect_processes: [
      { key: 'code', label: 'Código' }, { key: 'name', label: 'Nome' }, { key: 'description', label: 'Descrição', kind: 'long' },
    ],
    inspect_process_steps: [
      { key: 'step_code', label: 'Código' }, { key: 'name', label: 'Nome' }, { key: 'description', label: 'Descrição', kind: 'long' },
    ],
    inspect_hazards: [
      { key: 'hazard_category', label: 'Categoria', kind: 'select', options: [['biological','Biológico'],['chemical','Químico'],['physical','Físico'],['allergen','Alergénios'],['other','Outro']] },
      { key: 'description', label: 'Perigo identificado', kind: 'long' }, { key: 'cause', label: 'Causa' },
      { key: 'severity_basis', label: 'Fundamento da gravidade' }, { key: 'likelihood_basis', label: 'Fundamento da probabilidade' },
      { key: 'risk_assessment', label: 'Avaliação do risco', kind: 'long' },
      { key: 'significance_decision', label: 'Decisão', kind: 'select', options: [['pending','Pendente'],['significant','Significativo'],['not_significant','Não significativo']] },
      { key: 'decision_justification', label: 'Justificação da decisão', kind: 'long' },
    ],
    inspect_control_measures: [
      { key: 'measure_type', label: 'Tipo', kind: 'select', options: [['prerequisite','Pré-requisito'],['operational_prerequisite','Pré-requisito operacional'],['ccp','PCC'],['other','Outra']] },
      { key: 'description', label: 'Medida de controlo', kind: 'long' }, { key: 'responsible_role', label: 'Função responsável' },
      { key: 'verification_method', label: 'Método de verificação', kind: 'long' }, { key: 'corrective_reference', label: 'Referência para acção correctiva', kind: 'long' },
    ],
    inspect_control_parameters: [
      { key: 'parameter_code', label: 'Código' }, { key: 'parameter_name', label: 'Parâmetro' },
      { key: 'comparison_operator', label: 'Operador', kind: 'select', options: [['lt','Inferior a'],['lte','Inferior ou igual a'],['eq','Igual a'],['gte','Superior ou igual a'],['gt','Superior a'],['between','Entre'],['text_equals','Texto igual a'],['presence','Presença']] },
      { key: 'lower_value', label: 'Valor inferior / único', kind: 'number' }, { key: 'upper_value', label: 'Valor superior', kind: 'number' },
      { key: 'text_value', label: 'Valor textual' }, { key: 'unit_code', label: 'Unidade' },
      { key: 'limit_class', label: 'Classificação', kind: 'select', options: [['legal','Legal'],['guidance','Orientação'],['validated_plan','Plano validado'],['internal','Interno']] },
      { key: 'source_reference', label: 'Fonte / referência' }, { key: 'source_version', label: 'Versão da fonte' },
      { key: 'applicability', label: 'Aplicabilidade', kind: 'long' },
    ],
  };
  const beginEdit = (table: string, row: Row) => setEditing({
    table, id: row.id,
    values: Object.fromEntries((editFields[table] ?? []).map(field => [field.key, row[field.key] ?? ''])),
  });
  const saveEdit = (event: FormEvent) => {
    event.preventDefault();
    if (!editing || !canEdit || !organisationId || !establishmentId || selectedVersion?.status !== 'draft') return;
    void run(async () => {
      const fields = editFields[editing.table] ?? [];
      const values: Row = {};
      for (const field of fields) {
        const raw = editing.values[field.key];
        values[field.key] = field.kind === 'number' ? (raw === '' ? null : Number(raw)) : (raw === '' ? null : raw);
      }
      let query = db.from(editing.table).update(values)
        .eq('id', editing.id)
        .eq('inspect_organisation_id', organisationId)
        .eq('establishment_id', establishmentId);
      if (editing.table !== 'inspect_food_safety_plans') {
        query = query.eq(
          editing.table === 'inspect_food_safety_plan_versions' ? 'plan_id' : 'plan_version_id',
          editing.table === 'inspect_food_safety_plan_versions' ? planId : versionId,
        );
      }
      const { error } = await query;
      if (error) throw error;
      setEditing(null);
    }, 'Alterações guardadas no rascunho');
  };
  const renderEditForm = (table: string, row: Row) => editing?.table === table && editing.id === row.id ? (
    <form onSubmit={saveEdit} className="mt-3 space-y-3 rounded-md border bg-muted/20 p-3">
      <div className="grid gap-3 md:grid-cols-2">
        {(editFields[table] ?? []).map(field => (
          <div key={field.key} className={field.kind === 'long' ? 'md:col-span-2' : ''}>
            <Label htmlFor={`haccp-edit-${table}-${row.id}-${field.key}`}>{field.label}</Label>
            {field.kind === 'select' ? (
              <Select value={String(editing.values[field.key] ?? '')} onValueChange={value => setEditing(current => current ? { ...current, values: { ...current.values, [field.key]: value } } : current)}>
                <SelectTrigger id={`haccp-edit-${table}-${row.id}-${field.key}`}><SelectValue /></SelectTrigger><SelectContent>{(field.options ?? []).map(([value,label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
              </Select>
            ) : field.kind === 'long' ? (
              <Textarea id={`haccp-edit-${table}-${row.id}-${field.key}`} value={String(editing.values[field.key] ?? '')} onChange={event => setEditing(current => current ? { ...current, values: { ...current.values, [field.key]: event.target.value } } : current)} maxLength={2000} />
            ) : (
              <Input id={`haccp-edit-${table}-${row.id}-${field.key}`} type={field.kind === 'number' ? 'number' : 'text'} step={field.kind === 'number' ? '0.0001' : undefined} value={String(editing.values[field.key] ?? '')} onChange={event => setEditing(current => current ? { ...current, values: { ...current.values, [field.key]: event.target.value } } : current)} />
            )}
          </div>
        ))}
      </div>
      <div className="flex gap-2"><Button type="submit" size="sm" disabled={busy}>Guardar alterações</Button><Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)} disabled={busy}>Cancelar</Button></div>
    </form>
  ) : null;
  const renderEditAction = (table: string, row: Row) => canEdit && selectedVersion?.status === 'draft' ? (
    <Button type="button" size="sm" variant="ghost" onClick={() => beginEdit(table, row)}>Editar</Button>
  ) : null;


  const createPlan = (event: FormEvent) => {
    event.preventDefault();
    if (!organisationId || !canEdit) return;
    void run(async () => {
      const { data, error } = await db.rpc('inspect_create_haccp_plan', {
        _organisation_id: organisationId,
        _establishment_id: establishmentId,
        _plan_code: planCode.trim(),
        _title: planTitle.trim(),
        _scope_description: planScope.trim() || null,
      });
      if (error) throw error;
      const created = data as Row;
      setPlanCode(''); setPlanTitle(''); setPlanScope('');
      setPlanId(created.plan_id); setVersionId(created.version_id);
    }, 'Plano e versão inicial criados em rascunho');
  };
  const createVersion = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedPlan || !canEdit) return;
    void run(async () => {
      const { data, error } = await db.rpc('inspect_create_haccp_version', {
        _plan_id: selectedPlan.id,
        _version_note: versionNote.trim() || null,
      });
      if (error) throw error;
      setVersionNote(''); setVersionId(data as string);
    }, 'Nova versão criada em rascunho');
  };
  const submit = (table: string, values: Row, success: string, reset: () => void) => (event: FormEvent) => {
    event.preventDefault();
    if (!canEdit || !selectedVersion || selectedVersion.status !== 'draft') return;
    void run(async () => {
      const { error } = await db.from(table).insert({ ...scope(), ...values });
      if (error) throw error;
      reset();
    }, success);
  };
  const addProcess = submit('inspect_processes', { code: processCode.trim(), name: processName.trim(), description: processDescription.trim() || null, sequence_no: processes.length + 1 }, 'Processo registado', () => { setProcessCode(''); setProcessName(''); setProcessDescription(''); });
  const addStep = submit('inspect_process_steps', { process_id: stepProcessId, step_code: stepCode.trim(), name: stepName.trim(), description: stepDescription.trim() || null, sequence_no: steps.length + 1 }, 'Etapa registada', () => { setStepCode(''); setStepName(''); setStepDescription(''); });
  const addHazard = submit('inspect_hazards', { process_step_id: hazardStepId, hazard_category: hazardCategory, description: hazardDescription.trim(), cause: hazardCause.trim() || null, significance_decision: hazardDecision }, 'Perigo registado', () => { setHazardDescription(''); setHazardCause(''); });
  const addMeasure = submit('inspect_control_measures', { hazard_id: measureHazardId, measure_type: measureType, description: measureDescription.trim(), responsible_role: measureRole.trim() || null }, 'Medida de controlo registada', () => { setMeasureDescription(''); setMeasureRole(''); });
  const addParameter = submit('inspect_control_parameters', {
    control_measure_id: parameterMeasureId, parameter_code: parameterCode.trim(), parameter_name: parameterName.trim(),
    comparison_operator: operator, lower_value: lowerValue === '' ? null : Number(lowerValue),
    upper_value: upperValue === '' ? null : Number(upperValue), text_value: textValue.trim() || null,
    unit_code: unitCode.trim() || null, limit_class: limitClass, source_reference: sourceReference.trim() || null,
    source_version: sourceVersion.trim() || null, applicability: applicability.trim() || null,
  }, 'Parâmetro registado', () => { setParameterCode(''); setParameterName(''); setLowerValue(''); setUpperValue(''); setTextValue(''); setUnitCode(''); setSourceReference(''); setSourceVersion(''); setApplicability(''); });

  if (!activeModules.includes('inspect')) return <div className="p-8">O FKT Inspect tem de estar activo para aceder a esta área.</div>;
  if (pageQueriesLoading) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></div>;
  if (failedQueries.length > 0) return <div className="mx-auto max-w-2xl p-6"><Card role="alert"><CardHeader><CardTitle>Não foi possível carregar o plano HACCP</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">Uma ou mais consultas falharam. O conteúdo em falta não será apresentado como se estivesse vazio.</p><Button type="button" onClick={() => void retryFailedQueries()} disabled={pageQueries.some((query) => query.isFetching)}><RefreshCw className="mr-2 h-4 w-4" />Tentar novamente</Button></CardContent></Card></div>;
  if (!establishment) return <p className="p-8">Estabelecimento não encontrado ou sem acesso.</p>;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><Button variant="ghost" size="sm" asChild><Link to={`/inspect/estabelecimento/${establishmentId}`}><ArrowLeft className="mr-2 h-4 w-4" />Voltar ao estabelecimento</Link></Button><p className="mt-3 text-sm text-muted-foreground">FKT Inspect · HACCP</p><PageHeader title="Planos de segurança alimentar" description={<>{establishment.display_name}</>} /></div>
        <div className="rounded-md border px-3 py-2 text-sm"><span className="font-medium">Estado:</span> {selectedVersion?.status === 'draft' ? 'Rascunho editável' : selectedVersion?.status ?? 'Sem versão seleccionada'}</div>
      </div>
      {!canEdit && <div role="status" className="flex gap-2 rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground"><ShieldAlert className="h-4 w-4 shrink-0" />Acesso de consulta. Só gerente e responsável HACCP podem criar ou editar o plano.</div>}
      {membershipQuery.isError && <p className="text-sm text-destructive">Não foi possível confirmar o teu papel neste estabelecimento. A edição fica bloqueada.</p>}
      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><ClipboardList className="h-5 w-5" /> Planos</CardTitle></CardHeader><CardContent className="space-y-4">
          <div className="space-y-2">{plans.map(p => <button key={p.id} type="button" onClick={() => { setPlanId(p.id); setVersionId(''); }} className={`w-full rounded-md border p-3 text-left ${planId === p.id ? 'border-primary bg-muted/50' : 'hover:bg-muted/30'}`}><span className="block font-medium">{p.title}</span><span className="text-xs text-muted-foreground">{p.plan_code} · {p.status}</span></button>)}{plans.length === 0 && <p className="text-sm text-muted-foreground">Ainda não existem planos neste estabelecimento.</p>}</div>
          {canEdit && (
          <form onSubmit={createPlan} className="space-y-2 border-b pb-4">
            <Label htmlFor="haccp-plan-code">Código do plano</Label><Input id="haccp-plan-code" value={planCode} onChange={e => setPlanCode(e.target.value)} maxLength={40} required />
            <Label htmlFor="haccp-plan-title">Designação</Label><Input id="haccp-plan-title" value={planTitle} onChange={e => setPlanTitle(e.target.value)} minLength={2} maxLength={180} required />
            <Label htmlFor="haccp-plan-scope">Âmbito e actividade</Label><Textarea id="haccp-plan-scope" value={planScope} onChange={e => setPlanScope(e.target.value)} maxLength={3000} />
            <Button type="submit" disabled={busy || planCode.trim().length < 1 || planTitle.trim().length < 2}><Plus className="mr-1 h-4 w-4" />Criar plano e versão 1</Button>
          </form>
          )}
        </CardContent></Card>
        <div className="space-y-5">
          {!selectedPlan ? <Card><CardContent className="p-8 text-sm text-muted-foreground">Selecciona um plano ou cria o primeiro.</CardContent></Card> : <>
            <Card><CardHeader><div className="flex items-center justify-between gap-2"><CardTitle>{selectedPlan.title}</CardTitle>{renderEditAction('inspect_food_safety_plans', selectedPlan)}</div>{renderEditForm('inspect_food_safety_plans', selectedPlan)}</CardHeader><CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-2"><Label htmlFor="haccp-version">Versão</Label><Select value={versionId} onValueChange={setVersionId}><SelectTrigger id="haccp-version" className="w-48"><SelectValue placeholder="Seleccionar versão" /></SelectTrigger><SelectContent>{versions.map(v => <SelectItem key={v.id} value={v.id}>v{v.version_number} · {v.status}</SelectItem>)}</SelectContent></Select><span className="text-xs text-muted-foreground">{versions.length} versão(ões)</span>{selectedVersion && renderEditAction('inspect_food_safety_plan_versions', selectedVersion)}</div>{selectedVersion && renderEditForm('inspect_food_safety_plan_versions', selectedVersion)}
              {canEdit && <form onSubmit={createVersion} className="flex flex-wrap gap-2 border-t pt-3"><Input className="max-w-md" placeholder="Nota da nova versão (opcional)" value={versionNote} onChange={e => setVersionNote(e.target.value)} maxLength={500} /><Button type="submit" variant="outline" disabled={busy || versionsQuery.isLoading || hasOpenVersionCycle}><Plus className="mr-1 h-4 w-4" />Criar versão seguinte</Button></form>}
              <div className="rounded-md bg-muted/40 p-3 text-sm"><History className="mr-2 inline h-4 w-4" />Histórico: as versões são mantidas separadamente. Conteúdo de versões não rascunho não pode ser alterado. Aprovação/publicação ainda não está disponível nesta interface.</div>
            </CardContent></Card>
            {!versionId ? <Card><CardContent className="p-6 text-sm text-muted-foreground">Selecciona uma versão para consultar o conteúdo.</CardContent></Card> : selectedVersion?.status !== 'draft' ? <Card><CardContent className="p-6 text-sm">Esta versão está em estado <strong>{selectedVersion?.status}</strong> e é apenas de consulta.</CardContent></Card> : pageQueriesLoading ? <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div> : <Tabs defaultValue="processos" className="space-y-4">
              <TabsList className="flex h-auto flex-wrap"><TabsTrigger value="processos">Processos e etapas</TabsTrigger><TabsTrigger value="perigos">Perigos</TabsTrigger><TabsTrigger value="medidas">Medidas</TabsTrigger><TabsTrigger value="parametros">Parâmetros</TabsTrigger></TabsList>
              <TabsContent value="processos" className="space-y-4">
                <Card><CardHeader><CardTitle>Processos</CardTitle></CardHeader><CardContent className="space-y-3">
                  <form onSubmit={addProcess} className="grid gap-2 md:grid-cols-3"><Input placeholder="Código" value={processCode} onChange={e => setProcessCode(e.target.value)} maxLength={40} required /><Input placeholder="Nome do processo" value={processName} onChange={e => setProcessName(e.target.value)} minLength={2} maxLength={160} required /><Input placeholder="Descrição (opcional)" value={processDescription} onChange={e => setProcessDescription(e.target.value)} /><Button disabled={busy || !processCode.trim() || processName.trim().length < 2}>Adicionar processo</Button></form>
                  <div className="divide-y">{processes.map(p => <div key={p.id} className="py-2"><p className="font-medium">{p.sequence_no}. {p.name} <span className="text-xs text-muted-foreground">({p.code})</span></p><p className="text-sm text-muted-foreground">{p.description || 'Sem descrição'}</p><div className="mt-1 flex justify-end">{renderEditAction('inspect_processes', p)}</div>{renderEditForm('inspect_processes', p)}</div>)}{processes.length === 0 && <p className="text-sm text-muted-foreground">Sem processos registados.</p>}</div>
                </CardContent></Card>
                <Card><CardHeader><CardTitle>Etapas</CardTitle></CardHeader><CardContent className="space-y-3">
                  <form onSubmit={addStep} className="grid gap-2 md:grid-cols-2"><Select value={stepProcessId} onValueChange={setStepProcessId}><SelectTrigger><SelectValue placeholder="Processo" /></SelectTrigger><SelectContent>{processes.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select><Input placeholder="Código da etapa" value={stepCode} onChange={e => setStepCode(e.target.value)} maxLength={40} required /><Input placeholder="Nome da etapa" value={stepName} onChange={e => setStepName(e.target.value)} minLength={2} maxLength={160} required /><Input placeholder="Descrição (opcional)" value={stepDescription} onChange={e => setStepDescription(e.target.value)} /><Button disabled={busy || !stepProcessId || !stepCode.trim() || stepName.trim().length < 2}>Adicionar etapa</Button></form>
                  <div className="divide-y">{steps.map(s => <div key={s.id} className="py-2"><p className="font-medium">{s.name} <span className="text-xs text-muted-foreground">({s.step_code})</span></p><p className="text-xs text-muted-foreground">{processes.find(p => p.id === s.process_id)?.name}</p><div className="mt-1 flex justify-end">{renderEditAction('inspect_process_steps', s)}</div>{renderEditForm('inspect_process_steps', s)}</div>)}{steps.length === 0 && <p className="text-sm text-muted-foreground">Sem etapas registadas.</p>}</div>
                </CardContent></Card>
              </TabsContent>
              <TabsContent value="perigos"><Card><CardHeader><CardTitle>Identificação de perigos</CardTitle></CardHeader><CardContent className="space-y-3">
                <form onSubmit={addHazard} className="grid gap-2 md:grid-cols-2"><Select value={hazardStepId} onValueChange={setHazardStepId}><SelectTrigger><SelectValue placeholder="Etapa do processo" /></SelectTrigger><SelectContent>{steps.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select><Select value={hazardCategory} onValueChange={setHazardCategory}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="biological">Biológico</SelectItem><SelectItem value="chemical">Químico</SelectItem><SelectItem value="physical">Físico</SelectItem><SelectItem value="allergen">Alergénios</SelectItem><SelectItem value="other">Outro</SelectItem></SelectContent></Select><Textarea className="md:col-span-2" placeholder="Descrição do perigo identificado" value={hazardDescription} onChange={e => setHazardDescription(e.target.value)} minLength={3} maxLength={2000} required /><Input placeholder="Causa (opcional)" value={hazardCause} onChange={e => setHazardCause(e.target.value)} /><Select value={hazardDecision} onValueChange={setHazardDecision}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="pending">Avaliação pendente</SelectItem><SelectItem value="significant">Significativo</SelectItem><SelectItem value="not_significant">Não significativo</SelectItem></SelectContent></Select><Button disabled={busy || !hazardStepId || hazardDescription.trim().length < 3}>Registar perigo</Button></form>
                <div className="divide-y">{hazards.map(h => <div key={h.id} className="py-2"><p className="font-medium">{h.description}</p><p className="text-xs text-muted-foreground">{h.hazard_category} · {steps.find(s => s.id === h.process_step_id)?.name} · {h.significance_decision}</p><div className="mt-1 flex justify-end">{renderEditAction('inspect_hazards', h)}</div>{renderEditForm('inspect_hazards', h)}</div>)}{hazards.length === 0 && <p className="text-sm text-muted-foreground">Sem perigos identificados.</p>}</div>
              </CardContent></Card></TabsContent>
              <TabsContent value="medidas"><Card><CardHeader><CardTitle>Medidas de controlo</CardTitle></CardHeader><CardContent className="space-y-3">
                <form onSubmit={addMeasure} className="grid gap-2 md:grid-cols-2"><Select value={measureHazardId} onValueChange={setMeasureHazardId}><SelectTrigger><SelectValue placeholder="Perigo associado" /></SelectTrigger><SelectContent>{hazards.map(h => <SelectItem key={h.id} value={h.id}>{h.description.slice(0,90)}</SelectItem>)}</SelectContent></Select><Select value={measureType} onValueChange={setMeasureType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="prerequisite">Pré-requisito</SelectItem><SelectItem value="operational_prerequisite">Pré-requisito operacional</SelectItem><SelectItem value="ccp">PCC</SelectItem><SelectItem value="other">Outra</SelectItem></SelectContent></Select><Textarea className="md:col-span-2" placeholder="Descrição da medida de controlo" value={measureDescription} onChange={e => setMeasureDescription(e.target.value)} minLength={3} maxLength={2000} required /><Input placeholder="Função responsável (opcional)" value={measureRole} onChange={e => setMeasureRole(e.target.value)} /><Button disabled={busy || !measureHazardId || measureDescription.trim().length < 3}>Registar medida</Button></form>
                <div className="divide-y">{measures.map(m => <div key={m.id} className="py-2"><p className="font-medium">{m.description}</p><p className="text-xs text-muted-foreground">{m.measure_type} · {hazards.find(h => h.id === m.hazard_id)?.description}</p><div className="mt-1 flex justify-end">{renderEditAction('inspect_control_measures', m)}</div>{renderEditForm('inspect_control_measures', m)}</div>)}{measures.length === 0 && <p className="text-sm text-muted-foreground">Sem medidas de controlo.</p>}</div>
              </CardContent></Card></TabsContent>
              <TabsContent value="parametros"><Card><CardHeader><CardTitle>Parâmetros e referências</CardTitle></CardHeader><CardContent className="space-y-3">
                <form onSubmit={addParameter} className="grid gap-2 md:grid-cols-2">
                  <Select value={parameterMeasureId} onValueChange={setParameterMeasureId}><SelectTrigger><SelectValue placeholder="Medida de controlo" /></SelectTrigger><SelectContent>{measures.map(m => <SelectItem key={m.id} value={m.id}>{m.description.slice(0,90)}</SelectItem>)}</SelectContent></Select>
                  <Input placeholder="Código do parâmetro" value={parameterCode} onChange={e => setParameterCode(e.target.value)} maxLength={40} required />
                  <Input placeholder="Nome do parâmetro" value={parameterName} onChange={e => setParameterName(e.target.value)} minLength={2} maxLength={160} required />
                  <Select value={operator} onValueChange={setOperator}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="lt">Inferior a</SelectItem><SelectItem value="lte">Inferior ou igual a</SelectItem><SelectItem value="eq">Igual a</SelectItem><SelectItem value="gte">Superior ou igual a</SelectItem><SelectItem value="gt">Superior a</SelectItem><SelectItem value="between">Entre</SelectItem><SelectItem value="text_equals">Texto igual a</SelectItem><SelectItem value="presence">Presença</SelectItem></SelectContent></Select>
                  <Input type="number" step="0.0001" placeholder="Valor inferior / único" value={lowerValue} onChange={e => setLowerValue(e.target.value)} />
                  <Input type="number" step="0.0001" placeholder="Valor superior (intervalo)" value={upperValue} onChange={e => setUpperValue(e.target.value)} />
                  <Input placeholder="Valor textual (quando aplicável)" value={textValue} onChange={e => setTextValue(e.target.value)} />
                  <Input placeholder="Unidade (ex.: °C, min, mg/kg)" value={unitCode} onChange={e => setUnitCode(e.target.value)} maxLength={32} />
                  <Select value={limitClass} onValueChange={setLimitClass}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="legal">Legal</SelectItem><SelectItem value="guidance">Orientação</SelectItem><SelectItem value="validated_plan">Plano validado</SelectItem><SelectItem value="internal">Interno</SelectItem></SelectContent></Select>
                  <Input placeholder="Referência / fonte" value={sourceReference} onChange={e => setSourceReference(e.target.value)} maxLength={500} />
                  <Input placeholder="Versão / edição da fonte" value={sourceVersion} onChange={e => setSourceVersion(e.target.value)} maxLength={120} />
                  <Textarea className="md:col-span-2" placeholder="Aplicabilidade: alimento, processo, equipamento ou condição" value={applicability} onChange={e => setApplicability(e.target.value)} maxLength={1000} />
                  <Button className="md:col-span-2" disabled={busy || !parameterMeasureId || !parameterCode.trim() || parameterName.trim().length < 2}>Registar parâmetro</Button>
                </form>
                <p className="rounded-md border p-3 text-xs text-muted-foreground">Os valores, limites e frequências não são fornecidos automaticamente pelo FKT. A classificação e a fonte têm de ser verificadas por pessoa competente para o processo concreto.</p>
                <div className="divide-y">{parameters.map(p => <div key={p.id} className="py-2"><p className="font-medium">{p.parameter_name}: {p.lower_value ?? p.text_value ?? '—'}{p.upper_value !== null ? ` – ${p.upper_value}` : ''} {p.unit_code ?? ''}</p><p className="text-xs text-muted-foreground">{p.limit_class} · {p.source_reference || 'Sem referência indicada'} {p.source_version ? `· ${p.source_version}` : ''}</p><div className="mt-1 flex justify-end">{renderEditAction('inspect_control_parameters', p)}</div>{renderEditForm('inspect_control_parameters', p)}</div>)}{parameters.length === 0 && <p className="text-sm text-muted-foreground">Sem parâmetros registados.</p>}</div>
              </CardContent></Card></TabsContent>
            </Tabs>}
            <Card>
              <CardHeader><CardTitle>Revisão, aprovação e publicação</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                {selectedVersion?.status === 'draft' && canEdit && <div className="space-y-2">
                  <p>O rascunho será validado no servidor antes de seguir para revisão. A submissão bloqueia a edição do conteúdo.</p>
                  <Button onClick={submitForReview} disabled={busy}><Send className="mr-2 h-4 w-4" />Submeter para revisão</Button>
                </div>}
                {selectedVersion?.status === 'in_review' && <div className="space-y-2">
                  <p>Esta versão aguarda aprovação por gerente ou responsável HACCP diferente de quem a preparou.</p>
                  {selectedVersion.prepared_by === user?.id
                    ? <p className="text-muted-foreground">Preparaste ou submeteste esta versão. Não podes aprová-la nem publicá-la.</p>
                    : canEdit
                      ? <Button onClick={() => setPublishDialogOpen(true)} disabled={busy}><BadgeCheck className="mr-2 h-4 w-4" />Aprovar e publicar</Button>
                      : <p className="text-muted-foreground">Não tens competência para aprovar esta versão.</p>}
                </div>}
                {selectedVersion?.status === 'published' && <p className="font-medium">Versão publicada. O conteúdo está bloqueado e o snapshot é imutável.</p>}
                {selectedVersion?.status === 'superseded' && <p className="text-muted-foreground">Esta versão foi substituída por uma versão posterior. Mantém-se no histórico.</p>}
                {selectedVersion?.status === 'approved' && <p className="text-muted-foreground">Versão aprovada. A publicação é concluída na mesma transacção no fluxo normal.</p>}
                {selectedVersion?.status === 'draft' && !canEdit && <p className="text-muted-foreground">Aguarda alterações do gerente ou responsável HACCP.</p>}
                <div className="border-t pt-3">
                  <p className="mb-2 font-medium">Histórico de revisão</p>
                  {eventsQuery.isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> :
                    eventsQuery.isError ? <p className="text-destructive">Não foi possível carregar o histórico.</p> :
                    (eventsQuery.data ?? []).length === 0 ? <p className="text-muted-foreground">Ainda não existem eventos de revisão.</p> :
                    <ol className="space-y-2">{(eventsQuery.data ?? []).map(event => <li key={event.id} className="flex flex-wrap justify-between gap-2 border-b pb-2">
                      <span>{eventLabels[event.event_type] ?? event.event_type}{event.snapshot_hash ? <span className="block font-mono text-xs text-muted-foreground">SHA-256 {event.snapshot_hash.slice(0, 16)}…</span> : null}</span>
                      <time className="text-xs text-muted-foreground">{new Date(event.created_at).toLocaleString('pt-PT')}</time>
                    </li>)}</ol>}
                </div>
              </CardContent>
            </Card>
            <AlertDialog open={publishDialogOpen} onOpenChange={open => { setPublishDialogOpen(open); if (!open) setPublishConfirmation(''); }}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Confirmar aprovação e publicação?</AlertDialogTitle>
                  <AlertDialogDescription>Esta operação publica uma versão imutável, substitui a versão publicada anterior e regista o snapshot, hash e identidade do aprovador. Só pode continuar se tiveres revisto o conteúdo e fores diferente do autor.</AlertDialogDescription>
                </AlertDialogHeader>
                <div className="space-y-2">
                  <Label>Escreve PUBLICAR para confirmar</Label>
                  <Input value={publishConfirmation} onChange={event => setPublishConfirmation(event.target.value)} />
                </div>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={event => { event.preventDefault(); approveAndPublish(); }} disabled={busy || publishConfirmation !== 'PUBLICAR'}>Aprovar e publicar</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>}
        </div>
      </div>
    </div>
  );
}

export default function InspectHaccpPlanEditor() {
  return <ProtectedRoute><AppLayout><HACCPPlanEditor /></AppLayout></ProtectedRoute>;
}
