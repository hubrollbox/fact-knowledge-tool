import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ClipboardList, Loader2, MapPin } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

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
      <header className="space-y-1">
        <p className="text-xs font-semibold tracking-widest text-muted-foreground">FKT · PERITO</p>
        <h1 className="text-2xl font-bold">As minhas vistorias</h1>
        <p className="text-sm text-muted-foreground">Só são apresentadas vistorias atribuídas à sua conta. O acesso é validado no servidor.</p>
      </header>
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
      <header className="space-y-1">
        <p className="text-xs font-semibold tracking-widest text-muted-foreground">FKT · PERITO · CAMPO</p>
        <h1 className="text-2xl font-bold">{record?.title ?? 'Vistoria atribuída'}</h1>
        <p className="text-sm text-muted-foreground">{record?.reference ?? ''} · {statusLabels[inspection.status] ?? inspection.status}</p>
      </header>
      {inspection.methodology && <Card><CardHeader><CardTitle className="text-base">Metodologia</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm">{inspection.methodology}</p></CardContent></Card>}
      {inspection.limitations && <Card><CardHeader><CardTitle className="text-base">Limitações</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm">{inspection.limitations}</p></CardContent></Card>}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Observações e evidências</h2>
        {(observationsQuery.data ?? []).length === 0 ? <Card><CardContent className="py-5 text-sm text-muted-foreground">Ainda não existem observações registadas.</CardContent></Card> : (observationsQuery.data ?? []).map(observation => (
          <Card key={observation.id}>
            <CardHeader><CardTitle className="text-base">{observation.title}</CardTitle><p className="text-xs text-muted-foreground">{[observation.anomaly_type, observation.severity, observation.observed_at ? new Date(observation.observed_at).toLocaleString('pt-PT') : null].filter(Boolean).join(' · ')}</p></CardHeader>
            <CardContent className="space-y-3">
              {observation.description && <p className="whitespace-pre-wrap text-sm">{observation.description}</p>}
              {measurements.filter(item => item.observation_id === observation.id).map(item => <div key={item.id} className="rounded-md border p-3 text-sm"><p className="font-medium">Medição · {item.metric}</p><p>{item.measured_value} {item.unit}</p></div>)}
              {analyses.filter(item => item.observation_id === observation.id).map(item => <div key={item.id} className="rounded-md border p-3 text-sm"><p className="font-medium">{item.entry_type}</p><p className="whitespace-pre-wrap">{item.content}</p>{item.rationale && <p className="mt-1 text-muted-foreground">Fundamentação: {item.rationale}</p>}{item.limitations && <p className="mt-1 text-muted-foreground">Limitações: {item.limitations}</p>}</div>)}
              {evidence.filter(item => item.observation_id === observation.id).map(item => item.media_type.startsWith('image/') ? <a key={item.id} href={item.signedUrl} target="_blank" rel="noreferrer" className="block"><img src={item.signedUrl} alt={item.caption ?? 'Evidência fotográfica'} className="max-h-80 w-full rounded-md border object-contain" /><span className="text-xs text-muted-foreground">{item.caption ?? 'Evidência fotográfica'}</span></a> : <a key={item.id} href={item.signedUrl} target="_blank" rel="noreferrer" className="text-sm underline">{item.caption ?? 'Abrir documento'}</a>)}
            </CardContent>
          </Card>
        ))}
      </section>
      <Card><CardContent className="py-4 text-xs text-muted-foreground">Modo de consulta. O registo e a alteração de dados ainda não estão disponíveis nesta versão Campo.</CardContent></Card>
    </main>
  );
}
