import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Printer } from 'lucide-react';
import { fetchAllPages } from '@/lib/fetchAllPages';

type Report = { id: string; title: string; status: string; created_at: string };
type Version = { id: string; report_id: string; version_number: number; status: string; issued_at: string | null; created_at: string; content_snapshot: Record<string, unknown> };

const reportStatus: Record<string, string> = { draft: 'Rascunho', in_review: 'Em revisão', issued: 'Emitido', superseded: 'Substituído' };

function versionDateLabel(version: Version): string {
  if (version.status === 'issued') {
    if (!version.issued_at) return 'Emissão sem data registada';
    const date = new Date(version.issued_at);
    return Number.isNaN(date.getTime()) ? 'Data de emissão inválida' : `Emitida em ${date.toLocaleString('pt-PT')}`;
  }
  const date = new Date(version.created_at);
  return Number.isNaN(date.getTime()) ? 'Data de criação inválida' : `Rascunho criado em ${date.toLocaleString('pt-PT')}`;
}


type SnapshotRow = Record<string, unknown>;

function snapshotRow(value: unknown): SnapshotRow {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as SnapshotRow : {};
}

function snapshotRows(value: unknown): SnapshotRow[] {
  return Array.isArray(value) ? value.map(snapshotRow) : [];
}

function snapshotText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

function escapeReportHtml(value: unknown): string {
  return snapshotText(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character);
}

function reportDate(value: unknown): string {
  const raw = snapshotText(value);
  if (!raw) return '—';
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? escapeReportHtml(raw) : escapeReportHtml(date.toLocaleString('pt-PT'));
}

function printSnapshot(version: Version) {
  const reportWindow = window.open('', '_blank');
  if (!reportWindow) {
    toast.error('O relatório foi bloqueado pelo browser. Permita janelas para imprimir.');
    return;
  }
  reportWindow.opener = null;

  const snapshot = snapshotRow(version.content_snapshot);
  const report = snapshotRow(snapshot.report);
  const properties = snapshotRows(snapshot.properties);
  const participants = snapshotRows(snapshot.participants);
  const inspections = snapshotRows(snapshot.inspections);
  const analysisLabels: Record<string, string> = {
    hypothesis: 'Hipótese', analysis: 'Análise', conclusion: 'Conclusão', recommendation: 'Recomendação',
  };
  const propertyHtml = properties.map((property) =>
    '<article class="block"><h3>Imóvel</h3><p><strong>' + escapeReportHtml(property.address) + '</strong></p>' +
    '<p>' + [property.postal_code, property.locality, property.property_type].map(escapeReportHtml).filter(Boolean).join(' · ') + '</p>' +
    '<p>' + escapeReportHtml(property.description) + '</p></article>'
  ).join('');
  const participantsHtml = participants.map((participant) =>
    '<li><strong>' + escapeReportHtml(participant.display_name) + '</strong> · ' +
    escapeReportHtml(participant.participant_role) +
    (snapshotText(participant.organisation) ? ' · ' + escapeReportHtml(participant.organisation) : '') +
    (snapshotText(participant.notes) ? '<p>' + escapeReportHtml(participant.notes) + '</p>' : '') + '</li>'
  ).join('');

  const inspectionHtml = inspections.map((entry, index) => {
    const inspection = snapshotRow(entry.inspection);
    const areas = snapshotRows(entry.areas);
    const observations = snapshotRows(entry.observations);
    const observationsHtml = observations.map((observationEntry) => {
      const observation = snapshotRow(observationEntry.observation);
      const area = areas.find((item) => snapshotText(item.id) === snapshotText(observation.area_id));
      const evidence = snapshotRows(observationEntry.evidence);
      const measurements = snapshotRows(observationEntry.measurements);
      const analysis = snapshotRows(observationEntry.analysis);
      const amendments = snapshotRows(observationEntry.amendments);
      const evidenceHtml = evidence.map((item) =>
        '<li>' + escapeReportHtml(item.caption || 'Evidência sem legenda') + ' · ' +
        escapeReportHtml(item.media_type) + ' · ' + reportDate(item.captured_at) + '</li>'
      ).join('');
      const measurementsHtml = measurements.map((item) =>
        '<li>' + escapeReportHtml(item.metric) + ': <strong>' + escapeReportHtml(item.measured_value) +
        ' ' + escapeReportHtml(item.unit) + '</strong> · ' + escapeReportHtml(item.method) +
        ' · ' + reportDate(item.measured_at) + '</li>'
      ).join('');
      const analysisHtml = analysis.map((item) =>
        '<article class="analysis"><strong>' + escapeReportHtml(analysisLabels[snapshotText(item.entry_type)] || item.entry_type) +
        '</strong><p>' + escapeReportHtml(item.content) + '</p><p class="muted">' +
        escapeReportHtml(item.rationale) + '</p><p class="muted">' + escapeReportHtml(item.limitations) + '</p></article>'
      ).join('');
      const amendmentsHtml = amendments.map((item) => {
        const targetId = snapshotText(item.observation_id || item.measurement_id || item.analysis_entry_id);
        const measurement = measurements.find((entry) => snapshotText(entry.id) === targetId);
        const analysisEntry = analysis.find((entry) => snapshotText(entry.id) === targetId);
        const target = snapshotText(item.observation_id) === snapshotText(observation.id)
          ? 'Observação: ' + snapshotText(observation.title)
          : measurement
            ? 'Medição: ' + snapshotText(measurement.metric)
            : analysisEntry
              ? 'Registo: ' + (analysisLabels[snapshotText(analysisEntry.entry_type)] || snapshotText(analysisEntry.entry_type))
              : 'Registo técnico';
        const changeLabel = snapshotText(item.change_type) === 'correction' ? 'Rectificação' : 'Adenda';
        return '<article class="analysis"><strong>' + changeLabel + ' · ' + escapeReportHtml(target) +
          '</strong><p>' + escapeReportHtml(item.content) + '</p><p class="muted"><strong>Motivo:</strong> ' +
          escapeReportHtml(item.reason) + ' · ' + reportDate(item.created_at) + '</p></article>';
      }).join('');
      return '<article class="observation"><h4>' + escapeReportHtml(observation.title) + '</h4>' +
        '<p class="muted">' + escapeReportHtml(area?.name || 'Zona não identificada') + ' · ' +
        escapeReportHtml(observation.anomaly_type) + ' · Gravidade: ' + escapeReportHtml(observation.severity) +
        ' · ' + reportDate(observation.observed_at) + '</p><p>' + escapeReportHtml(observation.description) + '</p>' +
        (evidenceHtml ? '<h5>Evidências registadas</h5><ul>' + evidenceHtml + '</ul>' : '') +
        (measurementsHtml ? '<h5>Medições</h5><ul>' + measurementsHtml + '</ul>' : '') +
        (analysisHtml ? '<h5>Análise técnica</h5>' + analysisHtml : '') +
        (amendmentsHtml ? '<h5>Rectificações e adendas</h5>' + amendmentsHtml : '') + '</article>';
    }).join('');
    const areaHtml = areas.map((area) =>
      '<li>' + escapeReportHtml(area.name) + ' · ' + escapeReportHtml(area.area_type) +
      (snapshotText(area.description) ? ' — ' + escapeReportHtml(area.description) : '') + '</li>'
    ).join('');
    return '<section><h2>Vistoria ' + (index + 1) + '</h2><p class="muted">' +
      (snapshotText(inspection.inspection_type) ? 'Tipo: ' + escapeReportHtml(inspection.inspection_type) + ' · ' : '') +
      'Realizada em ' + reportDate(inspection.performed_at) + ' · Estado: ' + escapeReportHtml(inspection.status) +
      '</p><p>' + escapeReportHtml(inspection.methodology) + '</p>' +
      (snapshotText(inspection.limitations) ? '<p><strong>Limitações:</strong> ' + escapeReportHtml(inspection.limitations) + '</p>' : '') +
      (areaHtml ? '<h3>Zonas e elementos</h3><ul>' + areaHtml + '</ul>' : '') +
      (observationsHtml || '<p class="muted">Sem observações registadas.</p>') + '</section>';
  }).join('');

  const issued = version.status === 'issued';
  const title = snapshotText(report.title) || 'Relatório técnico';
  reportWindow.document.open();
  reportWindow.document.write(
    '<!doctype html><html lang="pt"><head><meta charset="utf-8"><title>' + escapeReportHtml(title) +
    ' — versão ' + version.version_number + '</title><style>' +
    'body{font:12px Arial,sans-serif;color:#202a33;line-height:1.5;margin:28px}h1{font-size:22px}h2{font-size:17px;border-bottom:1px solid #aab4bd;padding-bottom:5px;margin-top:28px}h3{font-size:14px}h4{font-size:13px;margin-bottom:4px}h5{font-size:11px;margin-bottom:3px}.muted{color:#596875}.block,.observation,.analysis{border:1px solid #d5dce2;padding:10px;margin:10px 0;break-inside:avoid}.analysis{margin-left:14px}.notice{padding:10px;background:#f1f4f6;margin:14px 0}.toolbar{margin-bottom:20px}@media print{body{margin:15mm}.toolbar{display:none}}' +
    '</style></head><body><div class="toolbar"><button onclick="window.print()">Imprimir / Guardar PDF</button></div>' +
    '<header><p>FKT PERITO · RELATÓRIO TÉCNICO</p><h1>' + escapeReportHtml(title) + '</h1>' +
    '<p><strong>Processo:</strong> ' + escapeReportHtml(report.case_title) + ' · ' +
    escapeReportHtml(report.reference) + '</p><p><strong>Versão:</strong> ' + version.version_number +
    ' · ' + (issued ? 'Emitida — snapshot imutável' : 'Rascunho — não emitido') +
    '</p><p><strong>Gerado no snapshot:</strong> ' + reportDate(snapshot.generated_at) + '</p></header>' +
    (issued ? '' : '<p class="notice"><strong>RASCUNHO:</strong> Este conteúdo ainda não foi emitido como versão final.</p>') +
    '<section><h2>Âmbito do trabalho</h2><p>' + escapeReportHtml(report.scope) + '</p></section>' +
    '<section><h2>Imóveis</h2>' + (propertyHtml || '<p class="muted">Sem imóveis no snapshot.</p>') + '</section>' +
    '<section><h2>Intervenientes</h2>' + (participantsHtml ? '<ul>' + participantsHtml + '</ul>' : '<p class="muted">Sem intervenientes registados.</p>') + '</section>' +
    '<section><h2>Vistorias e observações</h2>' + (inspectionHtml || '<p class="muted">Sem vistorias no snapshot.</p>') + '</section>' +
    '<footer class="muted"><p>Documento preparado a partir do snapshot da versão ' + version.version_number +
    '. As evidências são identificadas pelos metadados registados; os ficheiros originais não são incorporados neste documento. ' +
    'A impressão cria uma cópia de consulta e não altera o snapshot guardado no FKT.</p></footer></body></html>'
  );
  reportWindow.document.close();
  reportWindow.focus();
  reportWindow.print();
}

export function PeritoReportsSection({ caseId }: { caseId: string }) {
  const { workspace } = useModuloActivo();
  const { canWrite } = useWorkspaceRole();
  const client = useQueryClient();
  const [title, setTitle] = useState('');

  const reportsQuery = useQuery({
    queryKey: ['perito-reports', workspace?.id, caseId],
    enabled: !!workspace?.id && !!caseId,
    queryFn: async () => {
      return fetchAllPages<Report>((from, to) => supabase.from('perito_reports')
        .select('id,title,status,created_at').eq('workspace_id', workspace!.id)
        .eq('case_id', caseId).order('created_at', { ascending: false }).order('id').range(from, to));
    },
  });

  const versionsQuery = useQuery({
    queryKey: ['perito-report-versions', workspace?.id, caseId, reportsQuery.data?.map((r) => r.id).join(',')],
    enabled: !!workspace?.id && !!reportsQuery.data?.length,
    queryFn: async () => {
      const ids = (reportsQuery.data ?? []).map((r) => r.id);
      return fetchAllPages<Version>((from, to) => supabase.from('perito_report_versions')
        .select('id,report_id,version_number,status,issued_at,created_at,content_snapshot')
        .eq('workspace_id', workspace!.id).in('report_id', ids)
        .order('version_number', { ascending: false }).order('id').range(from, to));
    },
  });

  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ['perito-reports', workspace?.id, caseId] });
    await client.invalidateQueries({ queryKey: ['perito-report-versions', workspace?.id, caseId] });
  };

  const createReport = useMutation({
    mutationFn: async () => {
      if (!workspace?.id) throw new Error('Workspace não seleccionado.');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Perito RPC signatures are not yet represented in generated Supabase types.
      const { error } = await (supabase as any).rpc('perito_create_report', {
        _workspace_id: workspace.id, _case_id: caseId, _title: title.trim(),
      });
      if (error) throw error;
    },
    onSuccess: async () => { setTitle(''); await refresh(); toast.success('Relatório criado.'); },
    onError: (e: Error) => toast.error(e.message || 'Não foi possível criar o relatório.'),
  });

  const runRpc = async (name: string, reportId: string, versionId?: string) => {
    if (!workspace?.id) throw new Error('Workspace não seleccionado.');
    const args: Record<string, string> = { _workspace_id: workspace.id, _report_id: reportId };
    if (versionId) args._version_id = versionId;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Perito RPC signatures are not yet represented in generated Supabase types.
    const { error } = await (supabase as any).rpc(name, name === 'perito_create_report_draft_version'
      ? { ...args, _template_version: '1' } : args);
    if (error) throw error;
  };

  const action = useMutation({
    mutationFn: ({ name, reportId, versionId }: { name: string; reportId: string; versionId?: string }) => runRpc(name, reportId, versionId),
    onSuccess: async () => { await refresh(); toast.success('Estado do relatório actualizado.'); },
    onError: (e: Error) => toast.error(e.message || 'Não foi possível actualizar o relatório.'),
  });

  return (
    <section className="space-y-3">
      <div><h2 className="text-lg font-semibold">Relatórios</h2><p className="text-sm text-muted-foreground">Snapshots estruturados, revisão e emissão com histórico de versões.</p></div>
      {reportsQuery.isLoading ? <p className="text-sm text-muted-foreground">A carregar relatórios…</p> : reportsQuery.isError ? <div className="space-y-2"><p className="text-sm text-destructive">Não foi possível carregar os relatórios.</p><Button size="sm" variant="outline" onClick={() => void reportsQuery.refetch()}>Tentar novamente</Button></div> : !reportsQuery.data?.length ? <p className="text-sm text-muted-foreground">Ainda não existem relatórios neste processo.</p> : reportsQuery.data.map((report) => {
        const versions = (versionsQuery.data ?? []).filter((v) => v.report_id === report.id);
        const latest = versions[0];
        return <Card key={report.id} id={"perito-report-" + report.id}><CardHeader className="pb-2"><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="text-base">{report.title}</CardTitle><Badge variant="outline">{reportStatus[report.status] ?? report.status}</Badge></div></CardHeader><CardContent className="space-y-3">
          {versionsQuery.isLoading ? <p className="text-sm text-muted-foreground">A carregar versões…</p> : versionsQuery.isError ? <div className="space-y-2"><p className="text-sm text-destructive">Não foi possível carregar as versões deste relatório.</p><Button size="sm" variant="outline" onClick={() => void versionsQuery.refetch()}>Tentar novamente</Button></div> : versions.length ? versions.map((version) => <div key={version.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"><div><p className="text-sm font-medium">Versão {version.version_number}</p><p className="text-xs text-muted-foreground">{versionDateLabel(version)}</p></div><div className="flex flex-wrap items-center gap-2"><Badge variant={version.status === 'issued' ? 'default' : 'secondary'}>{version.status === 'issued' ? 'Imutável' : 'Rascunho'}</Badge><Button type="button" size="sm" variant="outline" onClick={() => printSnapshot(version)}><Printer className="mr-2 h-4 w-4" />Imprimir / Guardar PDF</Button></div></div>) : <p className="text-sm text-muted-foreground">Este relatório ainda não tem versões. Gere uma versão para preparar o snapshot.</p>}
          {canWrite && <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={action.isPending || report.status === 'in_review'} onClick={() => action.mutate({ name: 'perito_create_report_draft_version', reportId: report.id })}>Gerar nova versão</Button>
            {latest?.status === 'draft' && report.status !== 'in_review' && <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => action.mutate({ name: 'perito_submit_report_for_review', reportId: report.id, versionId: latest.id })}>Submeter a revisão</Button>}
            {latest?.status === 'draft' && report.status === 'in_review' && <Button size="sm" disabled={action.isPending} onClick={() => action.mutate({ name: 'perito_issue_report_version', reportId: report.id, versionId: latest.id })}>Emitir versão</Button>}
          </div>}
          <p className="text-xs text-muted-foreground">Cada versão conserva um snapshot próprio. A impressão cria uma cópia de consulta; não altera a versão emitida nem incorpora os ficheiros originais de evidência.</p>
        </CardContent></Card>;
      })}
      {canWrite && <Card><CardHeader><CardTitle className="text-base">Novo relatório</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-2"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título do relatório" maxLength={240} className="min-w-[220px] flex-1" /><Button onClick={() => createReport.mutate()} disabled={createReport.isPending || title.trim().length < 2}>{createReport.isPending ? 'A criar…' : 'Criar relatório'}</Button></CardContent></Card>}
    </section>
  );
}
