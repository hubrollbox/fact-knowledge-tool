import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { QueryState } from '@/components/common/QueryState';
import { Check, X, Send, Printer, Pencil, FileText } from 'lucide-react';
import { useMeasurements, useMeasurementActions } from './useMeasurements';
import type { MeasurementData } from './useMeasurements';
import type { Measurement, Execution } from './calculations';
import { MeasurementForm } from './MeasurementForm';
import { ReconciliationPanel } from './ReconciliationPanel';
import { accumulatedMeasurements, accumulatedExecutions, isQuantitative, lineProgress, quantityFormat, moneyFormat, dateFormat, stateLabels, workflowPermissions } from './calculations';

function Records({ kind, data, workspaceId, obraId, canWrite }: { kind: 'measurement' | 'execution'; data: MeasurementData; workspaceId: string; obraId: string; canWrite: boolean }) {
  const { user } = useAuth();
  const actions = useMeasurementActions(workspaceId, obraId);
  const [decision, setDecision] = useState<{ id: string; accepted: boolean } | null>(null);
  const [editing, setEditing] = useState<Measurement | Execution | null>(null);
  const [notes, setNotes] = useState('');
  const profile = data.profiles.find(p => p.user_id === user?.id)?.perfil;
  const isApprover = data.approvers.some(a => a.user_id === user?.id);
  const records = kind === 'measurement' ? data.measurements : data.executions;
  const pending = actions.submit.isPending || actions.decide.isPending || actions.update.isPending;
  return <div className="space-y-4">
    {workflowPermissions(profile, canWrite, isApprover, user?.id).create && <MeasurementForm data={data} workspaceId={workspaceId} obraId={obraId} kind={kind} />}
    {!data.versions.some(v => v.estado === 'aprovado') && <p className="text-sm text-muted-foreground">É necessária uma versão de orçamento aprovada para registar quantidades.</p>}
    <QueryState empty={!records.length} emptyMessage={kind === 'measurement' ? 'Ainda não há medições físicas.' : 'Ainda não há registos de execução reportada.'}>
      {records.map(record => {
        const version = data.versions.find(v => v.id === record.versao_contratual_id);
        const lines = kind === 'measurement'
          ? data.measurementLines.filter(l => l.medicao_id === record.id).map(l => ({ id: l.id, description: l.descricao_snapshot, quantity: l.quantidade_periodo, unit: l.unidade_snapshot }))
          : data.executionLines.filter(l => l.execucao_id === record.id).map(l => ({ id: l.id, description: l.descricao_snapshot, quantity: l.quantidade_reportada, unit: l.unidade_snapshot }));
        const permissions = workflowPermissions(profile, canWrite, isApprover, user?.id, record.estado, record.created_by);
        const observation = 'observacao_decisao' in record ? record.observacao_decisao : record.observacao_confirmacao;
        return <article key={record.id} className="space-y-3 rounded-md border p-4">
          <div className="flex flex-wrap justify-between gap-2"><h3 className="text-sm font-semibold">{dateFormat(record.periodo_inicio)} — {dateFormat(record.periodo_fim)}</h3><Badge variant="outline">{stateLabels[record.estado] ?? record.estado}</Badge></div>
          <p className="text-xs text-muted-foreground">{version?.titulo ?? 'Orçamento'} · v{version?.numero_versao ?? '—'}</p>
          <dl className="space-y-2">{lines.map(l => <div key={l.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm"><dt className="min-w-0 break-words">{l.description}</dt><dd className="shrink-0 font-medium">{quantityFormat(l.quantity)} {l.unit}</dd></div>)}</dl>
          {record.observacao && <p className="whitespace-pre-wrap break-words text-sm">{record.observacao}</p>}
          {observation && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">Decisão: {observation}</p>}
          <div className="flex flex-wrap gap-2">
            {canWrite && profile === 'empreiteiro' && record.created_by === user?.id && record.estado === 'rascunho' && <Button variant="outline" className="min-h-11" size="sm" onClick={() => setEditing(record as Measurement | Execution)}><Pencil className="mr-2 h-4 w-4" />Editar rascunho</Button>}
            {kind === 'measurement' && <Button asChild variant="outline" className="min-h-11" size="sm"><Link to={`/obras/${obraId}/medicoes/${record.id}/relatorio`}><Printer className="mr-2 h-4 w-4" />Auto / PDF</Link></Button>}
            {kind === 'execution' && <Button asChild variant="outline" className="min-h-11" size="sm"><Link to={`/obras/${obraId}/execucoes/${record.id}/relatorio`}><FileText className="mr-2 h-4 w-4" />Relatório / PDF</Link></Button>}
            {permissions.submit && <Button className="min-h-11" size="sm" disabled={pending} onClick={() => actions.submit.mutate({ kind, id: record.id })}><Send className="mr-2 h-4 w-4" />Submeter ao fiscal</Button>}
            {permissions.decide && <><Button className="min-h-11" size="sm" disabled={pending} onClick={() => { setNotes(''); setDecision({ id: record.id, accepted: true }); }}><Check className="mr-2 h-4 w-4" />{kind === 'measurement' ? 'Aprovar' : 'Confirmar execução'}</Button><Button className="min-h-11" variant="outline" size="sm" disabled={pending} onClick={() => { setNotes(''); setDecision({ id: record.id, accepted: false }); }}><X className="mr-2 h-4 w-4" />Rejeitar</Button></>}
          </div>
        </article>;
      })}
    </QueryState>
    {editing && <MeasurementForm data={data} workspaceId={workspaceId} obraId={obraId} kind={kind} initialRecord={editing} onClose={() => setEditing(null)} />}
    <Dialog open={Boolean(decision)} onOpenChange={open => { if (!open && !pending) setDecision(null); }}><DialogContent><DialogHeader><DialogTitle>{decision?.accepted ? (kind === 'measurement' ? 'Aprovar medição' : 'Confirmar execução') : 'Rejeitar registo'}</DialogTitle></DialogHeader><Label htmlFor="measurement-decision">{decision?.accepted ? 'Observações (opcional)' : 'Justificação da rejeição'}</Label><Textarea id="measurement-decision" value={notes} onChange={e => setNotes(e.target.value)} /><DialogFooter><Button variant="outline" disabled={pending} onClick={() => setDecision(null)}>Cancelar</Button><Button disabled={pending || (!decision?.accepted && !notes.trim())} onClick={async () => { if (!decision) return; try { await actions.decide.mutateAsync({ kind, ...decision, notes }); setDecision(null); } catch { /* Preserve decision text on failure. */ } }}>Confirmar decisão</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}

export function MeasurementsPanel({ workspaceId, obraId, canWrite }: { workspaceId: string; obraId: string; canWrite: boolean }) {
  const query = useMeasurements(workspaceId, obraId);
  const [versionId, setVersionId] = useState('');
  const { user } = useAuth();
  const data = query.data;
  const profile = data?.profiles.find(p => p.user_id === user?.id)?.perfil;
  const version = data?.versions.find(v => v.id === versionId) ?? data?.versions.find(v => v.estado === 'aprovado');
  const measured = accumulatedMeasurements(data?.measurements ?? [], data?.measurementLines ?? [], version?.id ?? '');
  const executed = accumulatedExecutions(data?.executions ?? [], data?.executionLines ?? [], version?.id ?? '');
  const lines = data?.contractLines.filter(l => l.orcamento_versao_id === version?.id && isQuantitative(l)) ?? [];
  return <QueryState loading={query.isLoading} error={query.isError ? 'Não foi possível carregar as medições e a execução.' : null} onRetry={() => void query.refetch()}>
    {data && <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Medições e execução</h2><Badge variant="outline">{profile === 'empreiteiro' ? 'Empreiteiro' : profile === 'fiscal' ? 'Fiscal' : 'Consulta'}</Badge></div>
      <p className="text-sm text-muted-foreground">Medição física e execução reportada são registos distintos; não representam facturação, certificação ou pagamento.</p>
      {profile === 'fiscal' && !data.approvers.some(a => a.user_id === user?.id) && <p className="text-sm text-muted-foreground">A decisão requer também a designação como aprovador da obra, no separador Orçamentos.</p>}
      <Tabs defaultValue="medicoes"><TabsList className="flex h-auto flex-wrap justify-start"><TabsTrigger className="min-h-11" value="medicoes">Medições / Autos</TabsTrigger><TabsTrigger className="min-h-11" value="execucao">Execução reportada</TabsTrigger><TabsTrigger className="min-h-11" value="reconciliacao">Reconciliação</TabsTrigger><TabsTrigger className="min-h-11" value="desvios">Controlo de desvios</TabsTrigger></TabsList>
        <TabsContent value="medicoes"><Records kind="measurement" data={data} workspaceId={workspaceId} obraId={obraId} canWrite={canWrite} /></TabsContent>
        <TabsContent value="execucao"><Records kind="execution" data={data} workspaceId={workspaceId} obraId={obraId} canWrite={canWrite} /></TabsContent>
        <TabsContent value="reconciliacao"><ReconciliationPanel data={data} workspaceId={workspaceId} obraId={obraId} canWrite={canWrite} versionId={version?.id} /></TabsContent>
        <TabsContent value="desvios" className="space-y-4">
          <Label htmlFor="progress-version">Versão contratual de referência</Label><Select value={version?.id ?? ''} onValueChange={setVersionId}><SelectTrigger id="progress-version"><SelectValue placeholder="Seleccionar versão" /></SelectTrigger><SelectContent>{data.versions.filter(v => v.estado === 'aprovado' || data.measurements.some(m => m.versao_contratual_id === v.id) || data.executions.some(e => e.versao_contratual_id === v.id)).map(v => <SelectItem key={v.id} value={v.id}>{v.titulo} · v{v.numero_versao}</SelectItem>)}</SelectContent></Select>
          <p className="text-xs text-muted-foreground">Apenas medições aprovadas e execução confirmada desta versão. Verbas globais excluídas. Valores indicativos líquidos, proporcionais à base contratual após descontos, sem IVA.</p>
          {!lines.length && <p className="text-sm text-muted-foreground">Sem linhas quantitativas nesta versão.</p>}
          {lines.map(line => { const m = measured.get(line.id) ?? 0; const e = executed.get(line.id) ?? 0; const progress = lineProgress(line, m, e); return <article key={line.id} className="space-y-3 border-b py-3">
            <h3 className="text-sm font-semibold">{line.referencia && line.referencia + ' · '}{line.descricao}</h3>
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4"><div><dt className="text-xs text-muted-foreground">Contrato</dt><dd>{quantityFormat(line.quantidade ?? 0)} {line.unidade}</dd></div><div><dt className="text-xs text-muted-foreground">Medido aprovado</dt><dd>{quantityFormat(m)} {line.unidade} · {quantityFormat(progress.percentage)}%</dd></div><div><dt className="text-xs text-muted-foreground">Execução confirmada</dt><dd>{quantityFormat(e)} {line.unidade}</dd></div><div><dt className="text-xs text-muted-foreground">Execução − medição</dt><dd>{quantityFormat(progress.executionGap)} {line.unidade}</dd></div><div><dt className="text-xs text-muted-foreground">Medido − contrato</dt><dd className={progress.deviation > 0 ? 'text-destructive' : ''}>{quantityFormat(progress.deviation)} {line.unidade}</dd></div><div><dt className="text-xs text-muted-foreground">Valor medido indicativo</dt><dd>{moneyFormat(progress.indicativeNet)}</dd></div></dl>
          </article>; })}
        </TabsContent>
      </Tabs>
    </div>}
  </QueryState>;
}