import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MapPin, Plus, ClipboardList, Paperclip, FileText, Image as ImageIcon } from 'lucide-react';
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

type Area = { id: string; name: string; area_type: string; description: string | null; sort_order: number; parent_area_id: string | null };
type Observation = { id: string; area_id: string | null; title: string; description: string; anomaly_type: string | null; severity: string; observed_at: string; created_at: string };
type Inspection = { id: string; case_id: string; status: string; scheduled_at: string | null; performed_at: string | null; methodology: string | null; limitations: string | null; created_at: string };
type Evidence = { id: string; observation_id: string; storage_path: string; media_type: string; caption: string | null; created_at: string; signedUrl: string };

const areaLabels: Record<string, string> = { interior: 'Interior', exterior: 'Exterior', room: 'Divisão', system: 'Sistema', element: 'Elemento', common_area: 'Área comum', other: 'Outra' };
const severityLabels: Record<string, string> = { not_assessed: 'Por avaliar', low: 'Baixa', moderate: 'Moderada', high: 'Elevada', critical: 'Crítica' };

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

  const inspectionQuery = useQuery({
    queryKey: ['perito-inspection', workspace?.id, caseId, inspectionId],
    enabled: !!workspace?.id && !!caseId && !!inspectionId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_inspections')
        .select('id, case_id, status, scheduled_at, performed_at, methodology, limitations, created_at')
        .eq('workspace_id', workspace!.id).eq('case_id', caseId!).eq('id', inspectionId!).maybeSingle();
      if (error) throw error;
      return data as Inspection | null;
    },
  });

  const areasQuery = useQuery({
    queryKey: ['perito-inspection-areas', workspace?.id, inspectionId],
    enabled: !!workspace?.id && !!inspectionId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_inspection_areas')
        .select('id, name, area_type, description, sort_order, parent_area_id')
        .eq('workspace_id', workspace!.id).eq('inspection_id', inspectionId!)
        .order('sort_order').order('created_at');
      if (error) throw error;
      return (data ?? []) as Area[];
    },
  });

  const observationsQuery = useQuery({
    queryKey: ['perito-observations', workspace?.id, inspectionId],
    enabled: !!workspace?.id && !!inspectionId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_observations')
        .select('id, area_id, title, description, anomaly_type, severity, observed_at, created_at')
        .eq('workspace_id', workspace!.id).eq('inspection_id', inspectionId!)
        .order('observed_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Observation[];
    },
  });

  const evidenceQuery = useQuery({
    queryKey: ['perito-evidence', workspace?.id, inspectionId, observationsQuery.data?.map((item) => item.id).join(',')],
    enabled: !!workspace?.id && !!inspectionId && !!observationsQuery.data,
    queryFn: async () => {
      const observationIds = (observationsQuery.data ?? []).map((item) => item.id);
      if (!observationIds.length) return [] as Evidence[];
      const { data, error } = await (supabase as any).from('perito_evidence')
        .select('id, observation_id, storage_path, media_type, caption, created_at')
        .eq('workspace_id', workspace!.id).in('observation_id', observationIds)
        .order('created_at', { ascending: false });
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
      const extension = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
      const storagePath = `${workspace.id}/${observationId}/${crypto.randomUUID()}.${extension}`;
      const checksumBuffer = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      const checksum = Array.from(new Uint8Array(checksumBuffer)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
      const { error: uploadError } = await supabase.storage.from('fkt-perito-evidence')
        .upload(storagePath, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      const { error: registerError } = await (supabase as any).rpc('perito_register_evidence', {
        _workspace_id: workspace.id,
        _observation_id: observationId,
        _storage_path: storagePath,
        _media_type: file.type,
        _caption: file.name,
        _captured_at: null,
        _checksum_sha256: checksum,
      });
      if (registerError) throw registerError;
      await queryClient.invalidateQueries({ queryKey: ['perito-evidence', workspace.id, inspectionId] });
      toast.success('Evidência carregada e associada à observação.');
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
      const { data, error } = await (supabase as any).rpc('perito_create_inspection_area', {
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
      const { data, error } = await (supabase as any).rpc('perito_create_observation', {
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
  if (inspectionQuery.isError) return <p className="text-sm text-destructive">Não foi possível carregar a vistoria.</p>;
  if (!inspectionQuery.data) return <div className="space-y-4"><p className="text-sm text-muted-foreground">Vistoria não encontrada neste processo e workspace.</p><Button asChild variant="outline"><Link to={`/perito/processo/${caseId}`}><ArrowLeft className="mr-2 h-4 w-4" />Voltar ao processo</Link></Button></div>;

  const inspection = inspectionQuery.data;
  const areaNameById = new Map((areasQuery.data ?? []).map((area) => [area.id, area.name]));

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to={`/perito/processo/${caseId}`}><ArrowLeft className="mr-2 h-4 w-4" />Processo</Link></Button>
      <PageHeader title="Vistoria" description={inspection.scheduled_at ? `Agendada para ${new Date(inspection.scheduled_at).toLocaleString('pt-PT')}` : 'Registo de observação no local'} />
      <div className="flex flex-wrap gap-2"><Badge variant="outline">{inspection.status}</Badge>{inspection.performed_at && <Badge variant="secondary">Realizada: {new Date(inspection.performed_at).toLocaleDateString('pt-PT')}</Badge>}</div>
      {(inspection.methodology || inspection.limitations) && <Card><CardContent className="grid gap-3 py-4 sm:grid-cols-2">{inspection.methodology && <div><p className="text-xs text-muted-foreground">Metodologia</p><p className="text-sm">{inspection.methodology}</p></div>}{inspection.limitations && <div><p className="text-xs text-muted-foreground">Limitações</p><p className="text-sm">{inspection.limitations}</p></div>}</CardContent></Card>}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Zonas e divisões</h2><p className="text-sm text-muted-foreground">Organize a vistoria por espaços ou elementos observados.</p></div><Badge variant="outline">{areasQuery.data?.length ?? 0}</Badge></div>
        {canWrite && <Card><CardHeader><CardTitle className="text-base">Adicionar zona</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><label htmlFor="perito-area-name" className="text-sm font-medium">Nome</label><Input id="perito-area-name" value={areaName} onChange={(e) => setAreaName(e.target.value)} maxLength={160} placeholder="Ex.: Sala, fachada norte…" /></div>
          <div className="space-y-1"><label className="text-sm font-medium">Tipo</label><Select value={areaType} onValueChange={setAreaType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(areaLabels).map(([value,label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1 sm:col-span-2"><label htmlFor="perito-area-description" className="text-sm font-medium">Descrição (opcional)</label><Textarea id="perito-area-description" value={areaDescription} onChange={(e) => setAreaDescription(e.target.value)} maxLength={3000} /></div>
          <div className="sm:col-span-2"><Button onClick={() => createArea.mutate()} disabled={createArea.isPending || areaName.trim().length < 1}><Plus className="mr-2 h-4 w-4" />{createArea.isPending ? 'A guardar…' : 'Registar zona'}</Button></div>
        </CardContent></Card>}
        {areasQuery.isLoading ? <QueryState loading skeletonRows={2}>{null}</QueryState> : areasQuery.isError ? <p className="text-sm text-destructive">Não foi possível carregar as zonas.</p> : !areasQuery.data?.length ? <Card><CardContent className="py-7 text-center text-sm text-muted-foreground"><MapPin className="mx-auto mb-2 h-7 w-7" />Ainda não existem zonas registadas.</CardContent></Card> :
          <div className="grid gap-2 sm:grid-cols-2">{areasQuery.data.map((area) => <Card key={area.id}><CardContent className="flex items-start gap-3 py-4"><MapPin className="mt-0.5 h-4 w-4 text-muted-foreground" /><div className="min-w-0"><p className="font-medium">{area.name}</p><p className="text-xs text-muted-foreground">{areaLabels[area.area_type] ?? area.area_type}</p>{area.description && <p className="mt-1 text-sm text-muted-foreground">{area.description}</p>}</div></CardContent></Card>)}</div>}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Observações</h2><p className="text-sm text-muted-foreground">Registe factos observáveis, sem confundir observação com hipótese ou conclusão.</p></div><Badge variant="outline">{observationsQuery.data?.length ?? 0}</Badge></div>
        {canWrite && <Card><CardHeader><CardTitle className="text-base">Nova observação factual</CardTitle></CardHeader><CardContent className="space-y-3">
          <div className="space-y-1"><label htmlFor="perito-observation-title" className="text-sm font-medium">Título</label><Input id="perito-observation-title" value={observationTitle} onChange={(e) => setObservationTitle(e.target.value)} maxLength={200} placeholder="Ex.: Mancha de humidade na parede" /></div>
          <div className="space-y-1"><label htmlFor="perito-observation-description" className="text-sm font-medium">Descrição factual</label><Textarea id="perito-observation-description" value={observationDescription} onChange={(e) => setObservationDescription(e.target.value)} maxLength={5000} placeholder="Descreva apenas o que foi observado: localização, dimensão aparente, aspecto e condições." /></div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1"><label className="text-sm font-medium">Zona</label><Select value={observationArea} onValueChange={setObservationArea}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sem zona específica</SelectItem>{(areasQuery.data ?? []).map((area) => <SelectItem key={area.id} value={area.id}>{area.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><label className="text-sm font-medium">Gravidade</label><Select value={severity} onValueChange={setSeverity}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(severityLabels).map(([value,label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><label htmlFor="perito-anomaly-type" className="text-sm font-medium">Tipo (opcional)</label><Input id="perito-anomaly-type" value={anomalyType} onChange={(e) => setAnomalyType(e.target.value)} maxLength={120} placeholder="Ex.: Humidade" /></div>
          </div>
          <Button onClick={() => createObservation.mutate()} disabled={createObservation.isPending || observationTitle.trim().length < 2 || observationDescription.trim().length < 2}>{createObservation.isPending ? 'A registar…' : 'Registar observação'}</Button>
        </CardContent></Card>}
        {observationsQuery.isLoading ? <QueryState loading skeletonRows={3}>{null}</QueryState> : observationsQuery.isError ? <p className="text-sm text-destructive">Não foi possível carregar as observações.</p> : !observationsQuery.data?.length ? <Card><CardContent className="py-7 text-center text-sm text-muted-foreground"><ClipboardList className="mx-auto mb-2 h-7 w-7" />Ainda não existem observações.</CardContent></Card> :
          <div className="space-y-3">{observationsQuery.data.map((item) => <Card key={item.id}><CardHeader className="pb-2"><div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle className="text-base">{item.title}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{item.area_id ? areaNameById.get(item.area_id) ?? 'Zona' : 'Sem zona'} · {new Date(item.observed_at).toLocaleString('pt-PT')}</p></div><Badge variant="outline">{severityLabels[item.severity] ?? item.severity}</Badge></div></CardHeader><CardContent className="space-y-3"><p className="whitespace-pre-wrap text-sm">{item.description}</p>{item.anomaly_type && <p className="text-xs text-muted-foreground">Tipo registado: {item.anomaly_type}</p>}
            <div className="space-y-2 border-t pt-3">
              <div className="flex items-center gap-2 text-sm font-medium"><Paperclip className="h-4 w-4" />Evidências</div>
              {(evidenceQuery.data ?? []).filter((evidence) => evidence.observation_id === item.id).map((evidence) => <a key={evidence.id} href={evidence.signedUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm text-primary underline-offset-4 hover:underline">{evidence.media_type === 'application/pdf' ? <FileText className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />}{evidence.caption || 'Abrir ficheiro'}<span className="text-xs text-muted-foreground">({evidence.media_type})</span></a>)}
              {evidenceQuery.isError && <p className="text-xs text-destructive">Não foi possível carregar as evidências.</p>}
              {canWrite && <div><label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"><Paperclip className="h-4 w-4" />{uploadingObservationId === item.id ? 'A carregar…' : 'Adicionar fotografia ou PDF'}<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={uploadingObservationId !== null} onChange={(event) => { const file = event.target.files?.[0]; void uploadEvidence(item.id, file); event.currentTarget.value = ''; }} /></label><p className="mt-1 text-xs text-muted-foreground">JPEG, PNG, WebP ou PDF · máximo 10 MiB</p></div>}
            </div>
          </CardContent></Card>)}</div>}
      </section>
    </div>
  );
}
