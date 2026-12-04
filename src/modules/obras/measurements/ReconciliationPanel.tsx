import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Check, FilePlus2, Send, X } from 'lucide-react';
import { dateFormat, quantityFormat } from './calculations';
import type { MeasurementData } from './useMeasurements';
import { useMeasurementActions } from './useMeasurements';

const stateLabels: Record<string, string> = {
  rascunho: 'Rascunho',
  submetida: 'Submetida',
  aprovada: 'Aprovada',
  rejeitada: 'Rejeitada',
};

export function ReconciliationPanel({ data, workspaceId, obraId, canWrite, versionId }: {
  data: MeasurementData;
  workspaceId: string;
  obraId: string;
  canWrite: boolean;
  versionId?: string;
}) {
  const { user } = useAuth();
  const actions = useMeasurementActions(workspaceId, obraId);
  const summaryQuery = useQuery({
    queryKey: ['works-reconciliation-summary', workspaceId, obraId, versionId],
    enabled: Boolean(workspaceId && obraId && versionId),
    queryFn: async () => {
      if (!versionId) return [];
      const { data: summary, error } = await supabase.rpc('works_get_contract_line_reconciliation_summary', {
        p_workspace_id: workspaceId,
        p_obra_id: obraId,
        p_versao_contratual_id: versionId,
      });
      if (error) throw error;
      return summary ?? [];
    },
  });
  const [originId, setOriginId] = useState('none');
  const [noOverlap, setNoOverlap] = useState(false);
  const [measurementLineId, setMeasurementLineId] = useState('');
  const [executionLineId, setExecutionLineId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [justification, setJustification] = useState('');
  const [documentVersionId, setDocumentVersionId] = useState('');
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const pending = actions.createReconciliation.isPending
    || actions.createNoOverlapReconciliation.isPending
    || actions.submitReconciliation.isPending
    || actions.decideReconciliation.isPending;

  const profile = data.profiles.find(p => p.user_id === user?.id)?.perfil;
  const isApprover = data.approvers.some(a => a.user_id === user?.id);
  const measurementHeaders = new Map(data.measurements.map(record => [record.id, record]));
  const executionHeaders = new Map(data.executions.map(record => [record.id, record]));
  const approvedMeasurementIds = new Set(data.measurements.filter(record => record.estado === 'aprovada').map(record => record.id));
  const confirmedExecutionIds = new Set(data.executions.filter(record => record.estado === 'confirmada').map(record => record.id));
  const eligibleMeasurements = data.measurementLines.filter(line => approvedMeasurementIds.has(line.medicao_id));
  const eligibleExecutions = data.executionLines.filter(line => confirmedExecutionIds.has(line.execucao_id));

  const latestState = useMemo(() => {
    const states = new Map<string, { state: string; note: string | null }>();
    for (const event of [...data.reconciliationEvents].sort((a, b) => a.evento_numero - b.evento_numero)) {
      states.set(event.reconciliacao_id, {
        state: event.tipo_evento === 'criada' ? 'rascunho' : event.tipo_evento,
        note: event.observacao,
      });
    }
    return states;
  }, [data.reconciliationEvents]);

  const approvedOriginals = data.reconciliations.filter(record =>
    ['sobreposicao','sem_sobreposicao'].includes(record.tipo_registo) && latestState.get(record.id)?.state === 'aprovada',
  );
  const selectedOrigin = originId === 'none' ? null : approvedOriginals.find(record => record.id === originId) ?? null;

  const resetForm = () => {
    setOriginId('none');
    setNoOverlap(false);
    setMeasurementLineId('');
    setExecutionLineId('');
    setQuantity('');
    setJustification('');
    setDocumentVersionId('');
  };

  const create = async () => {
    const parsed = Number(quantity.trim().replace(',', '.'));
    if (!measurementLineId || !executionLineId || !justification.trim() || !documentVersionId) return;
    if (!noOverlap && (!Number.isFinite(parsed) || parsed === 0 || (!selectedOrigin && parsed <= 0) || (selectedOrigin?.tipo_registo === 'sem_sobreposicao' && parsed < 0))) return;
    try {
      if (noOverlap) {
        await actions.createNoOverlapReconciliation.mutateAsync({
          measurementLineId, executionLineId, justification, documentVersionId,
        });
      } else {
        await actions.createReconciliation.mutateAsync({
          measurementLineId,
          executionLineId,
          quantityDelta: parsed,
          justification,
          documentVersionId,
          originId: selectedOrigin?.id ?? null,
        });
      }
      resetForm();
    } catch {
      // Keep the form values so the user can correct the proposal.
    }
  };

  const canCreate = canWrite && profile === 'empreiteiro' && eligibleMeasurements.length > 0
    && eligibleExecutions.length > 0 && data.documents.length > 0;

  return <div className="space-y-5">
    <div className="rounded-md border p-3 text-sm text-muted-foreground">
      A reconciliação identifica a quantidade física que aparece simultaneamente numa medição aprovada e numa execução confirmada. Essa sobreposição é descontada uma única vez; nunca se somam automaticamente as duas fontes.
    </div>

    {canCreate && <section className="space-y-3 rounded-md border p-4">
      <div className="flex items-center gap-2"><FilePlus2 className="h-4 w-4" /><h3 className="text-sm font-semibold">Nova reconciliação</h3></div>
      <p className="text-xs text-muted-foreground">A proposta exige evidência documental e será submetida a decisão do Fiscal.</p>
      <div className="space-y-2">
        <Label htmlFor="reconciliation-origin">Correcção de sobreposição aprovada (opcional)</Label>
        <Select value={originId} onValueChange={value => {
          setOriginId(value);
          const origin = approvedOriginals.find(record => record.id === value);
          if (origin) {
            setNoOverlap(false);
            setMeasurementLineId(origin.medicao_linha_id);
            setExecutionLineId(origin.execucao_linha_id);
          } else {
            setMeasurementLineId('');
            setExecutionLineId('');
          }
        }}>
          <SelectTrigger id="reconciliation-origin"><SelectValue placeholder="Nova sobreposição" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Nova sobreposição</SelectItem>
            {approvedOriginals.map(record => <SelectItem key={record.id} value={record.id}>
              {record.tipo_registo === 'sem_sobreposicao' ? 'Sem sobreposição' : 'Sobreposição'} · {quantityFormat(record.quantidade_delta)} {record.unidade_snapshot} · {record.id.slice(0, 8)}
            </SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="reconciliation-measurement">Linha de medição aprovada</Label>
          <Select value={measurementLineId} disabled={Boolean(selectedOrigin)} onValueChange={setMeasurementLineId}>
            <SelectTrigger id="reconciliation-measurement"><SelectValue placeholder="Seleccionar medição" /></SelectTrigger>
            <SelectContent>
              {eligibleMeasurements.map(line => {
                const header = measurementHeaders.get(line.medicao_id);
                return <SelectItem key={line.id} value={line.id}>
                  {line.descricao_snapshot} · {quantityFormat(line.quantidade_periodo)} {line.unidade_snapshot} · {dateFormat(header?.periodo_fim ?? null)}
                </SelectItem>;
              })}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="reconciliation-execution">Linha de execução confirmada</Label>
          <Select value={executionLineId} disabled={Boolean(selectedOrigin)} onValueChange={setExecutionLineId}>
            <SelectTrigger id="reconciliation-execution"><SelectValue placeholder="Seleccionar execução" /></SelectTrigger>
            <SelectContent>
              {eligibleExecutions.map(line => {
                const header = executionHeaders.get(line.execucao_id);
                return <SelectItem key={line.id} value={line.id}>
                  {line.descricao_snapshot} · {quantityFormat(line.quantidade_reportada)} {line.unidade_snapshot} · {dateFormat(header?.periodo_fim ?? null)}
                </SelectItem>;
              })}
            </SelectContent>
          </Select>
        </div>
      </div>
      {!selectedOrigin && <div className="flex items-start gap-2">
        <Checkbox id="reconciliation-no-overlap" checked={noOverlap} onCheckedChange={checked => setNoOverlap(checked === true)} />
        <Label htmlFor="reconciliation-no-overlap" className="text-sm leading-5">Declarar expressamente que estas duas linhas não têm quantidade física sobreposta</Label>
      </div>}
      <div className="grid gap-3 sm:grid-cols-2">
        {!noOverlap && <div className="space-y-2">
          <Label htmlFor="reconciliation-quantity">{selectedOrigin ? 'Ajuste de quantidade (+ / −)' : 'Quantidade sobreposta'}</Label>
          <Input id="reconciliation-quantity" inputMode="decimal" type="text" value={quantity} onChange={event => setQuantity(event.target.value)} placeholder={selectedOrigin?.tipo_registo === 'sem_sobreposicao' ? '+0,5' : selectedOrigin ? '-0,5' : '0,5'} />
        </div>}
        <div className="space-y-2">
          <Label htmlFor="reconciliation-document">Documento de evidência</Label>
          <Select value={documentVersionId} onValueChange={setDocumentVersionId}>
            <SelectTrigger id="reconciliation-document"><SelectValue placeholder="Seleccionar documento" /></SelectTrigger>
            <SelectContent>
              {data.documents.map(document => <SelectItem key={document.id} value={document.id}>
                {document.nome_ficheiro} · v{document.numero_versao}
              </SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="reconciliation-justification">Justificação</Label>
        <Textarea id="reconciliation-justification" value={justification} onChange={event => setJustification(event.target.value)} rows={3} maxLength={4000} placeholder="Descreva como foi identificada a sobreposição física." />
      </div>
      <div className="flex justify-end">
        <Button className="min-h-11" disabled={pending || !measurementLineId || !executionLineId || (!noOverlap && !quantity.trim()) || !justification.trim() || !documentVersionId} onClick={() => void create()}>
          <FilePlus2 className="mr-2 h-4 w-4" />{noOverlap ? 'Declarar sem sobreposição' : 'Criar proposta'}
        </Button>
      </div>
    </section>}

    {profile === 'empreiteiro' && (!eligibleMeasurements.length || !eligibleExecutions.length) && <p className="text-sm text-muted-foreground">São necessárias linhas de medições aprovadas e execuções confirmadas para propor uma reconciliação.</p>}
    {profile === 'empreiteiro' && !data.documents.length && <p className="text-sm text-muted-foreground">Associe primeiro um documento de evidência à obra.</p>}

    <section className="space-y-3">
      <h3 className="text-sm font-semibold">Resumo físico reconciliado</h3>
      {!versionId && <p className="text-sm text-muted-foreground">Seleccione uma versão contratual aprovada no controlo de desvios para consultar o total físico.</p>}
      {summaryQuery.isLoading && <p className="text-sm text-muted-foreground">A calcular quantidades reconciliadas…</p>}
      {summaryQuery.isError && <p className="text-sm text-destructive">Não foi possível calcular o resumo físico reconciliado.</p>}
      {summaryQuery.data?.map(item => {
        const line = data.contractLines.find(candidate => candidate.id === item.linha_orcamento_id);
        return <article key={item.linha_orcamento_id} className="space-y-2 rounded-md border p-3">
          <h4 className="text-sm font-semibold">{line?.referencia ? line.referencia + ' · ' : ''}{line?.descricao ?? 'Linha contratual'}</h4>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-xs text-muted-foreground">Medição aprovada</dt><dd>{quantityFormat(item.quantidade_medida)} {line?.unidade}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Execução confirmada</dt><dd>{quantityFormat(item.quantidade_executada)} {line?.unidade}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Sobreposição aprovada</dt><dd>{quantityFormat(item.quantidade_sobreposta)} {line?.unidade}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Total físico</dt><dd className="font-semibold">{item.reconciliacao_completa && item.quantidade_fisica_total !== null ? quantityFormat(item.quantidade_fisica_total) + ' ' + (line?.unidade ?? '') : 'Por reconciliar'}</dd></div>
          </dl>
          {!item.reconciliacao_completa && <p className="text-xs text-destructive">
            {item.pares_pendentes > 0 ? `${item.pares_pendentes} par(es) sem decisão aprovada. ` : ''}
            {item.fontes_sem_linhagem > 0 ? `${item.fontes_sem_linhagem} fonte(s) sem linhagem contratual verificável. ` : ''}
            O total físico não é calculado enquanto faltar validação.
          </p>}
        </article>;
      })}
    </section>

    <section className="space-y-3">
      <h3 className="text-sm font-semibold">Histórico de reconciliações</h3>
      {!data.reconciliations.length && <p className="text-sm text-muted-foreground">Ainda não existem propostas de reconciliação.</p>}
      {data.reconciliations.map(record => {
        const state = latestState.get(record.id);
        const measurement = data.measurementLines.find(line => line.id === record.medicao_linha_id);
        const execution = data.executionLines.find(line => line.id === record.execucao_linha_id);
        const isAuthor = record.created_by === user?.id;
        const canSubmit = canWrite && profile === 'empreiteiro' && isAuthor && state?.state === 'rascunho';
        const canDecide = canWrite && profile === 'fiscal' && isApprover && !isAuthor && state?.state === 'submetida';
        const isAdjustment = record.tipo_registo === 'ajuste';
        return <article key={record.id} className="space-y-3 rounded-md border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2"><Badge variant="outline">{stateLabels[state?.state ?? ''] ?? 'Sem estado'}</Badge><Badge variant="secondary">{isAdjustment ? 'Ajuste' : record.tipo_registo === 'sem_sobreposicao' ? 'Sem sobreposição' : 'Sobreposição'}</Badge></div>
            <span className="text-xs text-muted-foreground">{dateFormat(record.created_at.slice(0, 10))}</span>
          </div>
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <div><p className="text-xs text-muted-foreground">Medição</p><p className="break-words">{measurement?.descricao_snapshot ?? 'Linha indisponível'}</p></div>
            <div><p className="text-xs text-muted-foreground">Execução</p><p className="break-words">{execution?.descricao_snapshot ?? 'Linha indisponível'}</p></div>
          </div>
          <p className="text-sm font-medium">{record.quantidade_delta > 0 ? '+' : ''}{quantityFormat(record.quantidade_delta)} {record.unidade_snapshot}</p>
          <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{record.justificacao}</p>
          {state?.note && <p className="text-sm text-muted-foreground">Decisão: {state.note}</p>}
          {canSubmit && <Button size="sm" className="min-h-11" disabled={pending} onClick={() => actions.submitReconciliation.mutate(record.id)}><Send className="mr-2 h-4 w-4" />Submeter ao Fiscal</Button>}
          {canDecide && <div className="space-y-2">
            <Label htmlFor={`reconciliation-decision-${record.id}`}>Observação da decisão</Label>
            <Textarea id={`reconciliation-decision-${record.id}`} rows={2} value={decisionNotes[record.id] ?? ''} onChange={event => setDecisionNotes(current => ({ ...current, [record.id]: event.target.value }))} />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" className="min-h-11" disabled={pending} onClick={() => actions.decideReconciliation.mutate({ id: record.id, accepted: true, notes: decisionNotes[record.id] ?? '' })}><Check className="mr-2 h-4 w-4" />Aprovar sobreposição</Button>
              <Button size="sm" variant="outline" className="min-h-11" disabled={pending || !(decisionNotes[record.id] ?? '').trim()} onClick={() => actions.decideReconciliation.mutate({ id: record.id, accepted: false, notes: decisionNotes[record.id] ?? '' })}><X className="mr-2 h-4 w-4" />Rejeitar</Button>
            </div>
          </div>}
        </article>;
      })}
    </section>
  </div>;
}
