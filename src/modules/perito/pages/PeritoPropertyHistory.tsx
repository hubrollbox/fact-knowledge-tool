/* eslint-disable @typescript-eslint/no-explicit-any -- Perito schema is not yet included in the generated Supabase client. */
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Building2, CalendarClock, ClipboardCheck, FileText, History, MapPin, Search } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { QueryState } from '@/components/common/QueryState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type PropertyRecord = { id: string; address: string; postal_code: string | null; locality: string | null; property_type: string; description: string | null; created_at: string };
type CaseLink = { case_id: string; property_id: string; is_primary: boolean };
type CaseRecord = { id: string; reference: string; title: string; status: string };
type InspectionRecord = { id: string; case_id: string; property_id: string | null; inspection_type: string | null; status: string; scheduled_at: string | null; performed_at: string | null; created_at: string };
type ReportRecord = { id: string; case_id: string; title: string; status: string; created_at: string };
type ReportVersionRecord = { id: string; report_id: string; version_number: number; status: 'draft' | 'issued'; issued_at: string | null; created_at: string; content_snapshot: Record<string, unknown> };
type PropertyObservationRecord = { id: string; inspection_id: string; title: string; anomaly_type: string | null; severity: string; observed_at: string };
type PropertyRecommendationRecord = { id: string; observation_id: string; entry_type: 'recommendation'; content: string; rationale: string | null; limitations: string | null; created_at: string };

const caseStatus: Record<string, string> = { draft: 'Rascunho', open: 'Aberto', in_progress: 'Em curso', under_review: 'Em revisão', closed: 'Concluído', archived: 'Arquivado' };
const inspectionStatus: Record<string, string> = { planned: 'Planeada', in_progress: 'Em curso', completed: 'Concluída', cancelled: 'Cancelada' };
const reportStatus: Record<string, string> = { draft: 'Rascunho', in_review: 'Em revisão', issued: 'Emitido', superseded: 'Substituído' };
const propertyType: Record<string, string> = { residential: 'Residencial', commercial: 'Comercial', industrial: 'Industrial', mixed: 'Misto', land: 'Terreno', other: 'Outro', unknown: 'Por classificar' };

type ComparisonObservation = { id: string; inspection_id: string; area_id: string | null; title: string; description: string; anomaly_type: string | null; severity: string; observed_at: string };
type ComparisonArea = { id: string; inspection_id: string; name: string };
type ComparisonMeasurement = { id: string; observation_id: string; metric: string; measured_value: number; unit: string; method: string | null; instrument: string | null; measured_at: string };
type ComparisonAnalysisEntry = { id: string; observation_id: string; entry_type: 'hypothesis' | 'analysis' | 'conclusion' | 'recommendation'; content: string; rationale: string | null; limitations: string | null; created_at: string };

function PeritoInspectionComparison({ inspections, workspaceId }: { inspections: InspectionRecord[]; workspaceId: string }) {
  const [leftId, setLeftId] = useState(inspections[0]?.id ?? '');
  const [rightId, setRightId] = useState(inspections[1]?.id ?? '');
  const selectedIds = [leftId, rightId].filter(Boolean);
  const comparisonQuery = useQuery({
    queryKey: ['perito-property-inspection-comparison', workspaceId, ...selectedIds],
    enabled: selectedIds.length === 2 && leftId !== rightId,
    queryFn: async () => {
      const [observationsResult, areasResult] = await Promise.all([
        (supabase as any).from('perito_observations')
          .select('id,inspection_id,area_id,title,description,anomaly_type,severity,observed_at')
          .eq('workspace_id', workspaceId).in('inspection_id', selectedIds)
          .order('observed_at', { ascending: false }),
        (supabase as any).from('perito_inspection_areas')
          .select('id,inspection_id,name')
          .eq('workspace_id', workspaceId).in('inspection_id', selectedIds),
      ]);
      if (observationsResult.error) throw observationsResult.error;
      if (areasResult.error) throw areasResult.error;
      const observationIds = (observationsResult.data ?? []).map((item: ComparisonObservation) => item.id);
      const measurementsResult = observationIds.length
        ? await (supabase as any).from('perito_measurements')
            .select('id,observation_id,metric,measured_value,unit,method,instrument,measured_at')
            .eq('workspace_id', workspaceId).in('observation_id', observationIds)
            .order('measured_at', { ascending: false })
        : { data: [], error: null };
      if (measurementsResult.error) throw measurementsResult.error;
      const analysisResult = observationIds.length
        ? await (supabase as any).from('perito_analysis_entries')
            .select('id,observation_id,entry_type,content,rationale,limitations,created_at')
            .eq('workspace_id', workspaceId).in('observation_id', observationIds)
            .order('created_at', { ascending: true })
        : { data: [], error: null };
      if (analysisResult.error) throw analysisResult.error;
      return {
        observations: (observationsResult.data ?? []) as ComparisonObservation[],
        areas: (areasResult.data ?? []) as ComparisonArea[],
        measurements: (measurementsResult.data ?? []) as ComparisonMeasurement[],
        analysisEntries: (analysisResult.data ?? []) as ComparisonAnalysisEntry[],
      };
    },
  });
  const areaNames = new Map((comparisonQuery.data?.areas ?? []).map((area) => [area.id, area.name]));
  const comparisonAnomalyTypes = useMemo(() => {
    const byInspection = new Map<string, Map<string, { label: string; count: number }>>();
    for (const observation of comparisonQuery.data?.observations ?? []) {
      const label = observation.anomaly_type?.trim();
      if (!label) continue;
      const key = label.toLocaleLowerCase('pt-PT');
      const current = byInspection.get(observation.inspection_id) ?? new Map<string, { label: string; count: number }>();
      const entry = current.get(key) ?? { label, count: 0 };
      entry.count += 1;
      current.set(key, entry);
      byInspection.set(observation.inspection_id, current);
    }
    const first = byInspection.get(leftId) ?? new Map();
    const second = byInspection.get(rightId) ?? new Map();
    return [...new Set([...first.keys(), ...second.keys()])].map((key) => ({
      key,
      label: first.get(key)?.label ?? second.get(key)!.label,
      firstCount: first.get(key)?.count ?? 0,
      secondCount: second.get(key)?.count ?? 0,
    })).sort((a, b) => a.label.localeCompare(b.label, 'pt-PT'));
  }, [comparisonQuery.data?.observations, leftId, rightId]);
  const renderSide = (inspectionId: string) => {
    const rows = (comparisonQuery.data?.observations ?? []).filter((item) => item.inspection_id === inspectionId);
    return <div className="space-y-3">
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">Não existem observações registadas nesta vistoria.</p> :
        rows.map((item) => <div key={item.id} className="rounded-md border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium">{item.title}</p>
            <Badge variant="outline">{({ not_assessed: 'Por avaliar', low: 'Baixa', moderate: 'Moderada', high: 'Elevada', critical: 'Crítica' } as Record<string, string>)[item.severity] ?? item.severity}</Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{item.area_id ? areaNames.get(item.area_id) ?? 'Zona não identificada' : 'Sem zona associada'}{item.anomaly_type ? ' · ' + item.anomaly_type : ''}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm">{item.description}</p>
          {(() => { const measurements = (comparisonQuery.data?.measurements ?? []).filter((measurement) => measurement.observation_id === item.id); return measurements.length ? <div className="mt-3 space-y-1 rounded-md bg-muted/40 p-2"><p className="text-xs font-semibold">Medições registadas</p>{measurements.map((measurement) => <div key={measurement.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm"><span>{measurement.metric}</span><span className="font-medium tabular-nums">{measurement.measured_value} {measurement.unit}</span></div>)}</div> : null; })()}
          {(() => { const entries = (comparisonQuery.data?.analysisEntries ?? []).filter((entry) => entry.observation_id === item.id); const labels: Record<ComparisonAnalysisEntry['entry_type'], string> = { hypothesis: 'Hipótese', analysis: 'Análise', conclusion: 'Conclusão', recommendation: 'Recomendação' }; return entries.length ? <div className="mt-3 space-y-2 rounded-md bg-muted/40 p-2"><p className="text-xs font-semibold">Análise técnica e recomendações</p>{entries.map((entry) => <div key={entry.id} className="space-y-1 border-t pt-2 first:border-0 first:pt-0"><Badge variant="outline">{labels[entry.entry_type]}</Badge><p className="whitespace-pre-wrap text-sm">{entry.content}</p>{entry.rationale && <p className="whitespace-pre-wrap text-xs text-muted-foreground">Fundamentação: {entry.rationale}</p>}{entry.limitations && <p className="whitespace-pre-wrap text-xs text-muted-foreground">Limitações: {entry.limitations}</p>}</div>)}</div> : null; })()}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted-foreground">{new Date(item.observed_at).toLocaleString('pt-PT')}</p><Button asChild size="sm" variant="outline"><Link to={(() => { const source = inspections.find((entry) => entry.id === inspectionId); return source ? '/perito/processo/' + source.case_id + '/vistoria/' + source.id + '#perito-observation-' + item.id : '/perito'; })()}>Abrir observação</Link></Button></div>
        </div>)}
      <Button asChild size="sm" variant="outline"><Link to={(() => { const item = inspections.find((entry) => entry.id === inspectionId); return item ? '/perito/processo/' + item.case_id + '/vistoria/' + item.id : '/perito'; })()}>Abrir vistoria</Link></Button>
    </div>;
  };
  if (inspections.length < 2) return null;
  return <section className="space-y-3">
    <div><h2 className="text-lg font-semibold">Comparar vistorias</h2><p className="text-sm text-muted-foreground">Consulta lado a lado das observações registadas. Não são inferidas correspondências entre zonas nem alterações de anomalias.</p></div>
    <div className="grid gap-3 md:grid-cols-2">
      <label className="space-y-1 text-sm"><span className="font-medium">Primeira vistoria</span><select className="h-10 w-full rounded-md border border-input bg-background px-3" value={leftId} onChange={(event) => setLeftId(event.target.value)}>{inspections.map((item) => <option key={item.id} value={item.id}>{item.inspection_type ? item.inspection_type + ' · ' : ''}{new Date(item.performed_at ?? item.scheduled_at ?? item.created_at).toLocaleDateString('pt-PT')} · {inspectionStatus[item.status] ?? item.status}</option>)}</select></label>
      <label className="space-y-1 text-sm"><span className="font-medium">Segunda vistoria</span><select className="h-10 w-full rounded-md border border-input bg-background px-3" value={rightId} onChange={(event) => setRightId(event.target.value)}>{inspections.map((item) => <option key={item.id} value={item.id}>{item.inspection_type ? item.inspection_type + ' · ' : ''}{new Date(item.performed_at ?? item.scheduled_at ?? item.created_at).toLocaleDateString('pt-PT')} · {inspectionStatus[item.status] ?? item.status}</option>)}</select></label>
    </div>
    {leftId === rightId ? <p className="text-sm text-muted-foreground">Seleccione duas vistorias diferentes.</p> :
      comparisonQuery.isLoading ? <QueryState loading skeletonRows={3}>{null}</QueryState> :
      comparisonQuery.isError ? <div className="space-y-2" role="alert"><p className="text-sm text-destructive">Não foi possível carregar as observações para comparação.</p><Button size="sm" variant="outline" onClick={() => void comparisonQuery.refetch()}>Tentar novamente</Button></div> :
      <>
        <Card><CardHeader><CardTitle className="text-base">Comparação dos tipos registados</CardTitle></CardHeader><CardContent className="space-y-2">
          <p className="text-xs text-muted-foreground">Correspondência apenas pelo texto do tipo de anomalia. Não confirma que seja a mesma ocorrência física, nem que tenha persistido entre vistorias.</p>
          {comparisonAnomalyTypes.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma das vistorias tem tipos de anomalia preenchidos.</p> :
            <div className="space-y-2">{comparisonAnomalyTypes.map((item) => <div key={item.key} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 rounded-md border p-2 text-sm"><span className="font-medium">{item.label}</span><span className="text-muted-foreground">1.ª: {item.firstCount}</span><span className="text-muted-foreground">2.ª: {item.secondCount}</span></div>)}</div>}
        </CardContent></Card>
        <div className="grid gap-3 md:grid-cols-2">
          <Card><CardHeader><CardTitle className="text-base">Primeira vistoria</CardTitle></CardHeader><CardContent>{renderSide(leftId)}</CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">Segunda vistoria</CardTitle></CardHeader><CardContent>{renderSide(rightId)}</CardContent></Card>
        </div>
      </>}
  </section>;
}


export function PeritoPropertyHistory() {
  const { propertyId } = useParams<{ propertyId: string }>();
  const { workspace } = useModuloActivo();
  const [timelineFilter, setTimelineFilter] = useState<'all' | 'inspection' | 'report'>('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [inspectionTypeFilter, setInspectionTypeFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [observationSearch, setObservationSearch] = useState('');
  const [observationSeverityFilter, setObservationSeverityFilter] = useState('all');

  const propertyQuery = useQuery({
    queryKey: ['perito-property-history-property', workspace?.id, propertyId],
    enabled: !!workspace?.id && !!propertyId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_properties').select('id,address,postal_code,locality,property_type,description,created_at').eq('workspace_id', workspace!.id).eq('id', propertyId!).maybeSingle();
      if (error) throw error;
      return data as PropertyRecord | null;
    },
  });
  const linksQuery = useQuery({
    queryKey: ['perito-property-history-links', workspace?.id, propertyId],
    enabled: !!workspace?.id && !!propertyId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_case_properties').select('case_id,property_id,is_primary').eq('workspace_id', workspace!.id).eq('property_id', propertyId!);
      if (error) throw error;
      return (data ?? []) as CaseLink[];
    },
  });
  const caseIds = useMemo(() => (linksQuery.data ?? []).map((link) => link.case_id), [linksQuery.data]);
  const casePropertyLinksQuery = useQuery({
    queryKey: ['perito-property-history-case-properties', workspace?.id, caseIds],
    enabled: !!workspace?.id && caseIds.length > 0,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_case_properties')
        .select('case_id,property_id').eq('workspace_id', workspace!.id).in('case_id', caseIds);
      if (error) throw error;
      return (data ?? []) as Array<{ case_id: string; property_id: string }>;
    },
  });
  const propertyAttributableCaseIds = useMemo(() => {
    const byCase = new Map<string, string[]>();
    for (const link of casePropertyLinksQuery.data ?? []) {
      const properties = byCase.get(link.case_id) ?? [];
      properties.push(link.property_id);
      byCase.set(link.case_id, properties);
    }
    return [...byCase.entries()]
      .filter(([, propertyIds]) => propertyIds.length === 1 && propertyIds[0] === propertyId)
      .map(([caseId]) => caseId);
  }, [casePropertyLinksQuery.data, propertyId]);
  const ambiguousCaseCount = useMemo(() => {
    const byCase = new Map<string, Set<string>>();
    for (const link of casePropertyLinksQuery.data ?? []) {
      const properties = byCase.get(link.case_id) ?? new Set<string>();
      properties.add(link.property_id);
      byCase.set(link.case_id, properties);
    }
    return [...byCase.values()].filter((properties) => properties.size > 1).length;
  }, [casePropertyLinksQuery.data]);
  const casesQuery = useQuery({
    queryKey: ['perito-property-history-cases', workspace?.id, caseIds],
    enabled: !!workspace?.id && caseIds.length > 0,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_cases').select('id,reference,title,status').eq('workspace_id', workspace!.id).in('id', caseIds);
      if (error) throw error;
      return (data ?? []) as CaseRecord[];
    },
  });
  const inspectionsQuery = useQuery({
    queryKey: ['perito-property-history-inspections', workspace?.id, propertyId],
    enabled: !!workspace?.id && !!propertyId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_inspections').select('id,case_id,property_id,inspection_type,status,scheduled_at,performed_at,created_at').eq('workspace_id', workspace!.id).eq('property_id', propertyId!).order('performed_at', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as InspectionRecord[];
    },
  });
  const reportsQuery = useQuery({
    queryKey: ['perito-property-history-reports', workspace?.id, caseIds],
    enabled: !!workspace?.id && caseIds.length > 0,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_reports').select('id,case_id,title,status,created_at').eq('workspace_id', workspace!.id).in('case_id', caseIds).order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as ReportRecord[];
    },
  });

  const propertyObservationQuery = useQuery({
    queryKey: ['perito-property-history-observations', workspace?.id, inspectionsQuery.data?.map((item) => item.id).join(',')],
    enabled: !!workspace?.id && !!inspectionsQuery.data?.length,
    queryFn: async () => {
      const inspectionIds = (inspectionsQuery.data ?? []).map((item) => item.id);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Perito tables are not yet represented in generated Supabase types.
      const { data, error } = await (supabase as any).from('perito_observations')
        .select('id,inspection_id,title,anomaly_type,severity,observed_at')
        .eq('workspace_id', workspace!.id).in('inspection_id', inspectionIds)
        .order('observed_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as PropertyObservationRecord[];
    },
  });

  const recommendationsQuery = useQuery({
    queryKey: ['perito-property-history-recommendations', workspace?.id, propertyObservationQuery.data?.map((item) => item.id).join(',')],
    enabled: !!workspace?.id && !!propertyObservationQuery.data?.length,
    queryFn: async () => {
      const observationIds = (propertyObservationQuery.data ?? []).map((item) => item.id);
      if (!observationIds.length) return [] as PropertyRecommendationRecord[];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Perito tables are not yet represented in generated Supabase types.
      const { data, error } = await (supabase as any).from('perito_analysis_entries')
        .select('id,observation_id,entry_type,content,rationale,limitations,created_at')
        .eq('workspace_id', workspace!.id).eq('entry_type', 'recommendation')
        .in('observation_id', observationIds).order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as PropertyRecommendationRecord[];
    },
  });

  const propertyMeasurementsQuery = useQuery({
    queryKey: ['perito-property-history-measurements', workspace?.id, propertyObservationQuery.data?.map((item) => item.id).join(',')],
    enabled: !!workspace?.id && !!propertyObservationQuery.data?.length,
    queryFn: async () => {
      const observationIds = (propertyObservationQuery.data ?? []).map((item) => item.id);
      if (!observationIds.length) return [] as ComparisonMeasurement[];
      const { data, error } = await (supabase as any).from('perito_measurements')
        .select('id,observation_id,metric,measured_value,unit,method,instrument,measured_at')
        .eq('workspace_id', workspace!.id).in('observation_id', observationIds)
        .order('measured_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as ComparisonMeasurement[];
    },
  });

  const propertyAnalysisQuery = useQuery({
    queryKey: ['perito-property-history-analysis', workspace?.id, propertyObservationQuery.data?.map((item) => item.id).join(',')],
    enabled: !!workspace?.id && !!propertyObservationQuery.data?.length,
    queryFn: async () => {
      const observationIds = (propertyObservationQuery.data ?? []).map((item) => item.id);
      if (!observationIds.length) return [] as ComparisonAnalysisEntry[];
      const { data, error } = await (supabase as any).from('perito_analysis_entries')
        .select('id,observation_id,entry_type,content,rationale,limitations,created_at')
        .eq('workspace_id', workspace!.id).in('observation_id', observationIds)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as ComparisonAnalysisEntry[];
    },
  });

  const reportVersionsQuery = useQuery({
    queryKey: ['perito-property-history-report-versions', workspace?.id, reportsQuery.data?.map((item) => item.id).join(',')],
    enabled: !!workspace?.id && !!reportsQuery.data?.length,
    queryFn: async () => {
      const reportIds = (reportsQuery.data ?? []).map((item) => item.id);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Perito tables are not yet represented in generated Supabase types.
      const { data, error } = await (supabase as any).from('perito_report_versions')
        .select('id,report_id,version_number,status,issued_at,created_at,content_snapshot')
        .eq('workspace_id', workspace!.id).in('report_id', reportIds)
        .order('version_number', { ascending: false });
      if (error) throw error;
      return (data ?? []) as ReportVersionRecord[];
    },
  });

  const filteredPropertyObservations = useMemo(() => {
    const term = observationSearch.trim().toLocaleLowerCase('pt-PT');
    return (propertyObservationQuery.data ?? []).filter((observation) => {
      const matchesSearch = !term || [observation.title, observation.anomaly_type ?? '']
        .some((value) => value.toLocaleLowerCase('pt-PT').includes(term));
      const matchesSeverity = observationSeverityFilter === 'all' || observation.severity === observationSeverityFilter;
      return matchesSearch && matchesSeverity;
    });
  }, [propertyObservationQuery.data, observationSearch, observationSeverityFilter]);

  const repeatedAnomalyTypes = useMemo(() => {
    const groups = new Map<string, { label: string; observations: PropertyObservationRecord[]; inspectionIds: Set<string> }>();
    for (const observation of propertyObservationQuery.data ?? []) {
      const label = observation.anomaly_type?.trim();
      if (!label) continue;
      const key = label.toLocaleLowerCase('pt-PT');
      const group = groups.get(key) ?? { label, observations: [], inspectionIds: new Set<string>() };
      group.observations.push(observation);
      group.inspectionIds.add(observation.inspection_id);
      groups.set(key, group);
    }
    return [...groups.values()]
      .filter((group) => group.inspectionIds.size > 1)
      .sort((a, b) => b.inspectionIds.size - a.inspectionIds.size || a.label.localeCompare(b.label, 'pt-PT'));
  }, [propertyObservationQuery.data]);

  const casesById = useMemo(() => new Map((casesQuery.data ?? []).map((item) => [item.id, item])), [casesQuery.data]);
  const timeline = useMemo(() => [
    ...(inspectionsQuery.data ?? []).map((item) => ({ id: item.id, kind: 'inspection' as const, date: item.performed_at ?? item.scheduled_at ?? item.created_at, caseId: item.case_id, title: 'Vistoria', inspectionType: item.inspection_type ?? '', statusKey: item.status, status: inspectionStatus[item.status] ?? item.status, detail: item.performed_at ? 'Realizada' : item.scheduled_at ? 'Agendada' : 'Sem data definida' })),
    ...(reportsQuery.data ?? []).flatMap((report) => {
      const versions = (reportVersionsQuery.data ?? []).filter((version) => version.report_id === report.id);
      const belongsToProperty = (version: ReportVersionRecord) => {
        const snapshot = version.content_snapshot && typeof version.content_snapshot === 'object' ? version.content_snapshot : {};
        const properties = Array.isArray(snapshot.properties) ? snapshot.properties : [];
        return properties.some((entry) => !!entry && typeof entry === 'object' && (entry as Record<string, unknown>).id === propertyId);
      };
      const issuedVersions = versions.filter((version) => version.status === 'issued' && !!version.issued_at && belongsToProperty(version));
      const isUnambiguousLegacyCase = propertyAttributableCaseIds.includes(report.case_id);
      return issuedVersions.length
        ? issuedVersions.map((version) => ({ id: version.id, reportId: report.id, kind: 'report' as const, date: version.issued_at!, caseId: report.case_id, title: report.title, inspectionType: '', statusKey: 'issued', status: 'Emitido', detail: 'Versão ' + version.version_number }))
        : !versions.length && report.status === 'issued' && isUnambiguousLegacyCase
          ? [{ id: report.id, reportId: report.id, kind: 'report' as const, date: report.created_at, caseId: report.case_id, title: report.title, inspectionType: '', statusKey: 'issued', status: 'Emitido', detail: 'Relatório emitido · versão histórica' }]
          : [];
    }),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()), [inspectionsQuery.data, reportsQuery.data, reportVersionsQuery.data]);

  const visibleTimeline = timeline.filter((item) => {
    if (timelineFilter !== 'all' && item.kind !== timelineFilter) return false;
    if (statusFilter !== 'all' && item.statusKey !== statusFilter) return false;
    if (inspectionTypeFilter !== 'all' && item.inspectionType !== inspectionTypeFilter) return false;
    const date = new Date(item.date);
    const localDate = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
    if (dateFrom && localDate < dateFrom) return false;
    if (dateTo && localDate > dateTo) return false;
    return true;
  });
  const availableStatuses = [...new Map(timeline.map((item) => [item.statusKey, item.status] as const)).entries()];
  const availableInspectionTypes = [...new Set((inspectionsQuery.data ?? []).map((item) => item.inspection_type?.trim()).filter((value): value is string => !!value))].sort((a, b) => a.localeCompare(b, 'pt-PT'));

  const loading = propertyQuery.isLoading || linksQuery.isLoading || (caseIds.length > 0 && (casePropertyLinksQuery.isLoading || casesQuery.isLoading)) || (!!propertyId && inspectionsQuery.isLoading) || (!!inspectionsQuery.data?.length && propertyObservationQuery.isLoading) || (!!propertyObservationQuery.data?.length && (recommendationsQuery.isLoading || propertyMeasurementsQuery.isLoading || propertyAnalysisQuery.isLoading)) || (caseIds.length > 0 && (reportsQuery.isLoading || (!!reportsQuery.data?.length && reportVersionsQuery.isLoading)));
  const failed = propertyQuery.isError || linksQuery.isError || (caseIds.length > 0 && (casePropertyLinksQuery.isError || casesQuery.isError)) || (!!propertyId && inspectionsQuery.isError) || (!!inspectionsQuery.data?.length && propertyObservationQuery.isError) || (!!propertyObservationQuery.data?.length && (recommendationsQuery.isError || propertyMeasurementsQuery.isError || propertyAnalysisQuery.isError)) || (caseIds.length > 0 && (reportsQuery.isError || (!!reportsQuery.data?.length && reportVersionsQuery.isError)));
  const property = propertyQuery.data;
  const retryHistory = () => Promise.all([
    propertyQuery.refetch(), linksQuery.refetch(),
    ...(caseIds.length > 0 ? [casePropertyLinksQuery.refetch(), casesQuery.refetch()] : []),
    ...(propertyId ? [inspectionsQuery.refetch()] : []),
    ...(inspectionsQuery.data?.length ? [propertyObservationQuery.refetch()] : []),
    ...(propertyObservationQuery.data?.length ? [recommendationsQuery.refetch(), propertyMeasurementsQuery.refetch(), propertyAnalysisQuery.refetch()] : []),
    ...(caseIds.length > 0 ? [reportsQuery.refetch()] : []),
    ...(reportsQuery.data?.length ? [reportVersionsQuery.refetch()] : []),
  ]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
      <div><Button asChild variant="ghost" size="sm"><Link to="/perito"><ArrowLeft className="mr-2 h-4 w-4" />Voltar a FKT Vistoria</Link></Button></div>
      <PageHeader title="Histórico técnico do imóvel" description="Consulte os processos, vistorias e relatórios associados a este imóvel." />
      {loading ? <QueryState loading skeletonRows={4}>{null}</QueryState> :
        failed ? <div className="space-y-3" role="alert"><p className="text-sm text-destructive">Não foi possível carregar o histórico deste imóvel. Verifique o acesso ao workspace ou tente novamente.</p><Button variant="outline" onClick={() => void retryHistory()}>Tentar novamente</Button></div> :
        !property ? <Card><CardContent className="py-8 text-center"><Building2 className="mx-auto mb-2 h-8 w-8 text-muted-foreground" /><p className="font-medium">Imóvel não encontrado</p><p className="mt-1 text-sm text-muted-foreground">O imóvel não existe neste workspace ou não tem acesso disponível.</p></CardContent></Card> :
        <>
          <Card>
            <CardHeader><div className="flex items-start gap-3"><Building2 className="mt-1 h-5 w-5 text-muted-foreground" /><div className="min-w-0"><CardTitle className="text-lg">{property.address}</CardTitle><p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{[property.postal_code, property.locality].filter(Boolean).join(' ') || 'Localização complementar não registada'}</p></div></div></CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2 text-sm"><Badge variant="outline">{propertyType[property.property_type] ?? property.property_type}</Badge><Badge variant="secondary">{caseIds.length} {caseIds.length === 1 ? 'processo associado' : 'processos associados'}</Badge>{property.description && <p className="w-full whitespace-pre-wrap text-muted-foreground">{property.description}</p>}</CardContent>
          </Card>
          {ambiguousCaseCount > 0 && <Card><CardContent className="py-3 text-sm text-muted-foreground">Existem {ambiguousCaseCount} {ambiguousCaseCount === 1 ? 'processo associado a vários imóveis' : 'processos associados a vários imóveis'}. As vistorias antigas sem imóvel explicitamente associado não são incluídas. Os relatórios só aparecem quando a versão emitida identifica este imóvel no snapshot; relatórios históricos sem essa identificação não são atribuídos por suposição.</CardContent></Card>}
          {inspectionsQuery.data && inspectionsQuery.data.length >= 2 && <PeritoInspectionComparison inspections={inspectionsQuery.data} workspaceId={workspace!.id} />}
           {(propertyObservationQuery.data ?? []).length > 0 && <section className="space-y-3">
            <div><h2 className="text-lg font-semibold">Observações do imóvel</h2><p className="text-sm text-muted-foreground">Acesso directo a cada observação e às evidências associadas, sem alterar os registos originais.</p></div>
            <div className="flex flex-wrap gap-2">
              <Input aria-label="Pesquisar observações do imóvel" placeholder="Pesquisar título ou tipo de anomalia…" value={observationSearch} onChange={(event) => setObservationSearch(event.target.value)} className="min-w-[220px] flex-1" />
              <select aria-label="Filtrar observações por gravidade" className="h-10 min-w-[170px] rounded-md border border-input bg-background px-3 text-sm" value={observationSeverityFilter} onChange={(event) => setObservationSeverityFilter(event.target.value)}>
                <option value="all">Todas as gravidades</option>
                <option value="not_assessed">Por avaliar</option>
                <option value="low">Baixa</option>
                <option value="moderate">Moderada</option>
                <option value="high">Elevada</option>
                <option value="critical">Crítica</option>
              </select>
              {(observationSearch || observationSeverityFilter !== 'all') && <Button variant="ghost" size="sm" onClick={() => { setObservationSearch(''); setObservationSeverityFilter('all'); }}>Limpar filtros</Button>}
            </div>
            <p className="text-xs text-muted-foreground">{filteredPropertyObservations.length} de {(propertyObservationQuery.data ?? []).length} observações</p>
            {filteredPropertyObservations.length === 0 ? <Card><CardContent className="py-5 text-center text-sm text-muted-foreground">Não existem observações que correspondam aos filtros.</CardContent></Card> : <div className="space-y-2">{filteredPropertyObservations.map((observation) => {
              const inspection = (inspectionsQuery.data ?? []).find((item) => item.id === observation.inspection_id);
              if (!inspection) return null;
              return <Card key={observation.id}><CardContent className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="space-y-1"><p className="font-medium">{observation.title}</p><p className="text-xs text-muted-foreground">{inspection.inspection_type || 'Vistoria'} · {observation.anomaly_type || 'Sem tipo de anomalia'} · {new Date(observation.observed_at).toLocaleString('pt-PT')}</p><Badge variant="outline">{({ not_assessed: 'Por avaliar', low: 'Baixa', moderate: 'Moderada', high: 'Elevada', critical: 'Crítica' } as Record<string, string>)[observation.severity] ?? observation.severity}</Badge></div>
                  {(() => { const measurements = (propertyMeasurementsQuery.data ?? []).filter((item) => item.observation_id === observation.id); return measurements.length > 0 ? <div className="space-y-1 rounded-md bg-muted/40 p-2"><p className="text-xs font-semibold">Medições</p>{measurements.map((item) => <div key={item.id} className="flex flex-wrap justify-between gap-x-3 text-sm"><span>{item.metric}</span><span className="font-medium tabular-nums">{item.measured_value} {item.unit}</span><span className="w-full text-xs text-muted-foreground">{[item.method, item.instrument, item.measured_at ? new Date(item.measured_at).toLocaleString('pt-PT') : null].filter(Boolean).join(' · ')}</span></div>)}</div> : null; })()}
                  {(() => { const entries = (propertyAnalysisQuery.data ?? []).filter((item) => item.observation_id === observation.id); const labels: Record<ComparisonAnalysisEntry['entry_type'], string> = { hypothesis: 'Hipótese', analysis: 'Análise', conclusion: 'Conclusão', recommendation: 'Recomendação' }; return entries.length > 0 ? <div className="space-y-2 rounded-md bg-muted/40 p-2"><p className="text-xs font-semibold">Análise técnica</p>{entries.map((item) => <div key={item.id} className="space-y-1 border-t pt-2 first:border-0 first:pt-0"><Badge variant="outline">{labels[item.entry_type]}</Badge><p className="whitespace-pre-wrap text-sm">{item.content}</p>{item.rationale && <p className="whitespace-pre-wrap text-xs text-muted-foreground">Fundamentação: {item.rationale}</p>}{item.limitations && <p className="whitespace-pre-wrap text-xs text-muted-foreground">Limitações: {item.limitations}</p>}</div>)}</div> : null; })()}
                </div>
                <Button asChild size="sm" variant="outline"><Link to={'/perito/processo/' + inspection.case_id + '/vistoria/' + inspection.id + '#perito-observation-' + observation.id}>Abrir observação</Link></Button>
              </CardContent></Card>;
            })}</div>}
          </section>}
          {(recommendationsQuery.data ?? []).length > 0 && <section className="space-y-3">
            <div><h2 className="text-lg font-semibold">Recomendações técnicas</h2><p className="text-sm text-muted-foreground">Recomendações registadas nas observações deste imóvel. A sua presença não significa que tenham sido atribuídas, executadas ou verificadas.</p></div>
            <div className="space-y-2">{(recommendationsQuery.data ?? []).map((recommendation) => {
              const observation = (propertyObservationQuery.data ?? []).find((item) => item.id === recommendation.observation_id);
              const inspection = observation && (inspectionsQuery.data ?? []).find((item) => item.id === observation.inspection_id);
              if (!observation || !inspection) return null;
              return <Card key={recommendation.id}><CardContent className="space-y-2 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{observation.title}</p><Badge variant="outline">Estado de execução não registado</Badge></div>
                <p className="whitespace-pre-wrap text-sm">{recommendation.content}</p>
                {recommendation.rationale && <p className="whitespace-pre-wrap text-xs text-muted-foreground">Fundamentação: {recommendation.rationale}</p>}
                {recommendation.limitations && <p className="whitespace-pre-wrap text-xs text-muted-foreground">Limitações: {recommendation.limitations}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted-foreground">{inspection.inspection_type || 'Vistoria'} · {new Date(recommendation.created_at).toLocaleString('pt-PT')}</p><Button asChild size="sm" variant="outline"><Link to={'/perito/processo/' + inspection.case_id + '/vistoria/' + inspection.id + '#perito-observation-' + observation.id}>Abrir observação</Link></Button></div>
              </CardContent></Card>;
            })}</div>
          </section>}
          {repeatedAnomalyTypes.length > 0 && <section className="space-y-3"><div><h2 className="text-lg font-semibold">Tipos de anomalia repetidos</h2><p className="text-sm text-muted-foreground">Agrupamento pelo tipo textual registado em várias vistorias. Não confirma, por si só, que se trata da mesma anomalia física.</p></div><div className="grid gap-2 md:grid-cols-2">{repeatedAnomalyTypes.map((group) => <Card key={group.label}><CardContent className="space-y-2 py-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{group.label}</p><Badge variant="outline">{group.inspectionIds.size} vistorias</Badge></div><p className="text-xs text-muted-foreground">{group.observations.length} observações registadas</p><div className="space-y-2">{group.observations.map((observation) => { const inspection = (inspectionsQuery.data ?? []).find((item) => item.id === observation.inspection_id); if (!inspection) return null; return <div key={observation.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2"><div className="min-w-0"><p className="text-sm font-medium">{observation.title}</p><p className="text-xs text-muted-foreground">{inspection.inspection_type || 'Vistoria'} · {new Date(observation.observed_at).toLocaleDateString('pt-PT')} · {({ not_assessed: 'Por avaliar', low: 'Baixa', moderate: 'Moderada', high: 'Elevada', critical: 'Crítica' } as Record<string, string>)[observation.severity] ?? observation.severity}</p></div><Button asChild size="sm" variant="outline"><Link to={'/perito/processo/' + inspection.case_id + '/vistoria/' + inspection.id + '#perito-observation-' + observation.id}>Abrir registo</Link></Button></div>; })}</div></CardContent></Card>)}</div></section>}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2"><History className="h-5 w-5" /><h2 className="text-lg font-semibold">Linha temporal</h2><Badge variant="secondary">{timeline.length}</Badge></div>
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar tipo de registo">
                  <Button size="sm" variant={timelineFilter === 'all' ? 'default' : 'outline'} onClick={() => setTimelineFilter('all')}>Tudo</Button>
                  <Button size="sm" variant={timelineFilter === 'inspection' ? 'default' : 'outline'} onClick={() => setTimelineFilter('inspection')}>Vistorias</Button>
                  <Button size="sm" variant={timelineFilter === 'report' ? 'default' : 'outline'} onClick={() => setTimelineFilter('report')}>Relatórios</Button>
                </div>
                <label className="grid gap-1 text-xs text-muted-foreground">Tipo de vistoria<select aria-label="Filtrar por tipo de vistoria" className="h-9 min-w-[160px] rounded-md border border-input bg-background px-3 text-sm" value={inspectionTypeFilter} onChange={(event) => setInspectionTypeFilter(event.target.value)}><option value="all">Todos os tipos</option>{availableInspectionTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
                <label className="grid gap-1 text-xs text-muted-foreground">Estado<select aria-label="Filtrar por estado" className="h-9 min-w-[145px] rounded-md border border-input bg-background px-3 text-sm" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">Todos os estados</option>{availableStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                <label className="grid gap-1 text-xs text-muted-foreground">Desde<Input aria-label="Data inicial do histórico" type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} className="h-9 w-[145px]" /></label>
                <label className="grid gap-1 text-xs text-muted-foreground">Até<Input aria-label="Data final do histórico" type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} className="h-9 w-[145px]" /></label>
                {(timelineFilter !== 'all' || dateFrom || dateTo || statusFilter !== 'all' || inspectionTypeFilter !== 'all') && <Button size="sm" variant="ghost" onClick={() => { setTimelineFilter('all'); setDateFrom(''); setDateTo(''); setStatusFilter('all'); setInspectionTypeFilter('all'); }}>Limpar filtros</Button>}
              </div>
            </div>
            {timeline.length === 0 ? <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Ainda não existem vistorias ou relatórios associados a este imóvel.</CardContent></Card> :
              visibleTimeline.length === 0 ? <Card><CardContent className="py-6 text-center text-sm text-muted-foreground">Não existem registos que correspondam aos filtros seleccionados.</CardContent></Card> :
              <div className="space-y-3">{visibleTimeline.map((item) => {
                const linkedCase = casesById.get(item.caseId);
                return <Card key={item.kind + item.id}><CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 gap-3">
                    {item.kind === 'inspection' ? <ClipboardCheck className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" /> : <FileText className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />}
                    <div className="min-w-0 space-y-1"><p className="font-medium">{item.title}</p><p className="text-sm text-muted-foreground">{linkedCase ? linkedCase.reference + ' · ' + linkedCase.title : 'Processo associado'}</p><div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className="flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" />{new Date(item.date).toLocaleString('pt-PT')}</span><Badge variant="outline">{item.status}</Badge><Badge variant="secondary">{item.detail}</Badge></div></div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {item.kind === 'inspection' && <Button asChild variant="outline" size="sm"><Link to={'/perito/processo/' + item.caseId + '/vistoria/' + item.id}>Abrir vistoria</Link></Button>}
                    {item.kind === 'report' && <Button asChild variant="outline" size="sm"><Link to={'/perito/processo/' + item.caseId + '#perito-report-' + ('reportId' in item ? item.reportId : item.id)}>Abrir relatório</Link></Button>}
                    <Button asChild variant="ghost" size="sm"><Link to={'/perito/processo/' + item.caseId}>Abrir processo</Link></Button>
                  </div>
                </CardContent></Card>;
              })}</div>}
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Processos associados</h2>
            {(casesQuery.data ?? []).map((item) => <Card key={item.id}><CardContent className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-xs text-muted-foreground">{item.reference}</p><p className="font-medium">{item.title}</p></div><div className="flex items-center gap-2"><Badge variant="outline">{caseStatus[item.status] ?? item.status}</Badge><Button asChild variant="outline" size="sm"><Link to={'/perito/processo/' + item.id}>Abrir processo</Link></Button></div></CardContent></Card>)}
            {caseIds.length === 0 && <p className="text-sm text-muted-foreground">Este imóvel ainda não está associado a processos.</p>}
          </section>
        </>}
    </div>
  );
}


export function PeritoPropertiesDirectory() {
  const { workspace } = useModuloActivo();
  const [search, setSearch] = useState('');
  const propertiesQuery = useQuery({
    queryKey: ['perito-properties-directory', workspace?.id],
    enabled: !!workspace?.id,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_properties')
        .select('id,address,postal_code,locality,property_type,created_at')
        .eq('workspace_id', workspace!.id).order('address');
      if (error) throw error;
      return (data ?? []) as Array<Pick<PropertyRecord, 'id' | 'address' | 'postal_code' | 'locality' | 'property_type' | 'created_at'>>;
    },
  });
  const linksQuery = useQuery({
    queryKey: ['perito-properties-directory-links', workspace?.id],
    enabled: !!workspace?.id,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_case_properties')
        .select('property_id').eq('workspace_id', workspace!.id);
      if (error) throw error;
      return (data ?? []) as Array<{ property_id: string }>;
    },
  });
  const counts = useMemo(() => {
    const result = new Map<string, number>();
    for (const link of linksQuery.data ?? []) result.set(link.property_id, (result.get(link.property_id) ?? 0) + 1);
    return result;
  }, [linksQuery.data]);
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-PT');
    return (propertiesQuery.data ?? []).filter((item) =>
      !term || [item.address, item.locality ?? '', item.postal_code ?? ''].some((value) => value.toLocaleLowerCase('pt-PT').includes(term))
    );
  }, [propertiesQuery.data, search]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
      <div><Button asChild variant="ghost" size="sm"><Link to="/perito"><ArrowLeft className="mr-2 h-4 w-4" />Voltar a FKT Vistoria</Link></Button></div>
      <PageHeader title="Imóveis" description="Consulte os imóveis registados e abra o respectivo histórico técnico." />
      <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar morada, localidade ou código postal…" /></div>
      {propertiesQuery.isLoading || linksQuery.isLoading ? <QueryState loading skeletonRows={4}>{null}</QueryState> :
        propertiesQuery.isError || linksQuery.isError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-destructive">Não foi possível carregar os imóveis deste workspace.</p>
            <Button size="sm" variant="outline" onClick={() => void Promise.all([propertiesQuery.refetch(), linksQuery.refetch()])} disabled={propertiesQuery.isFetching || linksQuery.isFetching}>Tentar novamente</Button>
          </div>
        ) :
        filtered.length === 0 ? <Card><CardContent className="py-10 text-center"><Building2 className="mx-auto mb-2 h-8 w-8 text-muted-foreground" /><p className="font-medium">{search ? 'Não foram encontrados imóveis' : 'Ainda não existem imóveis registados'}</p><p className="mt-1 text-sm text-muted-foreground">{search ? 'Altere os termos da pesquisa.' : 'Os imóveis ficam disponíveis aqui depois de serem registados num processo de vistoria.'}</p></CardContent></Card> :
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{filtered.map((item) => <Link key={item.id} to={'/perito/imoveis/' + item.id}><Card className="h-full transition-colors hover:border-primary/50"><CardHeader className="pb-2"><CardTitle className="text-base">{item.address}</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground"><p>{[item.postal_code, item.locality].filter(Boolean).join(' ') || 'Localização complementar não registada'}</p><div className="flex flex-wrap gap-2"><Badge variant="outline">{propertyType[item.property_type] ?? item.property_type}</Badge><Badge variant="secondary">{counts.get(item.id) ?? 0} processos</Badge></div></CardContent></Card></Link>)}</div>}
    </div>
  );
}
