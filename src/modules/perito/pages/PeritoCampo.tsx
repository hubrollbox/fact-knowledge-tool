import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Camera, ClipboardList, Loader2, MapPin, Plus, Ruler } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { CampoHeader } from '@/core/campo/CampoHeader';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Perito schema is not yet included in generated Supabase types.
const db = supabase as any;

type AssignedInspection = {
  id: string;
  workspace_id: string;
  case_id: string;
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
type Evidence = { id: string; observation_id: string; storage_path: string; media_type: string; caption: string | null; signedUrl: string };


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
    let uploaded = false;
    let storagePath: string | null = null;
    try {
      const checksumBuffer = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      const checksum = Array.from(new Uint8Array(checksumBuffer)).map(byte => byte.toString(16).padStart(2, '0')).join('');
      const extension = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' } as Record<string, string>)[file.type];
      storagePath = `${workspaceId}/${observationId}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('fkt-perito-evidence').upload(storagePath, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      uploaded = true;
      const { error: registerError } = await db.rpc('perito_field_register_evidence', {
        _workspace_id: workspaceId, _observation_id: observationId,
        _storage_path: storagePath, _media_type: file.type,
        _caption: file.name, _captured_at: new Date().toISOString(),
        _checksum_sha256: checksum,
      });
      if (registerError) throw registerError;
      onUploaded();
      toast.success('Evidência carregada e registada.');
    } catch (error) {
      if (uploaded && storagePath) {
        const { error: cleanupError } = await supabase.storage
          .from('fkt-perito-evidence').remove([storagePath]);
        toast.error(cleanupError
          ? 'O registo da evidência falhou e a limpeza automática também não foi possível. O ficheiro permanece privado para reconciliação.'
          : 'O registo da evidência falhou; o ficheiro não registado foi removido.');
      } else {
        toast.error(error instanceof Error ? error.message : 'Não foi possível carregar o ficheiro.');
      }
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
  const inspectionsQuery = useQuery({
    queryKey: ['perito-field-assigned-inspections', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await db.from('perito_inspections')
        .select('id,workspace_id,case_id,status,scheduled_at,performed_at')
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
  const cases = new Map((casesQuery.data ?? []).map(item => [item.id, item]));

  if (inspectionsQuery.isLoading || casesQuery.isLoading) {
    return <main className="flex min-h-screen items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></main>;
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl space-y-5 px-4 py-6">
      <CampoHeader
        moduleName="FKT Perito"
        title="As minhas vistorias"
        description="Só são apresentadas vistorias atribuídas à sua conta. O acesso é validado no servidor."
      />
      {inspectionsQuery.isError || casesQuery.isError ? (
        <Card><CardHeader><CardTitle>Não foi possível carregar as vistorias</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">A ligação falhou ou a conta não tem autorização para consultar estes registos.</p><Button variant="outline" onClick={() => { void inspectionsQuery.refetch(); void casesQuery.refetch(); }}>Tentar novamente</Button></CardContent></Card>
      ) : (inspectionsQuery.data ?? []).length === 0 ? (
        <Card><CardContent className="py-9 text-center"><ClipboardList className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-medium">Ainda não tem vistorias atribuídas</p><p className="mt-1 text-sm text-muted-foreground">Quando o responsável lhe atribuir uma vistoria, esta aparecerá automaticamente aqui.</p></CardContent></Card>
      ) : (inspectionsQuery.data ?? []).map(inspection => {
        const record = cases.get(inspection.case_id);
        return (
          <Card key={inspection.id}>
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{statusLabels[inspection.status] ?? inspection.status}</Badge><span className="text-xs text-muted-foreground">{record?.reference ?? 'Processo'}</span></div>
              <div><h2 className="font-semibold">{record?.title ?? 'Processo atribuído'}</h2><p className="text-sm text-muted-foreground">{record?.scope ?? 'Sem âmbito indicado.'}</p></div>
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
  const inspectionQuery = useQuery({
    queryKey: ['perito-field-inspection', user?.id, inspectionId],
    enabled: !!user?.id && !!inspectionId,
    queryFn: async () => {
      const { data, error } = await db.from('perito_inspections')
        .select('id,workspace_id,case_id,status,scheduled_at,performed_at,methodology,limitations')
        .eq('id', inspectionId!)
        .maybeSingle();
      if (error) throw error;
      return data as (AssignedInspection & { methodology: string | null; limitations: string | null }) | null;
    },
  });
  const inspection = inspectionQuery.data;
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
      const records = data ?? [];
      return Promise.all(records.map(async (record: Omit<Evidence, 'signedUrl'>) => {
        const { data: signed, error: signedError } = await supabase.storage
          .from('fkt-perito-evidence').createSignedUrl(record.storage_path, 300);
        if (signedError) throw signedError;
        return { ...record, signedUrl: signed.signedUrl } as Evidence;
      }));
    },
  });

  const loading = inspectionQuery.isLoading || caseQuery.isLoading || observationsQuery.isLoading
    || measurementsQuery.isLoading || analysisQuery.isLoading || evidenceQuery.isLoading;
  const failed = inspectionQuery.isError || caseQuery.isError || observationsQuery.isError
    || measurementsQuery.isError || analysisQuery.isError || evidenceQuery.isError;

  if (loading) return <main className="flex min-h-screen items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></main>;
  if (failed || !inspection) return <main className="mx-auto max-w-xl space-y-3 p-6"><Button asChild variant="ghost"><Link to="/campo/perito"><ArrowLeft className="mr-2 h-4 w-4" />Voltar às vistorias</Link></Button><Card><CardHeader><CardTitle>Vistoria indisponível</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">A vistoria não existe, não está atribuída à sua conta ou deixou de estar autorizada.</p></CardContent></Card></main>;

  const record = caseQuery.data;
  const measurements = measurementsQuery.data ?? [];
  const analyses = analysisQuery.data ?? [];
  const evidence = evidenceQuery.data ?? [];

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl space-y-5 px-4 py-6">
      <Button asChild variant="ghost" className="-ml-3"><Link to="/campo/perito"><ArrowLeft className="mr-2 h-4 w-4" />As minhas vistorias</Link></Button>
      <CampoHeader
        moduleName="FKT Perito"
        title={record?.title ?? 'Vistoria atribuída'}
        description={[record?.reference, statusLabels[inspection.status] ?? inspection.status].filter(Boolean).join(' · ')}
      />
      {inspection.methodology && <Card><CardHeader><CardTitle className="text-base">Metodologia</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm">{inspection.methodology}</p></CardContent></Card>}
      {inspection.limitations && <Card><CardHeader><CardTitle className="text-base">Limitações</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm">{inspection.limitations}</p></CardContent></Card>}
      <FieldObservationForm
        workspaceId={inspection.workspace_id}
        inspectionId={inspection.id}
        onCreated={() => { void queryClient.invalidateQueries({ queryKey: ['perito-field-observations', inspection.workspace_id, inspectionId] }); }}
      />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Observações e evidências</h2>
        {(observationsQuery.data ?? []).length === 0 ? <Card><CardContent className="py-5 text-sm text-muted-foreground">Ainda não existem observações registadas.</CardContent></Card> : (observationsQuery.data ?? []).map(observation => (
          <Card key={observation.id}>
            <CardHeader><CardTitle className="text-base">{observation.title}</CardTitle><p className="text-xs text-muted-foreground">{[observation.anomaly_type, observation.severity, observation.observed_at ? new Date(observation.observed_at).toLocaleString('pt-PT') : null].filter(Boolean).join(' · ')}</p></CardHeader>
            <CardContent className="space-y-3">
              {observation.description && <p className="whitespace-pre-wrap text-sm">{observation.description}</p>}
              {measurements.filter(item => item.observation_id === observation.id).map(item => <div key={item.id} className="rounded-md border p-3 text-sm"><p className="font-medium">Medição · {item.metric}</p><p>{item.measured_value} {item.unit}</p></div>)}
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
              {analyses.filter(item => item.observation_id === observation.id).map(item => <div key={item.id} className="rounded-md border p-3 text-sm"><p className="font-medium">{item.entry_type}</p><p className="whitespace-pre-wrap">{item.content}</p>{item.rationale && <p className="mt-1 text-muted-foreground">Fundamentação: {item.rationale}</p>}{item.limitations && <p className="mt-1 text-muted-foreground">Limitações: {item.limitations}</p>}</div>)}
              {evidence.filter(item => item.observation_id === observation.id).map(item => item.media_type.startsWith('image/') ? <a key={item.id} href={item.signedUrl} target="_blank" rel="noreferrer" className="block"><img src={item.signedUrl} alt={item.caption ?? 'Evidência fotográfica'} className="max-h-80 w-full rounded-md border object-contain" /><span className="text-xs text-muted-foreground">{item.caption ?? 'Evidência fotográfica'}</span></a> : <a key={item.id} href={item.signedUrl} target="_blank" rel="noreferrer" className="text-sm underline">{item.caption ?? 'Abrir documento'}</a>)}
            </CardContent>
          </Card>
        ))}
      </section>
      <Card><CardContent className="py-4 text-xs text-muted-foreground">Os registos são acrescentados sem alterar os anteriores. A correção de registos e a análise técnica continuam reservadas ao Escritório.</CardContent></Card>
    </main>
  );
}
