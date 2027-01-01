import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MapPin, Plus, ClipboardList, Paperclip, FileText, Image as ImageIcon, Play, CheckCircle2, XCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { QueryState } from '@/components/common/QueryState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { openPrivateStorageFile } from '@/lib/openPrivateStorageFile';
import { fetchAllPages } from '@/lib/fetchAllPages';

type Area = { id: string; name: string; area_type: string; description: string | null; sort_order: number; parent_area_id: string | null };
type Observation = { id: string; area_id: string | null; title: string; description: string; anomaly_type: string | null; severity: string; observed_at: string; created_at: string };
type Inspection = { id: string; case_id: string; property_id: string | null; inspection_type: string | null; status: string; scheduled_at: string | null; performed_at: string | null; methodology: string | null; limitations: string | null; created_at: string };
type Evidence = { id: string; observation_id: string; storage_path: string; media_type: string; caption: string | null; captured_at: string | null; created_at: string };
type Measurement = { id: string; observation_id: string; metric: string; measured_value: number; unit: string; method: string | null; instrument: string | null; measured_at: string };
type AnalysisEntry = { id: string; observation_id: string; entry_type: string; content: string; rationale: string | null; limitations: string | null; created_at: string };
type RecordChange = { id: string; observation_id: string | null; measurement_id: string | null; analysis_entry_id: string | null; change_type: 'correction' | 'addendum'; reason: string; content: string; created_by: string; created_at: string };
type InspectionStatusEvent = { id: string; from_status: string; to_status: string; changed_by: string; changed_by_name: string; changed_at: string };

const areaLabels: Record<string, string> = { interior: 'Interior', exterior: 'Exterior', room: 'Divisão', system: 'Sistema', element: 'Elemento', common_area: 'Área comum', other: 'Outra' };
const severityLabels: Record<string, string> = { not_assessed: 'Por avaliar', low: 'Baixa', moderate: 'Moderada', high: 'Elevada', critical: 'Crítica' };
const analysisLabels: Record<string, string> = { hypothesis: 'Hipótese', analysis: 'Análise', conclusion: 'Conclusão', recommendation: 'Recomendação' };
const inspectionStatusLabels: Record<string, string> = { planned: 'Planeada', in_progress: 'Em curso', completed: 'Concluída', cancelled: 'Cancelada' };

export function PeritoInspectionDetail() {
  const { id: caseId, inspectionId } = useParams<{ id: string; inspectionId: string }>();
  const { workspace } = useModuloActivo();
  const { canWrite } = useWorkspaceRole();
  const queryClient = useQueryClient();
  const [areaName, setAreaName] = useState('');
  const [areaType, setAreaType] = useState('room');
  const [areaDescription, setAreaDescription] = useState('');
  const [observationTitle, setObservationTitle] = useState('');
  const [observationDescription, setObservationDescription] = useState('');
  const [observationArea, setObservationArea] = useState('none');
  const [anomalyType, setAnomalyType] = useState('');
  const [severity, setSeverity] = useState('not_assessed');
  const [uploadingObservationId, setUploadingObservationId] = useState<string | null>(null);
  const [measurementObservationId, setMeasurementObservationId] = useState<string | null>(null);
  const [metric, setMetric] = useState('');
  const [measuredValue, setMeasuredValue] = useState('');
  const [measurementUnit, setMeasurementUnit] = useState('');
  const [measurementMethod, setMeasurementMethod] = useState('');
  const [measurementInstrument, setMeasurementInstrument] = useState('');
  const [analysisObservationId, setAnalysisObservationId] = useState<string | null>(null);
  const [analysisType, setAnalysisType] = useState('hypothesis');
  const [analysisContent, setAnalysisContent] = useState('');
  const [analysisRationale, setAnalysisRationale] = useState('');
  const [analysisLimitations, setAnalysisLimitations] = useState('');
  const [changeDraft, setChangeDraft] = useState<{ recordType: 'observation' | 'measurement' | 'analysis'; recordId: string; changeType: 'correction' | 'addendum' } | null>(null);
  const [changeReason, setChangeReason] = useState('');
  const [changeContent, setChangeContent] = useState('');

  const inspectionQuery = useQuery({
    queryKey: ['perito-inspection', workspace?.id, caseId, inspectionId],
    enabled: !!workspace?.id && !!caseId && !!inspectionId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_inspections')
        .select('id, case_id, property_id, inspection_type, status, scheduled_at, performed_at, methodology, limitations, created_at')
        .eq('workspace_id', workspace!.id).eq('case_id', caseId!).eq('id', inspectionId!).maybeSingle();
      if (error) throw error;
      return data as Inspection | null;
    },
  });

  const statusEventsQuery = useQuery({
    queryKey: ['perito-inspection-status-events', workspace?.id, inspectionId],
    enabled: !!workspace?.id && !!inspectionId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('perito_inspection_status_history', {
        _workspace_id: workspace!.id,
        _inspection_id: inspectionId!,
      });
      if (error) throw error;
      return (data ?? []) as InspectionStatusEvent[];
    },
  });

  const technicianQuery = useQuery({
    queryKey: ['perito-inspection-technician-label', workspace?.id, inspectionId],
    enabled: !!workspace?.id && !!inspectionQuery.data?.id,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('perito_inspection_technician_label', {
        _workspace_id: workspace!.id,
        _inspection_id: inspectionQuery.data!.id,
      });
      if (error) throw error;
      return data as string | null;
    },
  });

  const propertyQuery = useQuery({
    queryKey: ['perito-inspection-property', workspace?.id, inspectionQuery.data?.property_id],
    enabled: !!workspace?.id && !!inspectionQuery.data?.property_id,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Perito tables are not yet represented in generated Supabase types.
      const { data, error } = await (supabase as any).from('perito_properties')
        .select('id,address,locality,postal_code')
        .eq('workspace_id', workspace!.id)
        .eq('id', inspectionQuery.data!.property_id!)
        .maybeSingle();
      if (error) throw error;
      return data as { id: string; address: string; locality: string | null; postal_code: string | null } | null;
    },
  });

  const areasQuery = useQuery({
    queryKey: ['perito-inspection-areas', workspace?.id, inspectionId],
    enabled: !!workspace?.id && !!inspectionId,
    queryFn: async () => {
      return fetchAllPages<Area>((from, to) => supabase.from('perito_inspection_areas')
        .select('id, name, area_type, description, sort_order, parent_area_id')
        .eq('workspace_id', workspace!.id).eq('inspection_id', inspectionId!)
        .order('sort_order').order('created_at').order('id').range(from, to));
    },
  });

  const observationsQuery = useQuery({
    queryKey: ['perito-observations', workspace?.id, inspectionId],
    enabled: !!workspace?.id && !!inspectionId,
    queryFn: async () => {
      return fetchAllPages<Observation>((from, to) => supabase.from('perito_observations')
        .select('id, area_id, title, description, anomaly_type, severity, observed_at, created_at')
        .eq('workspace_id', workspace!.id).eq('inspection_id', inspectionId!)
        .order('observed_at', { ascending: false }).order('id').range(from, to));
    },
  });

  const evidenceQuery = useQuery({
    queryKey: ['perito-evidence', workspace?.id, inspectionId, observationsQuery.data?.map((item) => item.id).join(',')],
    enabled: !!workspace?.id && !!inspectionId && !!observationsQuery.data,
    queryFn: async () => {
      const observationIds = (observationsQuery.data ?? []).map((item) => item.id);
      if (!observationIds.length) return [] as Evidence[];
      return fetchAllPages<Evidence>((from, to) => supabase.from('perito_evidence')
        .select('id, observation_id, storage_path, media_type, caption, captured_at, created_at')
        .eq('workspace_id', workspace!.id).in('observation_id', observationIds)
        .order('created_at', { ascending: false }).order('id').range(from, to));
    },
  });

  const measurementsQuery = useQuery({
    queryKey: ['perito-measurements', workspace?.id, inspectionId, observationsQuery.data?.map((item) => item.id).join(',')],
    enabled: !!workspace?.id && !!inspectionId && !!observationsQuery.data,
    queryFn: async () => {
      const ids = (observationsQuery.data ?? []).map((item) => item.id);
      if (!ids.length) return [] as Measurement[];
      return fetchAllPages<Measurement>((from, to) => supabase.from('perito_measurements')
        .select('id, observation_id, metric, measured_value, unit, method, instrument, measured_at')
        .eq('workspace_id', workspace!.id).in('observation_id', ids)
        .order('measured_at', { ascending: false }).order('id').range(from, to));
    },
  });

  const analysisQuery = useQuery({
    queryKey: ['perito-analysis-entries', workspace?.id, inspectionId, observationsQuery.data?.map((item) => item.id).join(',')],
    enabled: !!workspace?.id && !!inspectionId && !!observationsQuery.data,
    queryFn: async () => {
      const ids = (observationsQuery.data ?? []).map((item) => item.id);
      if (!ids.length) return [] as AnalysisEntry[];
      return fetchAllPages<AnalysisEntry>((from, to) => supabase.from('perito_analysis_entries')
        .select('id, observation_id, entry_type, content, rationale, limitations, created_at')
        .eq('workspace_id', workspace!.id).in('observation_id', ids)
        .order('created_at', { ascending: true }).order('id').range(from, to));
    },
  });

  const recordChangesQuery = useQuery({
    queryKey: ['perito-record-amendments', workspace?.id, inspectionId, observationsQuery.data?.map((item) => item.id).join(',')],
    enabled: !!workspace?.id && !!inspectionId && !!observationsQuery.data,
    queryFn: async () => {
      const observationIds = (observationsQuery.data ?? []).map((item) => item.id);
      const measurementIds = (measurementsQuery.data ?? []).map((item) => item.id);
      const analysisIds = (analysisQuery.data ?? []).map((item) => item.id);
      const filters = [
        observationIds.length ? `observation_id.in.(${observationIds.join(',')})` : '',
        measurementIds.length ? `measurement_id.in.(${measurementIds.join(',')})` : '',
        analysisIds.length ? `analysis_entry_id.in.(${analysisIds.join(',')})` : '',
      ].filter(Boolean);
      if (!filters.length) return [] as RecordChange[];
      return fetchAllPages<RecordChange>((from, to) => (supabase as any).from('perito_record_amendments')
        .select('id, observation_id, measurement_id, analysis_entry_id, change_type, reason, content, created_by, created_at')
        .eq('workspace_id', workspace!.id).or(filters.join(','))
        .order('created_at', { ascending: true }).order('id').range(from, to));
    },
  });

  const createMeasurement = useMutation({
    mutationFn: async () => {
      if (!workspace?.id || !measurementObservationId) throw new Error('Seleccione uma observação.');
      const value = Number(measuredValue.replace(',', '.'));
      if (!Number.isFinite(value)) throw new Error('O valor medido não é válido.');
      const { error } = await supabase.rpc('perito_create_measurement', {
        _workspace_id: workspace.id, _observation_id: measurementObservationId,
        _metric: metric.trim(), _measured_value: value, _unit: measurementUnit.trim(),
        _method: measurementMethod.trim() || null, _instrument: measurementInstrument.trim() || null,
        _measured_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['perito-measurements', workspace?.id, inspectionId] });
      setMeasurementObservationId(null); setMetric(''); setMeasuredValue(''); setMeasurementUnit(''); setMeasurementMethod(''); setMeasurementInstrument('');
      toast.success('Medição registada.');
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível registar a medição.'),
  });

  const createAnalysisEntry = useMutation({
    mutationFn: async () => {
      if (!workspace?.id || !analysisObservationId) throw new Error('Seleccione uma observação.');
      const { error } = await supabase.rpc('perito_create_analysis_entry', {
        _workspace_id: workspace.id, _observation_id: analysisObservationId,
        _entry_type: analysisType, _content: analysisContent.trim(),
        _rationale: analysisRationale.trim() || null, _limitations: analysisLimitations.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['perito-analysis-entries', workspace?.id, inspectionId] });
      setAnalysisObservationId(null); setAnalysisType('hypothesis'); setAnalysisContent(''); setAnalysisRationale(''); setAnalysisLimitations('');
      toast.success('Registo técnico guardado.');
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível guardar a análise.'),
  });

  const transitionInspection = useMutation({
    mutationFn: async (nextStatus: 'in_progress' | 'completed' | 'cancelled') => {
      if (!workspace?.id || !inspectionQuery.data) throw new Error('Vistoria ou workspace não seleccionado.');
      const { error } = await (supabase as any).rpc('perito_transition_inspection_status', {
        _workspace_id: workspace.id,
        _inspection_id: inspectionQuery.data.id,
        _expected_status: inspectionQuery.data.status,
        _next_status: nextStatus,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['perito-inspection', workspace?.id, caseId, inspectionId] }),
        queryClient.invalidateQueries({ queryKey: ['perito-inspections', workspace?.id, caseId] }),
        queryClient.invalidateQueries({ queryKey: ['perito-property-history-inspections', workspace?.id] }),
        queryClient.invalidateQueries({ queryKey: ['perito-inspection-status-events', workspace?.id, inspectionId] }),
      ]);
      toast.success('Estado da vistoria actualizado.');
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível actualizar o estado da vistoria.'),
  });

  const createRecordChange = useMutation({
    mutationFn: async () => {
      if (!workspace?.id || !changeDraft) throw new Error('Seleccione o registo a alterar.');
      const { error } = await supabase.rpc('perito_create_record_amendment', {
        _workspace_id: workspace.id,
        _record_type: changeDraft.recordType,
        _record_id: changeDraft.recordId,
        _change_type: changeDraft.changeType,
        _reason: changeReason.trim(),
        _content: changeContent.trim(),
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['perito-record-amendments', workspace?.id, inspectionId] });
      setChangeDraft(null); setChangeReason(''); setChangeContent('');
      toast.success('Rectificação/adenda registada. O registo original foi preservado.');
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível registar a rectificação/adenda.'),
  });

  const openRecordChange = (recordType: 'observation' | 'measurement' | 'analysis', recordId: string, changeType: 'correction' | 'addendum') => {
    setChangeDraft({ recordType, recordId, changeType });
    setChangeReason('');
    setChangeContent('');
  };

  const renderRecordChangeEditor = (recordType: 'observation' | 'measurement' | 'analysis', recordId: string) => {
    if (!changeDraft || changeDraft.recordType !== recordType || changeDraft.recordId !== recordId) return null;
    return (
      <div className="mt-3 space-y-2 rounded-md border border-primary/30 bg-muted/30 p-3">
        <p className="text-sm font-medium">{changeDraft.changeType === 'correction' ? 'Rectificação do registo' : 'Adenda ao registo'}</p>
        <div className="space-y-1">
          <label className="text-xs font-medium">Motivo (obrigatório)</label>
          <Textarea value={changeReason} onChange={(event) => setChangeReason(event.target.value)} maxLength={2000} placeholder="Explique por que razão é necessário corrigir ou complementar o registo." />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium">{changeDraft.changeType === 'correction' ? 'Informação corrigida' : 'Informação adicional'} (obrigatório)</label>
          <Textarea value={changeContent} onChange={(event) => setChangeContent(event.target.value)} maxLength={10000} placeholder={changeDraft.changeType === 'correction' ? 'Registe claramente a informação correcta. O conteúdo original permanece no histórico.' : 'Registe a informação adicional sem invalidar o conteúdo anterior.'} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => createRecordChange.mutate()} disabled={createRecordChange.isPending || changeReason.trim().length < 3 || changeContent.trim().length < 2}>{createRecordChange.isPending ? 'A guardar…' : 'Guardar registo'}</Button>
          <Button size="sm" variant="outline" onClick={() => { setChangeDraft(null); setChangeReason(''); setChangeContent(''); }}>Cancelar</Button>
        </div>
      </div>
    );
  };

  const uploadEvidence = async (observationId: string, file?: File) => {
    if (!file || !workspace?.id) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Formato não permitido. Utilize JPEG, PNG, WebP ou PDF.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('O ficheiro excede o limite de 10 MiB.');
      return;
    }
    setUploadingObservationId(observationId);
    try {
      const form = new FormData();
      form.append('workspace_id', workspace.id);
      form.append('observation_id', observationId);
      form.append('file', file, file.name);
      form.append('caption', file.name);
      const { data, error } = await supabase.functions.invoke('upload-perito-evidence', { body: form });
      if (error) throw error;
      if (!data || data.security_status !== 'clean' || typeof data.id !== 'string') {
        throw new Error('A evidência não foi validada pelo serviço de segurança.');
      }
      await queryClient.invalidateQueries({ queryKey: ['perito-evidence', workspace.id, inspectionId] });
      toast.success('Evidência analisada e associada à observação.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível carregar a evidência.');
    } finally {
      setUploadingObservationId(null);
    }
  };

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['perito-inspection-areas', workspace?.id, inspectionId] }),
      queryClient.invalidateQueries({ queryKey: ['perito-observations', workspace?.id, inspectionId] }),
    ]);
  };

  const createArea = useMutation({
    mutationFn: async () => {
      if (!workspace?.id || !inspectionId) throw new Error('Workspace ou vistoria não seleccionados.');
      const { data, error } = await supabase.rpc('perito_create_inspection_area', {
        _workspace_id: workspace.id, _inspection_id: inspectionId,
        _name: areaName.trim(), _area_type: areaType,
        _description: areaDescription.trim() || null, _parent_area_id: null,
        _sort_order: (areasQuery.data?.length ?? 0),
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async () => { await refresh(); setAreaName(''); setAreaDescription(''); toast.success('Zona registada.'); },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível criar a zona.'),
  });

  const createObservation = useMutation({
    mutationFn: async () => {
      if (!workspace?.id || !inspectionId) throw new Error('Workspace ou vistoria não seleccionados.');
      const { data, error } = await supabase.rpc('perito_create_observation', {
        _workspace_id: workspace.id, _inspection_id: inspectionId,
        _title: observationTitle.trim(), _description: observationDescription.trim(),
        _area_id: observationArea === 'none' ? null : observationArea,
        _anomaly_type: anomalyType.trim() || null, _severity: severity,
        _observed_at: new Date().toISOString(),
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await refresh();
      setObservationTitle(''); setObservationDescription(''); setObservationArea('none'); setAnomalyType(''); setSeverity('not_assessed');
      toast.success('Observação registada.');
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível registar a observação.'),
  });

  if (inspectionQuery.isLoading) return <QueryState loading skeletonRows={3}>{null}</QueryState>;
  if (inspectionQuery.isError) return <div className="space-y-2" role="alert"><p className="text-sm text-destructive">Não foi possível carregar a vistoria.</p><Button size="sm" variant="outline" onClick={() => void inspectionQuery.refetch()}>Tentar novamente</Button></div>;
  if (!inspectionQuery.data) return <div className="space-y-4"><p className="text-sm text-muted-foreground">Vistoria não encontrada neste processo e workspace.</p><Button asChild variant="outline"><Link to={`/perito/processo/${caseId}`}><ArrowLeft className="mr-2 h-4 w-4" />Voltar ao processo</Link></Button></div>;

  const inspection = inspectionQuery.data;
  const areaNameById = new Map((areasQuery.data ?? []).map((area) => [area.id, area.name]));

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to={`/perito/processo/${caseId}`}><ArrowLeft className="mr-2 h-4 w-4" />Processo</Link></Button>
      <PageHeader title="Vistoria" description={inspection.scheduled_at ? `Agendada para ${new Date(inspection.scheduled_at).toLocaleString('pt-PT')}` : 'Registo de observação no local'} />
      <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2"><Badge variant="outline">{inspectionStatusLabels[inspection.status] ?? inspection.status}</Badge>{inspection.inspection_type && <Badge variant="secondary">{inspection.inspection_type}</Badge>}{inspection.performed_at && <Badge variant="secondary">Realizada: {new Date(inspection.performed_at).toLocaleString('pt-PT')}</Badge>}</div>{canWrite && inspection.status !== 'completed' && inspection.status !== 'cancelled' && <div className="flex flex-wrap gap-2">{inspection.status === 'planned' && <Button size="sm" onClick={() => transitionInspection.mutate('in_progress')} disabled={transitionInspection.isPending}><Play className="mr-2 h-4 w-4" />Iniciar vistoria</Button>}{inspection.status === 'in_progress' && <Button size="sm" onClick={() => transitionInspection.mutate('completed')} disabled={transitionInspection.isPending}><CheckCircle2 className="mr-2 h-4 w-4" />Concluir vistoria</Button>}<Button size="sm" variant="outline" onClick={() => transitionInspection.mutate('cancelled')} disabled={transitionInspection.isPending}><XCircle className="mr-2 h-4 w-4" />Cancelar</Button></div>}</div>
      <Card><CardHeader><CardTitle className="text-base">Histórico de estados</CardTitle></CardHeader><CardContent className="space-y-2">
        {statusEventsQuery.isLoading ? <p className="text-sm text-muted-foreground">A carregar histórico…</p> : statusEventsQuery.isError ? <div className="space-y-2"><p className="text-sm text-destructive">Não foi possível carregar o histórico de estados.</p><Button size="sm" variant="outline" onClick={() => void statusEventsQuery.refetch()}>Tentar novamente</Button></div> : !(statusEventsQuery.data ?? []).length ? <p className="text-sm text-muted-foreground">Ainda não existem alterações de estado registadas.</p> : (statusEventsQuery.data ?? []).map((event) => <div key={event.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-0"><p className="text-sm">{inspectionStatusLabels[event.from_status] ?? event.from_status} → {inspectionStatusLabels[event.to_status] ?? event.to_status}</p><p className="text-xs text-muted-foreground">{event.changed_by_name} · {new Date(event.changed_at).toLocaleString('pt-PT')}</p></div>)}
      </CardContent></Card>
      <Card><CardContent className="flex flex-wrap items-center gap-2 py-4">
        <p className="text-xs text-muted-foreground">Técnico responsável</p>
        {technicianQuery.isLoading ? <p className="text-sm text-muted-foreground">A carregar…</p> : technicianQuery.isError ? <div className="flex items-center gap-2"><p className="text-sm text-destructive">Não foi possível carregar o responsável.</p><Button size="sm" variant="outline" onClick={() => void technicianQuery.refetch()}>Tentar novamente</Button></div> : <p className="text-sm font-medium">{technicianQuery.data ?? 'Sem técnico atribuído'}</p>}
      </CardContent></Card>
      {inspection.property_id && <Card><CardContent className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="text-xs text-muted-foreground">Imóvel desta vistoria</p>{propertyQuery.isLoading ? <p className="text-sm text-muted-foreground">A carregar imóvel…</p> : propertyQuery.isError ? <div className="space-y-1"><p className="text-sm text-destructive">Não foi possível carregar os dados do imóvel.</p><Button size="sm" variant="outline" onClick={() => void propertyQuery.refetch()}>Tentar novamente</Button></div> : <><p className="font-medium">{propertyQuery.data?.address ?? 'Imóvel sem morada disponível'}</p><p className="text-xs text-muted-foreground">{[propertyQuery.data?.postal_code, propertyQuery.data?.locality].filter(Boolean).join(' · ')}</p></>}</div><Button asChild size="sm" variant="outline"><Link to={`/perito/imoveis/${inspection.property_id}`}>Histórico do imóvel</Link></Button></CardContent></Card>}
      {!inspection.property_id && <Card><CardContent className="py-3 text-sm text-amber-700 dark:text-amber-400">Esta vistoria ainda não tem um imóvel associado. A associação pode ser corrigida no detalhe do processo.</CardContent></Card>}
      {(inspection.methodology || inspection.limitations) && <Card><CardContent className="grid gap-3 py-4 sm:grid-cols-2">{inspection.methodology && <div><p className="text-xs text-muted-foreground">Metodologia</p><p className="text-sm">{inspection.methodology}</p></div>}{inspection.limitations && <div><p className="text-xs text-muted-foreground">Limitações</p><p className="text-sm">{inspection.limitations}</p></div>}</CardContent></Card>}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Zonas e divisões</h2><p className="text-sm text-muted-foreground">Organize a vistoria por espaços ou elementos observados.</p></div><Badge variant="outline">{areasQuery.data?.length ?? 0}</Badge></div>

        {areasQuery.isLoading ? <QueryState loading skeletonRows={2}>{null}</QueryState> : areasQuery.isError ? <div className="space-y-2"><p className="text-sm text-destructive">Não foi possível carregar as zonas.</p><Button size="sm" variant="outline" onClick={() => void areasQuery.refetch()}>Tentar novamente</Button></div> : !areasQuery.data?.length ? <Card><CardContent className="py-7 text-center text-sm text-muted-foreground"><MapPin className="mx-auto mb-2 h-7 w-7" />Ainda não existem zonas registadas.</CardContent></Card> :
          <div className="grid gap-2 sm:grid-cols-2">{areasQuery.data.map((area) => <Card key={area.id}><CardContent className="flex items-start gap-3 py-4"><MapPin className="mt-0.5 h-4 w-4 text-muted-foreground" /><div className="min-w-0"><p className="font-medium">{area.name}</p><p className="text-xs text-muted-foreground">{areaLabels[area.area_type] ?? area.area_type}</p>{area.description && <p className="mt-1 text-sm text-muted-foreground">{area.description}</p>}</div></CardContent></Card>)}</div>}
        {canWrite && <Card><CardHeader><CardTitle className="text-base">Adicionar zona</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><label htmlFor="perito-area-name" className="text-sm font-medium">Nome</label><Input id="perito-area-name" value={areaName} onChange={(e) => setAreaName(e.target.value)} maxLength={160} placeholder="Ex.: Sala, fachada norte…" /></div>
          <div className="space-y-1"><label className="text-sm font-medium">Tipo</label><Select value={areaType} onValueChange={setAreaType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(areaLabels).map(([value,label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1 sm:col-span-2"><label htmlFor="perito-area-description" className="text-sm font-medium">Descrição (opcional)</label><Textarea id="perito-area-description" value={areaDescription} onChange={(e) => setAreaDescription(e.target.value)} maxLength={3000} /></div>
          <div className="sm:col-span-2"><Button onClick={() => createArea.mutate()} disabled={createArea.isPending || areaName.trim().length < 1}><Plus className="mr-2 h-4 w-4" />{createArea.isPending ? 'A guardar…' : 'Registar zona'}</Button></div>
        </CardContent></Card>}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Observações</h2><p className="text-sm text-muted-foreground">Registe factos observáveis, sem confundir observação com hipótese ou conclusão.</p></div><Badge variant="outline">{observationsQuery.data?.length ?? 0}</Badge></div>

        {observationsQuery.isLoading ? <QueryState loading skeletonRows={3}>{null}</QueryState> : observationsQuery.isError ? <div className="space-y-2"><p className="text-sm text-destructive">Não foi possível carregar as observações.</p><Button size="sm" variant="outline" onClick={() => void observationsQuery.refetch()}>Tentar novamente</Button></div> : !observationsQuery.data?.length ? <Card><CardContent className="py-7 text-center text-sm text-muted-foreground"><ClipboardList className="mx-auto mb-2 h-7 w-7" />Ainda não existem observações.</CardContent></Card> :
          <div className="space-y-3">{observationsQuery.data.map((item) => <Card key={item.id} id={`perito-observation-${item.id}`}><CardHeader className="pb-2"><div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle className="text-base">{item.title}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{item.area_id ? areaNameById.get(item.area_id) ?? 'Zona' : 'Sem zona'} · {new Date(item.observed_at).toLocaleString('pt-PT')}</p></div><Badge variant="outline">{severityLabels[item.severity] ?? item.severity}</Badge></div></CardHeader><CardContent className="space-y-3"><p className="whitespace-pre-wrap text-sm">{item.description}</p>{item.anomaly_type && <p className="text-xs text-muted-foreground">Tipo registado: {item.anomaly_type}</p>}
            {canWrite && <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => openRecordChange('observation', item.id, 'correction')}>Rectificar observação</Button><Button size="sm" variant="outline" onClick={() => openRecordChange('observation', item.id, 'addendum')}>Adicionar adenda</Button></div>}
            {renderRecordChangeEditor('observation', item.id)}
            <div className="space-y-2 border-t pt-3">
              <div className="flex items-center gap-2 text-sm font-medium"><Paperclip className="h-4 w-4" />Evidências</div>
              {evidenceQuery.isLoading && <p className="text-xs text-muted-foreground">A carregar evidências…</p>}
              {evidenceQuery.isError && <div className="space-y-1"><p className="text-xs text-destructive">Não foi possível carregar as evidências desta observação.</p><Button size="sm" variant="outline" onClick={() => void evidenceQuery.refetch()}>Tentar novamente</Button></div>}
              {!evidenceQuery.isLoading && !evidenceQuery.isError && !(evidenceQuery.data ?? []).some((evidence) => evidence.observation_id === item.id) && <p className="text-xs text-muted-foreground">Ainda não existem evidências associadas.</p>}
              {(evidenceQuery.data ?? []).filter((evidence) => evidence.observation_id === item.id).map((evidence) => <button key={evidence.id} type="button" onClick={() => { void openPrivateStorageFile('fkt-perito-evidence', evidence.storage_path); }} className="flex items-center gap-2 text-left text-sm text-primary underline-offset-4 hover:underline">{evidence.media_type === 'application/pdf' ? <FileText className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />}{evidence.caption || 'Abrir ficheiro'}<span className="text-xs text-muted-foreground">({evidence.media_type}) · Captura: {evidence.captured_at ? new Date(evidence.captured_at).toLocaleString('pt-PT') : 'data não registada'}</span></button>)}
              <div className="space-y-2 border-t pt-3">
                <p className="text-sm font-medium">Medições</p>
                {measurementsQuery.isLoading && <p className="text-xs text-muted-foreground">A carregar medições…</p>}{measurementsQuery.isError && <div className="space-y-1"><p className="text-xs text-destructive">Não foi possível carregar as medições.</p><Button size="sm" variant="outline" onClick={() => void measurementsQuery.refetch()}>Tentar novamente</Button></div>}{(measurementsQuery.data ?? []).filter((entry) => entry.observation_id === item.id).map((entry) => <div key={entry.id} className="rounded-md bg-muted/50 p-2 text-sm"><p className="font-medium">{entry.metric}: {entry.measured_value} {entry.unit}</p><p className="text-xs text-muted-foreground">{[entry.method, entry.instrument && `Instrumento: ${entry.instrument}`, new Date(entry.measured_at).toLocaleString('pt-PT')].filter(Boolean).join(' · ')}</p>{canWrite && <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => openRecordChange('measurement', entry.id, 'correction')}>Rectificar medição</Button><Button size="sm" variant="outline" onClick={() => openRecordChange('measurement', entry.id, 'addendum')}>Adicionar adenda</Button></div>}{renderRecordChangeEditor('measurement', entry.id)}</div>)}
                {canWrite && inspection.status === 'in_progress' && <div className="space-y-2 rounded-md border p-3">
                  <p className="text-xs font-medium">Adicionar medição</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input aria-label="Parâmetro medido" placeholder="Parâmetro (ex.: humidade)" value={measurementObservationId === item.id ? metric : ''} onChange={(e) => { setMeasurementObservationId(item.id); setMetric(e.target.value); }} />
                    <Input aria-label="Valor medido" placeholder="Valor" inputMode="decimal" value={measurementObservationId === item.id ? measuredValue : ''} onChange={(e) => { setMeasurementObservationId(item.id); setMeasuredValue(e.target.value); }} />
                    <Input aria-label="Unidade de medida" placeholder="Unidade (%, °C, mm…)" value={measurementObservationId === item.id ? measurementUnit : ''} onChange={(e) => { setMeasurementObservationId(item.id); setMeasurementUnit(e.target.value); }} />
                    <Input aria-label="Método de medição" placeholder="Método (opcional)" value={measurementObservationId === item.id ? measurementMethod : ''} onChange={(e) => { setMeasurementObservationId(item.id); setMeasurementMethod(e.target.value); }} />
                    <Input aria-label="Instrumento de medição" placeholder="Instrumento (opcional)" value={measurementObservationId === item.id ? measurementInstrument : ''} onChange={(e) => { setMeasurementObservationId(item.id); setMeasurementInstrument(e.target.value); }} />
                    <Button size="sm" onClick={() => createMeasurement.mutate()} disabled={createMeasurement.isPending || measurementObservationId !== item.id || !metric.trim() || !measuredValue.trim() || !measurementUnit.trim()}>{createMeasurement.isPending ? 'A guardar…' : 'Registar medição'}</Button>
                  </div>
                </div>}
              </div>
              <div className="space-y-2 border-t pt-3">
                <p className="text-sm font-medium">Análise técnica</p>
                {analysisQuery.isLoading && <p className="text-xs text-muted-foreground">A carregar análise técnica…</p>}{analysisQuery.isError && <div className="space-y-1"><p className="text-xs text-destructive">Não foi possível carregar a análise técnica.</p><Button size="sm" variant="outline" onClick={() => void analysisQuery.refetch()}>Tentar novamente</Button></div>}{(analysisQuery.data ?? []).filter((entry) => entry.observation_id === item.id).map((entry) => <div key={entry.id} className="rounded-md border p-3"><Badge variant="outline">{analysisLabels[entry.entry_type] ?? entry.entry_type}</Badge><p className="mt-2 whitespace-pre-wrap text-sm">{entry.content}</p>{entry.rationale && <p className="mt-2 text-xs text-muted-foreground">Fundamento: {entry.rationale}</p>}{entry.limitations && <p className="mt-1 text-xs text-muted-foreground">Limitações: {entry.limitations}</p>}{canWrite && <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => openRecordChange('analysis', entry.id, 'correction')}>Rectificar análise</Button><Button size="sm" variant="outline" onClick={() => openRecordChange('analysis', entry.id, 'addendum')}>Adicionar adenda</Button></div>}{renderRecordChangeEditor('analysis', entry.id)}</div>)}
                {canWrite && <div className="space-y-2 rounded-md border p-3">
                  <p className="text-xs font-medium">Adicionar registo técnico</p>
                  <Select value={analysisObservationId === item.id ? analysisType : 'hypothesis'} onValueChange={(value) => { setAnalysisObservationId(item.id); setAnalysisType(value); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(analysisLabels).map(([value,label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
                  <Textarea aria-label="Conteúdo técnico" placeholder="Registe a hipótese, análise, conclusão ou recomendação…" value={analysisObservationId === item.id ? analysisContent : ''} onChange={(e) => { setAnalysisObservationId(item.id); setAnalysisContent(e.target.value); }} maxLength={10000} />
                  <Input aria-label="Fundamento" placeholder="Fundamento (opcional)" value={analysisObservationId === item.id ? analysisRationale : ''} onChange={(e) => { setAnalysisObservationId(item.id); setAnalysisRationale(e.target.value); }} maxLength={5000} />
                  <Input aria-label="Limitações" placeholder="Limitações (opcional)" value={analysisObservationId === item.id ? analysisLimitations : ''} onChange={(e) => { setAnalysisObservationId(item.id); setAnalysisLimitations(e.target.value); }} maxLength={5000} />
                  <Button size="sm" onClick={() => createAnalysisEntry.mutate()} disabled={createAnalysisEntry.isPending || analysisObservationId !== item.id || analysisContent.trim().length < 2}>{createAnalysisEntry.isPending ? 'A guardar…' : 'Guardar registo técnico'}</Button>
                </div>}
              </div>
              {recordChangesQuery.isLoading ? <p className="text-xs text-muted-foreground">A carregar rectificações e adendas…</p> : (recordChangesQuery.data ?? []).filter((change) => change.observation_id === item.id || (measurementsQuery.data ?? []).some((entry) => entry.id === change.measurement_id && entry.observation_id === item.id) || (analysisQuery.data ?? []).some((entry) => entry.id === change.analysis_entry_id && entry.observation_id === item.id)).length > 0 && <div className="space-y-2 border-t pt-3"><p className="text-sm font-medium">Histórico de rectificações e adendas</p>{(recordChangesQuery.data ?? []).filter((change) => change.observation_id === item.id || (measurementsQuery.data ?? []).some((entry) => entry.id === change.measurement_id && entry.observation_id === item.id) || (analysisQuery.data ?? []).some((entry) => entry.id === change.analysis_entry_id && entry.observation_id === item.id)).map((change) => <div key={change.id} className="rounded-md border p-3"><div className="flex flex-wrap items-center gap-2"><Badge variant={change.change_type === 'correction' ? 'default' : 'secondary'}>{change.change_type === 'correction' ? 'Rectificação' : 'Adenda'}</Badge><span className="text-xs text-muted-foreground">{change.observation_id ? 'Observação' : change.measurement_id ? 'Medição' : 'Análise técnica'} · {new Date(change.created_at).toLocaleString('pt-PT')}</span></div><p className="mt-2 text-xs text-muted-foreground">Motivo: {change.reason}</p><p className="mt-1 whitespace-pre-wrap text-sm">{change.content}</p></div>)}</div>}
              {recordChangesQuery.isError && <div className="space-y-1"><p className="text-xs text-destructive">Não foi possível carregar o histórico de rectificações e adendas.</p><Button size="sm" variant="outline" onClick={() => void recordChangesQuery.refetch()}>Tentar novamente</Button></div>}
              {evidenceQuery.isError && <div className="space-y-1"><p className="text-xs text-destructive">Não foi possível carregar as evidências.</p><Button size="sm" variant="outline" onClick={() => void evidenceQuery.refetch()}>Tentar novamente</Button></div>}
              {canWrite && inspection.status === 'in_progress' && <div><label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"><Paperclip className="h-4 w-4" />{uploadingObservationId === item.id ? 'A carregar…' : 'Adicionar fotografia ou PDF'}<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={uploadingObservationId !== null} onChange={(event) => { const file = event.target.files?.[0]; void uploadEvidence(item.id, file); event.currentTarget.value = ''; }} /></label><p className="mt-1 text-xs text-muted-foreground">JPEG, PNG, WebP ou PDF · máximo 10 MiB</p></div>}
            </div>
          </CardContent></Card>)}</div>}
        {canWrite && inspection.status === 'in_progress' && <Card><CardHeader><CardTitle className="text-base">Nova observação factual</CardTitle></CardHeader><CardContent className="space-y-3">
          <div className="space-y-1"><label htmlFor="perito-observation-title" className="text-sm font-medium">Título</label><Input id="perito-observation-title" value={observationTitle} onChange={(e) => setObservationTitle(e.target.value)} maxLength={200} placeholder="Ex.: Mancha de humidade na parede" /></div>
          <div className="space-y-1"><label htmlFor="perito-observation-description" className="text-sm font-medium">Descrição factual</label><Textarea id="perito-observation-description" value={observationDescription} onChange={(e) => setObservationDescription(e.target.value)} maxLength={5000} placeholder="Descreva apenas o que foi observado: localização, dimensão aparente, aspecto e condições." /></div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1"><label className="text-sm font-medium">Zona</label><Select value={observationArea} onValueChange={setObservationArea}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sem zona específica</SelectItem>{(areasQuery.data ?? []).map((area) => <SelectItem key={area.id} value={area.id}>{area.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><label className="text-sm font-medium">Gravidade</label><Select value={severity} onValueChange={setSeverity}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(severityLabels).map(([value,label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><label htmlFor="perito-anomaly-type" className="text-sm font-medium">Tipo (opcional)</label><Input id="perito-anomaly-type" value={anomalyType} onChange={(e) => setAnomalyType(e.target.value)} maxLength={120} placeholder="Ex.: Humidade" /></div>
          </div>
          <Button onClick={() => createObservation.mutate()} disabled={createObservation.isPending || observationTitle.trim().length < 2 || observationDescription.trim().length < 2}>{createObservation.isPending ? 'A registar…' : 'Registar observação'}</Button>
        </CardContent></Card>}
      </section>
    </div>
  );
}
