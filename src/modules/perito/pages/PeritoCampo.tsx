import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Camera, ClipboardList, Loader2, MapPin, Plus, Ruler, Play, CheckCircle2, XCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { CampoHeader } from '@/core/campo/CampoHeader';
import { openPrivateStorageFile } from '@/lib/openPrivateStorageFile';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Perito schema is not yet included in generated Supabase types.
const db = supabase as any;

type AssignedInspection = {
  id: string;
  workspace_id: string;
  case_id: string;
  property_id: string | null;
  inspection_type: string | null;
  status: string;
  scheduled_at: string | null;
  performed_at: string | null;
};

type CaseRecord = { id: string; reference: string; title: string; scope: string | null };
type Observation = {
  id: string;
  title: string;
  description: string | null;
  anomaly_type: string | null;
  severity: string | null;
  observed_at: string | null;
};
type Measurement = {
  id: string;
  observation_id: string;
  metric: string;
  measured_value: number;
  unit: string;
  measured_at: string | null;
};
type Analysis = {
  id: string;
  observation_id: string;
  entry_type: string;
  content: string;
  rationale: string | null;
  limitations: string | null;
};
type Evidence = { id: string; observation_id: string; storage_path: string; media_type: string; caption: string | null };
type InspectionStatusEvent = { id: string; from_status: string; to_status: string; changed_by_name: string; changed_at: string };


type CaptureProps = { workspaceId: string; inspectionId: string; onCreated: () => void };

function FieldObservationForm({ workspaceId, inspectionId, onCreated }: CaptureProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [anomaly, setAnomaly] = useState('');
  const [severity, setSeverity] = useState('not_assessed');
  const mutation = useMutation({
    mutationFn: async () => {
      if (title.trim().length < 2 || description.trim().length < 2) throw new Error('Preencha o título e a descrição.');
      const { error } = await db.rpc('perito_field_create_observation', {
        _workspace_id: workspaceId, _inspection_id: inspectionId,
        _title: title.trim(), _description: description.trim(),
        _anomaly_type: anomaly.trim() || null, _severity: severity,
        _observed_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => { setTitle(''); setDescription(''); setAnomaly(''); setSeverity('not_assessed'); onCreated(); toast.success('Observação registada.'); },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível registar a observação.'),
  });
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Plus className="h-4 w-4" />Nova observação</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <Input aria-label="Título da observação" placeholder="Título (ex.: Fissura na parede norte)" maxLength={200} value={title} onChange={event => setTitle(event.target.value)} />
        <Textarea aria-label="Descrição da observação" placeholder="Descreva apenas o que foi observado, sem presumir causas." maxLength={5000} value={description} onChange={event => setDescription(event.target.value)} />
        <Input aria-label="Tipo de anomalia" placeholder="Tipo de anomalia (opcional)" maxLength={120} value={anomaly} onChange={event => setAnomaly(event.target.value)} />
        <label className="block space-y-1 text-sm"><span className="font-medium">Gravidade</span><select className="h-10 w-full rounded-md border bg-background px-3" value={severity} onChange={event => setSeverity(event.target.value)}><option value="not_assessed">Por avaliar</option><option value="low">Baixa</option><option value="moderate">Moderada</option><option value="high">Elevada</option><option value="critical">Crítica</option></select></label>
        <Button className="w-full" onClick={() => mutation.mutate()} disabled={mutation.isPending || title.trim().length < 2 || description.trim().length < 2}>{mutation.isPending ? 'A guardar…' : 'Guardar observação'}</Button>
      </CardContent>
    </Card>
  );
}

function FieldMeasurementForm({ workspaceId, observationId, onCreated }: { workspaceId: string; observationId: string; onCreated: () => void }) {
  const [metric, setMetric] = useState('');
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState('');
  const [method, setMethod] = useState('');
  const [instrument, setInstrument] = useState('');
  const mutation = useMutation({
    mutationFn: async () => {
      const numericValue = Number(value.replace(',', '.'));
      if (!metric.trim() || !unit.trim() || !value.trim() || !Number.isFinite(numericValue)) throw new Error('Indique parâmetro, valor numérico e unidade.');
      const { error } = await db.rpc('perito_field_create_measurement', {
        _workspace_id: workspaceId, _observation_id: observationId,
        _metric: metric.trim(), _measured_value: numericValue, _unit: unit.trim(),
        _method: method.trim() || null, _instrument: instrument.trim() || null,
        _measured_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => { setMetric(''); setValue(''); setUnit(''); setMethod(''); setInstrument(''); onCreated(); toast.success('Medição registada.'); },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível registar a medição.'),
  });
  return (
    <div className="space-y-2 rounded-md border p-3">
      <p className="flex items-center gap-2 text-sm font-medium"><Ruler className="h-4 w-4" />Nova medição</p>
      <div className="grid grid-cols-2 gap-2"><Input aria-label="Parâmetro" placeholder="Parâmetro" maxLength={120} value={metric} onChange={event => setMetric(event.target.value)} /><Input aria-label="Valor medido" inputMode="decimal" placeholder="Valor" value={value} onChange={event => setValue(event.target.value)} /></div>
      <Input aria-label="Unidade" placeholder="Unidade (mm, cm, m…)" maxLength={32} value={unit} onChange={event => setUnit(event.target.value)} />
      <Input aria-label="Método de medição" placeholder="Método (opcional)" maxLength={500} value={method} onChange={event => setMethod(event.target.value)} />
      <Input aria-label="Instrumento de medição" placeholder="Instrumento (opcional)" maxLength={200} value={instrument} onChange={event => setInstrument(event.target.value)} />
      <Button size="sm" className="w-full" onClick={() => mutation.mutate()} disabled={mutation.isPending}>{mutation.isPending ? 'A guardar…' : 'Guardar medição'}</Button>
    </div>
  );
}

function FieldEvidenceUpload({ workspaceId, observationId, onUploaded }: { workspaceId: string; observationId: string; onUploaded: () => void }) {
  const [uploading, setUploading] = useState(false);
  const handleFile = async (file?: File) => {
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) { toast.error('Formato não permitido. Use JPEG, PNG, WebP ou PDF.'); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error('O ficheiro excede o limite de 10 MiB.'); return; }
    setUploading(true);
    try {
      const form = new FormData();
      form.append('workspace_id', workspaceId);
      form.append('observation_id', observationId);
      form.append('file', file, file.name);
      form.append('caption', file.name);
      form.append('captured_at', new Date().toISOString());
      const { data, error } = await db.functions.invoke('upload-perito-evidence', { body: form });
      if (error) throw error;
      if (!data || data.security_status !== 'clean' || typeof data.id !== 'string') {
        throw new Error('A evidência não foi aprovada pela análise de segurança.');
      }
      onUploaded();
      toast.success('Evidência analisada e registada.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível carregar o ficheiro.');
    } finally { setUploading(false); }
  };
  return (
    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed p-3 text-sm hover:bg-muted/40">
      {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
      {uploading ? 'A carregar…' : 'Fotografar ou anexar ficheiro'}
      <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" disabled={uploading} onChange={event => { void handleFile(event.target.files?.[0]); event.currentTarget.value = ''; }} />
    </label>
  );
}

const statusLabels: Record<string, string> = {
  planned: 'Planeada',
  in_progress: 'Em curso',
  completed: 'Concluída',
  cancelled: 'Cancelada',
};

export function PeritoCampo() {
  const { user } = useAuth();
  const { workspace } = useModuloActivo();
  const inspectionsQuery = useQuery({
    queryKey: ['perito-field-assigned-inspections', workspace?.id, user?.id],
    enabled: !!workspace?.id && !!user?.id,
    queryFn: async () => {
      const { data, error } = await db.from('perito_inspections')
        .select('id,workspace_id,case_id,property_id,inspection_type,status,scheduled_at,performed_at')
        .eq('workspace_id', workspace!.id)
        .eq('lead_technician_id', user!.id)
        .order('scheduled_at', { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as AssignedInspection[];
    },
    refetchInterval: 60000,
  });

  const caseIds = useMemo(() => [...new Set((inspectionsQuery.data ?? []).map(item => item.case_id))], [inspectionsQuery.data]);
  const casesQuery = useQuery({
    queryKey: ['perito-field-assigned-cases', caseIds.join(',')],
    enabled: caseIds.length > 0,
    queryFn: async () => {
      const { data, error } = await db.from('perito_cases')
        .select('id,reference,title,scope')
        .in('id', caseIds);
      if (error) throw error;
      return (data ?? []) as CaseRecord[];
    },
  });
  const propertyIds = useMemo(() => [...new Set((inspectionsQuery.data ?? []).map((item) => item.property_id).filter((id): id is string => !!id))], [inspectionsQuery.data]);
  const propertiesQuery = useQuery({
    queryKey: ['perito-field-assigned-properties', propertyIds.join(',')],
    enabled: propertyIds.length > 0,
    queryFn: async () => {
      const { data, error } = await db.from('perito_properties')
        .select('id,address,locality,postal_code')
        .in('id', propertyIds);
      if (error) throw error;
      return (data ?? []) as Array<{ id: string; address: string; locality: string | null; postal_code: string | null }>;
    },
  });
  const properties = new Map((propertiesQuery.data ?? []).map((item) => [item.id, item]));
  const cases = new Map((casesQuery.data ?? []).map(item => [item.id, item]));

  if (inspectionsQuery.isLoading || casesQuery.isLoading || (propertyIds.length > 0 && propertiesQuery.isLoading)) {
    return <main className="flex min-h-screen items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></main>;
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl space-y-5 px-4 py-6">
      <CampoHeader
        moduleName="FKT Vistoria"
        title="As minhas vistorias"
        description="Só são apresentadas vistorias atribuídas à sua conta. O acesso é validado no servidor."
      />
      {inspectionsQuery.isError || casesQuery.isError || propertiesQuery.isError ? (
        <Card><CardHeader><CardTitle>Não foi possível carregar as vistorias</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">A ligação falhou ou a conta não tem autorização para consultar estes registos.</p><Button variant="outline" onClick={() => { void inspectionsQuery.refetch(); void casesQuery.refetch(); if (propertyIds.length > 0) void propertiesQuery.refetch(); }}>Tentar novamente</Button></CardContent></Card>
      ) : (inspectionsQuery.data ?? []).length === 0 ? (
        <Card><CardContent className="py-9 text-center"><ClipboardList className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-medium">Ainda não tem vistorias atribuídas</p><p className="mt-1 text-sm text-muted-foreground">Quando o responsável lhe atribuir uma vistoria, esta aparecerá automaticamente aqui.</p></CardContent></Card>
      ) : (inspectionsQuery.data ?? []).map(inspection => {
        const record = cases.get(inspection.case_id);
        return (
          <Card key={inspection.id}>
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{statusLabels[inspection.status] ?? inspection.status}</Badge>{inspection.inspection_type && <Badge variant="secondary">{inspection.inspection_type}</Badge>}<span className="text-xs text-muted-foreground">{record?.reference ?? 'Processo'}</span></div>
              <div><h2 className="font-semibold">{record?.title ?? 'Processo atribuído'}</h2><p className="text-sm text-muted-foreground">{record?.scope ?? 'Sem âmbito indicado.'}</p></div>
              {inspection.property_id && <p className="flex items-center gap-2 text-sm"><MapPin className="h-4 w-4 shrink-0 text-muted-foreground" /><span>{properties.get(inspection.property_id)?.address ?? 'Imóvel associado'}{properties.get(inspection.property_id)?.locality ? ' · ' + properties.get(inspection.property_id)?.locality : ''}</span></p>}
              <p className="flex items-center gap-2 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{inspection.scheduled_at ? new Date(inspection.scheduled_at).toLocaleString('pt-PT') : 'Data por agendar'}</p>
              <Button asChild className="w-full"><Link to={`/campo/perito/${inspection.id}`}>Consultar vistoria</Link></Button>
            </CardContent>
          </Card>
        );
      })}
    </main>
  );
}

export function PeritoCampoVistoria() {
  const queryClient = useQueryClient();
  const { inspectionId } = useParams<{ inspectionId: string }>();
  const { user } = useAuth();
  const { workspace } = useModuloActivo();
  const inspectionQuery = useQuery({
    queryKey: ['perito-field-inspection', workspace?.id, user?.id, inspectionId],
    enabled: !!workspace?.id && !!user?.id && !!inspectionId,
    queryFn: async () => {
      const { data, error } = await db.from('perito_inspections')
        .select('id,workspace_id,case_id,property_id,inspection_type,status,scheduled_at,performed_at,methodology,limitations')
        .eq('workspace_id', workspace!.id)
        .eq('id', inspectionId!)
        .maybeSingle();
      if (error) throw error;
      return data as (AssignedInspection & { methodology: string | null; limitations: string | null }) | null;
    },
  });
  const inspection = inspectionQuery.data;
  const statusEventsQuery = useQuery({
    queryKey: ['perito-field-inspection-status-events', inspection?.workspace_id, inspectionId],
    enabled: !!inspection?.workspace_id && !!inspectionId,
    queryFn: async () => {
      const { data, error } = await (db as any).rpc('perito_inspection_status_history', {
        _workspace_id: inspection!.workspace_id,
        _inspection_id: inspectionId!,
      });
      if (error) throw error;
      return (data ?? []) as InspectionStatusEvent[];
    },
  });
  const technicianQuery = useQuery({
    queryKey: ['perito-field-inspection-technician-label', inspection?.workspace_id, inspectionId],
    enabled: !!inspection?.workspace_id && !!inspection?.id,
    queryFn: async () => {
      const { data, error } = await (db as any).rpc('perito_inspection_technician_label', {
        _workspace_id: inspection!.workspace_id,
        _inspection_id: inspection!.id,
      });
      if (error) throw error;
      return data as string | null;
    },
  });

  const propertyQuery = useQuery({
    queryKey: ['perito-field-inspection-property', inspection?.workspace_id, inspection?.property_id],
    enabled: !!inspection?.workspace_id && !!inspection?.property_id,
    queryFn: async () => {
      const { data, error } = await db.from('perito_properties')
        .select('id,address,locality,postal_code')
        .eq('workspace_id', inspection!.workspace_id).eq('id', inspection!.property_id!)
        .maybeSingle();
      if (error) throw error;
      return data as { id: string; address: string; locality: string | null; postal_code: string | null } | null;
    },
  });
  const caseQuery = useQuery({
    queryKey: ['perito-field-inspection-case', inspection?.workspace_id, inspection?.case_id],
    enabled: !!inspection,
    queryFn: async () => {
      const { data, error } = await db.from('perito_cases')
        .select('id,reference,title,scope')
        .eq('workspace_id', inspection!.workspace_id).eq('id', inspection!.case_id).maybeSingle();
      if (error) throw error;
      return data as CaseRecord | null;
    },
  });
  const observationsQuery = useQuery({
    queryKey: ['perito-field-observations', inspection?.workspace_id, inspectionId],
    enabled: !!inspection,
    queryFn: async () => {
      const { data, error } = await db.from('perito_observations')
        .select('id,title,description,anomaly_type,severity,observed_at')
        .eq('workspace_id', inspection!.workspace_id).eq('inspection_id', inspectionId!)
        .order('observed_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Observation[];
    },
  });
  const observationIds = useMemo(() => (observationsQuery.data ?? []).map(item => item.id), [observationsQuery.data]);
  const measurementsQuery = useQuery({
    queryKey: ['perito-field-measurements', inspection?.workspace_id, observationIds.join(',')],
    enabled: observationIds.length > 0,
    queryFn: async () => {
      const { data, error } = await db.from('perito_measurements')
        .select('id,observation_id,metric,measured_value,unit,measured_at')
        .eq('workspace_id', inspection!.workspace_id).in('observation_id', observationIds)
        .order('measured_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Measurement[];
    },
  });
  const analysisQuery = useQuery({
    queryKey: ['perito-field-analysis', inspection?.workspace_id, observationIds.join(',')],
    enabled: observationIds.length > 0,
    queryFn: async () => {
      const { data, error } = await db.from('perito_analysis_entries')
        .select('id,observation_id,entry_type,content,rationale,limitations')
        .eq('workspace_id', inspection!.workspace_id).in('observation_id', observationIds)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as Analysis[];
    },
  });
  const evidenceQuery = useQuery({
    queryKey: ['perito-field-evidence', inspection?.workspace_id, observationIds.join(',')],
    enabled: observationIds.length > 0,
    queryFn: async () => {
      const { data, error } = await db.from('perito_evidence')
        .select('id,observation_id,storage_path,media_type,caption')
        .eq('workspace_id', inspection!.workspace_id).in('observation_id', observationIds);
      if (error) throw error;
      return (data ?? []) as Evidence[];
    },
  });

  const transitionInspection = useMutation({
    mutationFn: async (nextStatus: 'in_progress' | 'completed' | 'cancelled') => {
      if (!inspection) throw new Error('Vistoria não disponível.');
      const { error } = await db.rpc('perito_transition_inspection_status', {
        _workspace_id: inspection.workspace_id,
        _inspection_id: inspection.id,
        _expected_status: inspection.status,
        _next_status: nextStatus,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['perito-field-inspection', workspace?.id, user?.id, inspectionId] }),
        queryClient.invalidateQueries({ queryKey: ['perito-field-assigned-inspections', workspace?.id, user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['perito-field-inspection-status-events', inspection?.workspace_id, inspectionId] }),
      ]);
      toast.success('Estado da vistoria actualizado.');
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível actualizar o estado da vistoria.'),
  });

  const loading = inspectionQuery.isLoading || caseQuery.isLoading || propertyQuery.isLoading || observationsQuery.isLoading
    || measurementsQuery.isLoading || analysisQuery.isLoading || evidenceQuery.isLoading;
  const failed = inspectionQuery.isError || caseQuery.isError || propertyQuery.isError || observationsQuery.isError
    || measurementsQuery.isError || analysisQuery.isError || evidenceQuery.isError;

  if (loading) return <main className="flex min-h-screen items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></main>;
  if (failed || !inspection) return <main className="mx-auto max-w-xl space-y-3 p-6"><Button asChild variant="ghost"><Link to="/campo/perito"><ArrowLeft className="mr-2 h-4 w-4" />Voltar às vistorias</Link></Button><Card><CardHeader><CardTitle>Vistoria indisponível</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">A vistoria não existe, não está atribuída à sua conta ou deixou de estar autorizada. Se a falha for temporária, tente carregar novamente.</p>{failed && <Button variant="outline" onClick={() => { void Promise.all([inspectionQuery.refetch(), ...(inspection ? [caseQuery.refetch(), ...(inspection.property_id ? [propertyQuery.refetch()] : []), observationsQuery.refetch()] : []), ...(observationIds.length > 0 ? [measurementsQuery.refetch(), analysisQuery.refetch(), evidenceQuery.refetch()] : [])]); }}>Tentar novamente</Button>}</CardContent></Card></main>;

  const record = caseQuery.data;
  const measurements = measurementsQuery.data ?? [];
  const analyses = analysisQuery.data ?? [];
  const evidence = evidenceQuery.data ?? [];

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl space-y-5 px-4 py-6">
      <Button asChild variant="ghost" className="-ml-3"><Link to="/campo/perito"><ArrowLeft className="mr-2 h-4 w-4" />As minhas vistorias</Link></Button>
      <CampoHeader
        moduleName="FKT Vistoria"
        title={record?.title ?? 'Vistoria atribuída'}
        description={[record?.reference, statusLabels[inspection.status] ?? inspection.status].filter(Boolean).join(' · ')}
      />
      {inspection.methodology && <Card><CardHeader><CardTitle className="text-base">Metodologia</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm">{inspection.methodology}</p></CardContent></Card>}
      {inspection.limitations && <Card><CardHeader><CardTitle className="text-base">Limitações</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm">{inspection.limitations}</p></CardContent></Card>}
      <div className="flex flex-wrap items-center gap-2">
        {inspection.inspection_type && <Badge variant="secondary">{inspection.inspection_type}</Badge>}
        {inspection.status !== 'completed' && inspection.status !== 'cancelled' && <div className="flex flex-wrap gap-2">
          {inspection.status === 'planned' && <Button size="sm" onClick={() => transitionInspection.mutate('in_progress')} disabled={transitionInspection.isPending}><Play className="mr-2 h-4 w-4" />Iniciar vistoria</Button>}
          {inspection.status === 'in_progress' && <Button size="sm" onClick={() => transitionInspection.mutate('completed')} disabled={transitionInspection.isPending}><CheckCircle2 className="mr-2 h-4 w-4" />Concluir vistoria</Button>}
          <Button size="sm" variant="outline" onClick={() => transitionInspection.mutate('cancelled')} disabled={transitionInspection.isPending}><XCircle className="mr-2 h-4 w-4" />Cancelar vistoria</Button>
        </div>}
      </div>
      <Card><CardHeader><CardTitle className="text-base">Histórico de estados</CardTitle></CardHeader><CardContent className="space-y-2">
        {statusEventsQuery.isLoading ? <p className="text-sm text-muted-foreground">A carregar histórico…</p> : statusEventsQuery.isError ? <div className="space-y-2"><p className="text-sm text-destructive">Não foi possível carregar o histórico de estados.</p><Button size="sm" variant="outline" onClick={() => void statusEventsQuery.refetch()}>Tentar novamente</Button></div> : !(statusEventsQuery.data ?? []).length ? <p className="text-sm text-muted-foreground">Ainda não existem alterações de estado registadas.</p> : (statusEventsQuery.data ?? []).map((event) => <div key={event.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-0"><p className="text-sm">{statusLabels[event.from_status] ?? event.from_status} → {statusLabels[event.to_status] ?? event.to_status}</p><p className="text-xs text-muted-foreground">{event.changed_by_name} · {new Date(event.changed_at).toLocaleString('pt-PT')}</p></div>)}
      </CardContent></Card>
      <Card><CardContent className="flex flex-wrap items-center gap-2 py-4">
        <p className="text-xs text-muted-foreground">Técnico responsável</p>
        {technicianQuery.isLoading ? <p className="text-sm text-muted-foreground">A carregar…</p> : technicianQuery.isError ? <div className="flex items-center gap-2"><p className="text-sm text-destructive">Não foi possível carregar o responsável.</p><Button size="sm" variant="outline" onClick={() => void technicianQuery.refetch()}>Tentar novamente</Button></div> : <p className="text-sm font-medium">{technicianQuery.data ?? 'Sem técnico atribuído'}</p>}
      </CardContent></Card>
      {inspection.property_id && <Card><CardContent className="flex items-start gap-3 py-4"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /><div><p className="text-xs text-muted-foreground">Imóvel da vistoria</p><p className="font-medium">{propertyQuery.data?.address ?? 'Imóvel associado'}</p><p className="text-xs text-muted-foreground">{[propertyQuery.data?.postal_code, propertyQuery.data?.locality].filter(Boolean).join(' · ')}</p></div></CardContent></Card>}
      {inspection.status === 'in_progress' ? (
        <FieldObservationForm
          workspaceId={inspection.workspace_id}
          inspectionId={inspection.id}
          onCreated={() => { void queryClient.invalidateQueries({ queryKey: ['perito-field-observations', inspection.workspace_id, inspectionId] }); }}
        />
      ) : (
        <Card><CardContent className="py-3 text-sm text-muted-foreground">A vistoria não está em curso. O registo de novas observações, medições e evidências está encerrado; o histórico permanece disponível para consulta.</CardContent></Card>
      )}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Observações e evidências</h2>
        {(observationsQuery.data ?? []).length === 0 ? <Card><CardContent className="py-5 text-sm text-muted-foreground">Ainda não existem observações registadas.</CardContent></Card> : (observationsQuery.data ?? []).map(observation => (
          <Card key={observation.id}>
            <CardHeader><CardTitle className="text-base">{observation.title}</CardTitle><p className="text-xs text-muted-foreground">{[observation.anomaly_type, observation.severity, observation.observed_at ? new Date(observation.observed_at).toLocaleString('pt-PT') : null].filter(Boolean).join(' · ')}</p></CardHeader>
            <CardContent className="space-y-3">
              {observation.description && <p className="whitespace-pre-wrap text-sm">{observation.description}</p>}
              {measurements.filter(item => item.observation_id === observation.id).map(item => <div key={item.id} className="rounded-md border p-3 text-sm"><p className="font-medium">Medição · {item.metric}</p><p>{item.measured_value} {item.unit}</p></div>)}
              {inspection.status === 'in_progress' && (
                <>
                  <FieldMeasurementForm
                    workspaceId={inspection.workspace_id}
                    observationId={observation.id}
                    onCreated={() => { void queryClient.invalidateQueries({ queryKey: ['perito-field-measurements', inspection.workspace_id, observationIds.join(',')] }); }}
                  />
                  <FieldEvidenceUpload
                    workspaceId={inspection.workspace_id}
                    observationId={observation.id}
                    onUploaded={() => { void queryClient.invalidateQueries({ queryKey: ['perito-field-evidence', inspection.workspace_id, observationIds.join(',')] }); }}
                  />
                </>
              )}
              {analyses.filter(item => item.observation_id === observation.id).map(item => <div key={item.id} className="rounded-md border p-3 text-sm"><p className="font-medium">{item.entry_type}</p><p className="whitespace-pre-wrap">{item.content}</p>{item.rationale && <p className="mt-1 text-muted-foreground">Fundamentação: {item.rationale}</p>}{item.limitations && <p className="mt-1 text-muted-foreground">Limitações: {item.limitations}</p>}</div>)}
              {evidence.filter(item => item.observation_id === observation.id).map(item => <button key={item.id} type="button" onClick={() => { void openPrivateStorageFile('fkt-perito-evidence', item.storage_path); }} className="block w-full text-left text-sm text-primary underline-offset-4 hover:underline">{item.media_type.startsWith('image/') ? 'Abrir fotografia' : 'Abrir documento'} · {item.caption ?? item.media_type}</button>)}
            </CardContent>
          </Card>
        ))}
      </section>
      <Card><CardContent className="py-4 text-xs text-muted-foreground">Os registos são acrescentados sem alterar os anteriores. A correção de registos e a análise técnica continuam reservadas ao Escritório.</CardContent></Card>
    </main>
  );
}
