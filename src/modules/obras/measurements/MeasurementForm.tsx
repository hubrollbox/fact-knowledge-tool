import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Save } from 'lucide-react';
import { accumulatedMeasurements, hasActivePeriodDuplicate, isQuantitative, quantityFormat, dateFormat } from './calculations';
import { useMeasurementActions } from './useMeasurements';
import type { MeasurementData, ReferenceInput } from './useMeasurements';
import type { Measurement, Execution } from './calculations';

export function MeasurementForm({ data, workspaceId, obraId, kind, initialRecord, onClose }: { data: MeasurementData; workspaceId: string; obraId: string; kind: 'measurement' | 'execution'; initialRecord?: Measurement | Execution; onClose?: () => void }) {
  const initialLines = initialRecord ? (kind === 'measurement' ? data.measurementLines.filter(l => l.medicao_id === initialRecord.id).map(l => ({ id: l.linha_orcamento_id, quantity: l.quantidade_periodo })) : data.executionLines.filter(l => l.execucao_id === initialRecord.id).map(l => ({ id: l.linha_orcamento_id, quantity: l.quantidade_reportada }))) : [];
  const initialReferences: ReferenceInput[] = initialRecord && kind === 'measurement' ? data.references.filter(r => r.medicao_id === initialRecord.id).flatMap(r => r.visita_id ? [{ tipo: 'visita' as const, id: r.visita_id }] : r.ocorrencia_id ? [{ tipo: 'ocorrencia' as const, id: r.ocorrencia_id }] : r.acao_id ? [{ tipo: 'acao' as const, id: r.acao_id }] : r.documento_versao_id ? [{ tipo: 'documento_versao' as const, id: r.documento_versao_id }] : []) : [];
  const [open, setOpen] = useState(Boolean(initialRecord));
  const [versionId, setVersionId] = useState(initialRecord?.versao_contratual_id ?? '');
  const [start, setStart] = useState(initialRecord?.periodo_inicio ?? '');
  const [end, setEnd] = useState(initialRecord?.periodo_fim ?? '');
  const [date, setDate] = useState(initialRecord ? (kind === 'measurement' ? (initialRecord as Measurement).data_medicao : (initialRecord as Execution).data_execucao) : '');
  const [notes, setNotes] = useState(initialRecord?.observacao ?? '');
  const [quantities, setQuantities] = useState<Record<string, string>>(Object.fromEntries(initialLines.map(line => [line.id, String(line.quantity)])));
  const [references, setReferences] = useState<ReferenceInput[]>(initialReferences);
  const actions = useMeasurementActions(workspaceId, obraId);
  const versions = data.versions.filter(v => v.estado === 'aprovado');
  const version = versions.find(v => v.id === versionId);
  const lines = data.contractLines.filter(l => l.orcamento_versao_id === versionId);
  const previous = accumulatedMeasurements(data.measurements, data.measurementLines, versionId, start || undefined);
  const existing = kind === 'measurement' ? data.measurements : data.executions;
  const duplicate = hasActivePeriodDuplicate(existing, versionId, start, end, initialRecord?.id);
  const overlap = existing.some(m => m.id !== initialRecord?.id && m.versao_contratual_id === versionId && !['rejeitada','cancelada'].includes(m.estado) && start && end && m.periodo_inicio <= end && m.periodo_fim >= start);
  const referenceOptions: (ReferenceInput & { label: string })[] = [
    ...data.visits.map(v => ({ tipo: 'visita' as const, id: v.id, label: 'Diário / visita · ' + dateFormat(v.data_visita) })),
    ...data.occurrences.map(o => ({ tipo: 'ocorrencia' as const, id: o.id, label: 'Ocorrência · ' + o.descricao })),
    ...data.documents.map(d => ({ tipo: 'documento_versao' as const, id: d.id, label: d.nome_ficheiro + ' · v' + d.numero_versao })),
  ];
  const save = async () => {
    if (!version || duplicate) return;
    try {
      const input = { kind, version, start, end, date, notes, lines, quantities, references };
      if (initialRecord) await actions.update.mutateAsync({ ...input, id: initialRecord.id });
      else await actions.create.mutateAsync(input);
      setOpen(false); onClose?.();
      if (!initialRecord) { setVersionId(''); setStart(''); setEnd(''); setDate(''); setNotes(''); setQuantities({}); setReferences([]); }
    } catch { /* The mutation displays a sanitised error and preserves the form. */ }
  };
  return <>
    {!initialRecord && <Button className="min-h-11" onClick={() => setOpen(true)} disabled={!versions.length}><Plus className="mr-2 h-4 w-4" />{kind === 'measurement' ? 'Nova medição' : 'Registar execução'}</Button>}
    <Dialog open={open} onOpenChange={value => { if (!actions.create.isPending && !actions.update.isPending) { setOpen(value); if (!value) onClose?.(); } }}>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b p-5"><DialogTitle>{kind === 'measurement' ? 'Nova medição física' : 'Execução reportada'}</DialogTitle></DialogHeader>
        <div className="space-y-5 overflow-y-auto p-5">
          <div className="space-y-2"><Label htmlFor="measurement-version">Versão contratual aprovada</Label><Select value={versionId} disabled={Boolean(initialRecord)} onValueChange={id => { setVersionId(id); setQuantities({}); }}><SelectTrigger id="measurement-version"><SelectValue placeholder="Seleccionar orçamento e versão" /></SelectTrigger><SelectContent>{versions.map(v => <SelectItem key={v.id} value={v.id}>{v.titulo} · v{v.numero_versao}</SelectItem>)}</SelectContent></Select></div>
          <div className="grid gap-3 sm:grid-cols-3">{[['Início do período', start, setStart], ['Fim do período', end, setEnd], [kind === 'measurement' ? 'Data da medição' : 'Data da execução', date, setDate]].map(([label, value, setter], index) => <div className="space-y-2" key={index}><Label htmlFor={'measurement-date-' + index}>{String(label)}</Label><Input id={'measurement-date-' + index} className="min-h-11" type="date" value={String(value)} onChange={e => { if (typeof setter === 'function') setter(e.target.value); }} /></div>)}</div>
          {duplicate && <p role="alert" className="text-sm text-destructive">Já existe um registo para esta versão e este período exacto.</p>}
          {overlap && !duplicate && <p role="status" className="text-sm text-muted-foreground">Há períodos sobrepostos. Verifique que as quantidades não são repetidas; o acumulado anterior exclui períodos sobrepostos.</p>}
          {lines.map(line => <div key={line.id} className="space-y-3 border-b pb-4">
            <div className="text-sm font-medium">{line.referencia && line.referencia + ' · '}{line.descricao}</div>
            {isQuantitative(line) ? <>
              <div className="text-xs text-muted-foreground">Contrato: {quantityFormat(line.quantidade ?? 0)} {line.unidade}{kind === 'measurement' && <> · Medido anteriormente (aprovado): {quantityFormat(previous.get(line.id) ?? 0)} {line.unidade}</>}</div>
              <div className="space-y-2"><Label htmlFor={'quantity-' + line.id}>Quantidade {kind === 'measurement' ? 'medida' : 'executada'} no período ({line.unidade})</Label><Input id={'quantity-' + line.id} className="min-h-11" inputMode="decimal" value={quantities[line.id] ?? ''} onChange={e => setQuantities(q => ({ ...q, [line.id]: e.target.value }))} placeholder="—" /></div>
            </> : <p className="text-xs text-muted-foreground">Verba global · não elegível para medição ou execução quantitativa neste MVP.</p>}
          </div>)}
          <div className="space-y-2"><Label htmlFor="measurement-notes">Observações</Label><Textarea id="measurement-notes" value={notes} onChange={e => setNotes(e.target.value)} /></div>
          {kind === 'measurement' && referenceOptions.length > 0 && <fieldset className="space-y-3"><legend className="mb-2 text-sm font-medium">Evidências associadas (opcional)</legend>{referenceOptions.map(r => <label key={r.id} className="flex min-h-11 items-start gap-3 text-sm"><Checkbox className="mt-1" checked={references.some(ref => ref.id === r.id)} onCheckedChange={checked => setReferences(current => checked === true ? [...current, { tipo: r.tipo, id: r.id }] : current.filter(ref => ref.id !== r.id))} /><span className="min-w-0 break-words">{r.label}</span></label>)}</fieldset>}
        </div>
        <DialogFooter className="border-t bg-background p-4"><Button variant="outline" className="min-h-11" disabled={actions.create.isPending || actions.update.isPending} onClick={() => { setOpen(false); onClose?.(); }}>Cancelar</Button><Button className="min-h-11" disabled={!version || duplicate || actions.create.isPending || actions.update.isPending} onClick={() => void save()}><Save className="mr-2 h-4 w-4" />{actions.create.isPending || actions.update.isPending ? 'A guardar…' : initialRecord ? 'Guardar alterações' : 'Guardar rascunho'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}