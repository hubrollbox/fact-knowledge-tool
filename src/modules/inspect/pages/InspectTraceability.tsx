import { PageHeader } from '@/modules/experience/components/PageHeader';
import { useAuth } from '@/contexts/AuthContext';
import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { inspectDb } from '../types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { ArrowLeft, Download, FileSearch, Loader2, Search, Printer } from 'lucide-react';

// The generated Supabase types do not yet include the Inspect schema.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = inspectDb as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

function lotEventLabel(type: string) {
  const labels: Record<string, string> = {
    created: 'Criação do lote',
    status_changed: 'Alteração de estado',
    receipt_linked: 'Ligação à recepção',
    transformation_recorded: 'Transformação registada',
    transformation_input_linked: 'Lote utilizado numa transformação',
    package_opened: 'Abertura de embalagem',
    used: 'Utilização / consumo',
    returned: 'Devolução ao fornecedor',
    discarded: 'Eliminação / desperdício',
  };
  return labels[type] ?? type;
}

function csvCell(value: unknown) {
  const text = value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value);
  // Prefix formula-leading values (including those preceded by whitespace/control chars)
  // so spreadsheet applications treat exported user-controlled content as text.
  // eslint-disable-next-line no-control-regex
  const safe = /^[\\s\\u0000-\\u001F]*[=+@-]/.test(text) ? `'${text}` : text;
  return '"' + safe.replace(/"/g, '""') + '"';
}

function downloadCsv(filename: string, rows: unknown[][]) {
  const csv = rows.map(row => row.map(csvCell).join(';')).join('\r\n');
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function TraceabilityWorkspace() {
  const { workspace, activeModules } = useModuloActivo();
  const { user } = useAuth();
  const [establishmentId, setEstablishmentId] = useState('');
  const [lotCode, setLotCode] = useState('');
  const [submittedCode, setSubmittedCode] = useState('');
  const [selectedLotId, setSelectedLotId] = useState('');
  const [operationType, setOperationType] = useState('used');
  const [operationReason, setOperationReason] = useState('');
  const [operationQuantity, setOperationQuantity] = useState('');
  const [operationUnit, setOperationUnit] = useState('');
  const [operationReference, setOperationReference] = useState('');
  const [operationBusy, setOperationBusy] = useState(false);
  const queryClient = useQueryClient();

  const establishmentsQuery = useQuery({
    queryKey: ['inspect-traceability-establishments', workspace?.id],
    enabled: activeModules.includes('inspect') && !!workspace?.id,
    queryFn: async () => {
      const { data: organisation, error: organisationError } = await db.from('inspect_organisations')
        .select('id').eq('workspace_id', workspace!.id).maybeSingle();
      if (organisationError) throw organisationError;
      if (!organisation) return [] as Row[];
      const { data, error } = await db.from('inspect_establishments')
        .select('id,display_name,locality,status')
        .eq('inspect_organisation_id', organisation.id)
        .eq('status', 'active').order('display_name');
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  const lotQuery = useQuery({
    queryKey: ['inspect-traceability-lot', establishmentId, submittedCode],
    enabled: !!establishmentId && submittedCode.length > 0 && activeModules.includes('inspect'),
    queryFn: async () => {
      const { data, error } = await db.from('inspect_lots')
        .select('id,internal_lot_code')
        .eq('establishment_id', establishmentId)
        .eq('internal_lot_code', submittedCode)
        .limit(2);
      if (error) throw error;
      if (!data?.length) throw new Error('Não foi encontrado um lote com esse código neste estabelecimento, ou não tens acesso ao registo.');
      if (data.length > 1) throw new Error('O código não identifica um lote único.');
      return data[0] as Row;
    },
  });

  const traceQuery = useQuery({
    queryKey: ['inspect-traceability-result', selectedLotId],
    enabled: !!selectedLotId && activeModules.includes('inspect'),
    queryFn: async () => {
      const { data, error } = await db.rpc('inspect_get_lot_traceability', { _lot_id: selectedLotId });
      if (error) throw error;
      return data as Row;
    },
  });

  const capabilitiesQuery = useQuery({
    queryKey: ['inspect-lot-capabilities', user?.id, selectedLotId],
    enabled: !!selectedLotId && activeModules.includes('inspect'),
    queryFn: async () => {
      const { data, error } = await db.rpc('inspect_get_lot_capabilities', { _lot_id: selectedLotId });
      if (error) throw error;
      return data as Row;
    },
  });


  const establishments = establishmentsQuery.data ?? [];
  const result = traceQuery.data;
  const root = result?.root_lot as Row | undefined;
  const relatedLots = (result?.related_lots ?? []) as Row[];
  const events = (result?.events ?? []) as Row[];
  const receipts = (result?.receipts ?? []) as Row[];
  const transformations = (result?.transformations ?? []) as Row[];
  const capabilities = capabilitiesQuery.data as Row | undefined;
  const canRecordUsed = capabilities?.can_record_used === true;
  const canRecordReturned = capabilities?.can_record_returned === true;
  const canRecordDiscarded = capabilities?.can_record_discarded === true;
  const canRecordSelectedOperation =
    (operationType === 'used' && canRecordUsed)
    || (operationType === 'returned' && canRecordReturned)
    || (operationType === 'discarded' && canRecordDiscarded);

  const timeline = useMemo(() => {
    const rows: Row[] = [];
    for (const item of events) {
      for (const event of (item.event ?? []) as Row[]) {
        rows.push({ ...event, lot_code: item.lot_code, lot_id: item.lot_id });
      }
    }
    return rows.sort((a, b) => String(a.occurred_at).localeCompare(String(b.occurred_at)));
  }, [events]);

  const search = (event: FormEvent) => {
    event.preventDefault();
    setSelectedLotId('');
    setOperationType('used');
    setSubmittedCode(lotCode.trim());
  };

  const recordOperation = (event: FormEvent) => {
    event.preventDefault();
    if (!root || !selectedLotId || !operationReason.trim()) return;
    if ((operationQuantity.trim() === '') !== (operationUnit.trim() === '')) return;
    void (async () => {
      setOperationBusy(true);
      try {
        const { error } = await db.rpc('inspect_record_lot_operation', {
          _lot_id: selectedLotId,
          _event_type: operationType,
          _reason: operationReason.trim(),
          _quantity: operationQuantity.trim() ? Number(operationQuantity) : null,
          _unit_code: operationUnit.trim() || null,
          _reference: operationReference.trim() || null,
        });
        if (error) throw error;
        setOperationReason('');
        setOperationQuantity('');
        setOperationUnit('');
        setOperationReference('');
        await queryClient.invalidateQueries({ queryKey: ['inspect-traceability-result', selectedLotId] });
        toast({ title: 'Operação registada', description: 'O evento foi acrescentado ao histórico imutável do lote.' });
      } catch (error) {
        toast({ title: 'Não foi possível registar a operação', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
      } finally {
        setOperationBusy(false);
      }
    })();
  };

  const exportHistory = () => {
    if (!root) return;
    const rows: unknown[][] = [
      ['Tipo', 'Data/hora', 'Código do lote', 'Identificador', 'Detalhes'],
      ['Lote pesquisado', root.created_at, root.internal_lot_code, root.id, root.product_name],
      ...relatedLots.map(lot => ['Lote relacionado', lot.created_at, lot.internal_lot_code, lot.id, lot.product_name]),
      ...receipts.map(item => ['Recepção', item.receipt?.received_at, item.lot_code, item.receipt?.receipt_id, item.receipt]),
      ...transformations.map(item => ['Transformação', item.performed_at, '', item.id, item]),
      ...timeline.map(item => ['Evento', item.occurred_at, item.lot_code, item.id, item]),
    ];
    downloadCsv('fkt-inspect-rastreabilidade-' + root.internal_lot_code.replace(/[^a-zA-Z0-9_-]/g, '_') + '.csv', rows);
  };

  if (!activeModules.includes('inspect')) return <div className="mx-auto max-w-3xl p-8"><h1 className="text-xl font-semibold">Rastreabilidade alimentar</h1><p className="mt-2 text-sm text-muted-foreground">Esta área só está disponível quando o módulo Inspect está activo no workspace.</p><Button asChild className="mt-4" variant="outline"><Link to="/modulos">Ver módulos</Link></Button></div>;

  return (
    <div className="w-full space-y-6">
      <div className="space-y-2">
        <Button variant="ghost" size="sm" asChild><Link to="/inspect"><ArrowLeft className="mr-2 h-4 w-4" />Voltar à carteira</Link></Button>
        <p className="text-sm font-medium text-muted-foreground">FKT Inspect</p>
        <PageHeader title="Rastreabilidade de lotes" description={<>Consulta a origem, as transformações e o histórico de um lote dentro do estabelecimento autorizado.</>} />
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><FileSearch className="h-5 w-5" />Pesquisar lote</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={search} className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <div className="space-y-2">
              <Label>Estabelecimento</Label>
              <Select value={establishmentId} onValueChange={value => { setEstablishmentId(value); setSubmittedCode(''); setSelectedLotId(''); }}>
                <SelectTrigger><SelectValue placeholder="Seleccionar estabelecimento" /></SelectTrigger>
                <SelectContent>{establishments.map(item => <SelectItem key={item.id} value={item.id}>{item.display_name}{item.locality ? ' · ' + item.locality : ''}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="inspect-lot-code">Código interno do lote</Label>
              <Input id="inspect-lot-code" value={lotCode} onChange={event => setLotCode(event.target.value)} placeholder="Ex.: LOTE-2026-001" required maxLength={100} />
            </div>
            <div className="flex items-end"><Button type="submit" disabled={!establishmentId || !lotCode.trim() || lotQuery.isFetching || traceQuery.isFetching}><Search className="mr-2 h-4 w-4" />Pesquisar</Button></div>
          </form>
          {establishmentsQuery.isLoading && <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />A carregar estabelecimentos…</p>}
          {establishmentsQuery.isError && <p role="alert" className="mt-3 text-sm text-destructive">Não foi possível carregar os estabelecimentos. Confirma a tua membership Inspect.</p>}
          {lotQuery.isError && submittedCode && <p role="alert" className="mt-3 text-sm text-destructive">{(lotQuery.error as Error).message}</p>}
          {lotQuery.data && submittedCode && !selectedLotId && <div className="mt-3 flex items-center justify-between gap-3 rounded-md border p-3"><div><p className="font-medium">Lote encontrado: {lotQuery.data.internal_lot_code}</p><p className="text-xs text-muted-foreground">Confirmação necessária para abrir o histórico.</p></div><Button size="sm" onClick={() => setSelectedLotId(lotQuery.data.id)}>Abrir histórico</Button></div>}
        </CardContent>
      </Card>

      {traceQuery.isLoading && <div className="flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />A consultar a linhagem do lote…</div>}
      {traceQuery.isError && <Card><CardContent className="p-5 text-sm text-destructive">{(traceQuery.error as Error).message}</CardContent></Card>}

      {root && (
        <>
          <Card>
            <CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle>{root.internal_lot_code}</CardTitle><p className="mt-1 text-sm text-muted-foreground">{root.product_name}</p></div><Badge variant={root.status === 'active' ? 'default' : 'secondary'}>{root.status}</Badge></div></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div><p className="text-xs text-muted-foreground">Origem</p><p className="font-medium">{root.origin_type}</p></div>
              <div><p className="text-xs text-muted-foreground">Fornecedor</p><p className="font-medium">{root.supplier_name ?? 'Produção interna / transformação'}</p></div>
              <div><p className="text-xs text-muted-foreground">Lote do fornecedor</p><p className="font-medium">{root.supplier_lot_code ?? '—'}</p></div>
              <div><p className="text-xs text-muted-foreground">Validade</p><p className="font-medium">{root.expiry_date ? new Date(root.expiry_date).toLocaleDateString('pt-PT') : 'Não indicada'}</p></div>
              <div><p className="text-xs text-muted-foreground">Recebido em</p><p className="font-medium">{root.received_on ? new Date(root.received_on).toLocaleDateString('pt-PT') : '—'}</p></div>
              <div><p className="text-xs text-muted-foreground">Preparado em</p><p className="font-medium">{root.prepared_at ? new Date(root.prepared_at).toLocaleString('pt-PT') : '—'}</p></div>
              <div><p className="text-xs text-muted-foreground">Quantidade registada</p><p className="font-medium">{root.quantity ?? '—'} {root.unit_code ?? ''}</p></div>
              <div><p className="text-xs text-muted-foreground">Lotes relacionados</p><p className="font-medium">{result.related_lot_count}</p></div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2 print:hidden">
            <Button onClick={exportHistory} variant="outline"><Download className="mr-2 h-4 w-4" />Exportar CSV</Button>
            <Button onClick={() => window.print()} variant="outline"><Printer className="mr-2 h-4 w-4" />Imprimir / guardar PDF</Button>
          </div>

          <Card><CardHeader><CardTitle>Lotes relacionados</CardTitle></CardHeader><CardContent className="divide-y">
            {relatedLots.length === 0 && <p className="text-sm text-muted-foreground">Não existem lotes relacionados registados.</p>}
            {relatedLots.map(lot => <div key={lot.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{lot.internal_lot_code} · {lot.product_name}</p><p className="text-xs text-muted-foreground">{lot.origin_type} · {lot.supplier_name ?? 'Sem fornecedor'} · {lot.expiry_date ? 'Validade ' + new Date(lot.expiry_date).toLocaleDateString('pt-PT') : 'Sem validade registada'}</p></div><Badge variant="outline">{lot.status}</Badge></div>)}
          </CardContent></Card>

          <Card><CardHeader><CardTitle>Recepções associadas</CardTitle></CardHeader><CardContent className="divide-y">
            {receipts.length === 0 && <p className="text-sm text-muted-foreground">Não foi encontrada uma recepção associada aos lotes desta linhagem.</p>}
            {receipts.map((item, index) => <div key={item.receipt?.receipt_item_id ?? index} className="py-3"><p className="font-medium">{item.receipt?.supplier_name ?? 'Fornecedor'} · {item.lot_code}</p><p className="text-sm text-muted-foreground">{item.receipt?.delivery_reference ?? 'Sem referência'} · {item.receipt?.received_at ? new Date(item.receipt.received_at).toLocaleString('pt-PT') : 'Data não indicada'} · {item.receipt?.item_status ?? 'Estado não indicado'}</p><p className="text-xs text-muted-foreground">{item.receipt?.quantity ?? '—'} {item.receipt?.unit_code ?? ''} · Temperatura: {item.receipt?.temperature_value ?? 'não registada'} {item.receipt?.temperature_unit ?? ''}</p></div>)}
          </CardContent></Card>

          <Card><CardHeader><CardTitle>Transformações</CardTitle></CardHeader><CardContent className="divide-y">
            {transformations.length === 0 && <p className="text-sm text-muted-foreground">Não existem transformações registadas.</p>}
            {transformations.map(item => <div key={item.id} className="space-y-2 py-3"><p className="font-medium">{item.description}</p><p className="text-xs text-muted-foreground">{new Date(item.performed_at).toLocaleString('pt-PT')} · {item.procedure_reference ?? 'Sem referência de procedimento'} {item.procedure_version ? '· v' + item.procedure_version : ''}</p><p className="text-sm">Entradas: {(item.inputs ?? []).map((input: Row) => input.lot_code + ' (' + (input.quantity ?? '—') + ' ' + (input.unit_code ?? '') + ')').join('; ')}</p></div>)}
          </CardContent></Card>

          {root.status === 'active' && capabilitiesQuery.isLoading && (
            <p className="text-sm text-muted-foreground">A confirmar as permissões para operações deste lote…</p>
          )}
          {root.status === 'active' && capabilitiesQuery.isError && (
            <p role="alert" className="text-sm text-destructive">Não foi possível confirmar as permissões. As operações de escrita ficam indisponíveis.</p>
          )}
          {root.status === 'active' && capabilities && (canRecordUsed || canRecordReturned || canRecordDiscarded) && (
            <Card>
              <CardHeader><CardTitle>Registar operação</CardTitle><p className="text-sm text-muted-foreground">Acrescenta um registo ao histórico. Não altera quantidades, saldos ou estado do lote.</p></CardHeader>
              <CardContent>
                <form onSubmit={recordOperation} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Tipo de operação</Label>
                    <Select value={operationType} onValueChange={setOperationType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {canRecordUsed && <SelectItem value="used">Utilização / consumo</SelectItem>}
                        {canRecordReturned && <SelectItem value="returned">Devolução ao fornecedor</SelectItem>}
                        {canRecordDiscarded && <SelectItem value="discarded">Eliminação / desperdício</SelectItem>}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="inspect-lot-operation-reason">Motivo / descrição</Label>
                    <Textarea id="inspect-lot-operation-reason" value={operationReason} onChange={event => setOperationReason(event.target.value)} minLength={3} maxLength={2000} required placeholder="Descreva a operação e o contexto relevante." />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-2"><Label htmlFor="inspect-lot-operation-quantity">Quantidade (opcional)</Label><Input id="inspect-lot-operation-quantity" type="number" min="0.001" step="0.001" value={operationQuantity} onChange={event => setOperationQuantity(event.target.value)} /></div>
                    <div className="space-y-2"><Label htmlFor="inspect-lot-operation-unit">Unidade (com quantidade)</Label><Input id="inspect-lot-operation-unit" value={operationUnit} onChange={event => setOperationUnit(event.target.value)} maxLength={20} placeholder="kg, un, l…" /></div>
                    <div className="space-y-2"><Label htmlFor="inspect-lot-operation-reference">Referência (opcional)</Label><Input id="inspect-lot-operation-reference" value={operationReference} onChange={event => setOperationReference(event.target.value)} maxLength={200} placeholder="Documento / registo" /></div>
                  </div>
                  <Button type="submit" disabled={!canRecordSelectedOperation || operationBusy || operationReason.trim().length < 3 || ((operationQuantity.trim() === '') !== (operationUnit.trim() === '')) || (operationQuantity.trim() !== '' && Number(operationQuantity) <= 0)}>
                    {operationBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Registar no histórico
                  </Button>
                  <p className="text-xs text-muted-foreground">As operações disponíveis dependem do perfil e da origem do lote. A autorização final é sempre validada no servidor.</p>
                </form>
              </CardContent>
            </Card>
          )}

          <Card><CardHeader><CardTitle>Histórico de eventos</CardTitle></CardHeader><CardContent className="divide-y">
            {timeline.length === 0 && <p className="text-sm text-muted-foreground">Não existem eventos associados aos lotes desta linhagem.</p>}
            {timeline.map((item, index) => {
              const payload = (item.payload ?? {}) as Row;
              return (
                <div key={item.id ?? index} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{lotEventLabel(item.type)} · {item.lot_code}</p>
                    <p className="text-xs text-muted-foreground">{item.occurred_at ? new Date(item.occurred_at).toLocaleString('pt-PT') : 'Data não indicada'}</p>
                  </div>
                  {item.type === 'package_opened' ? (
                    <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                      <div><dt className="text-xs text-muted-foreground">Data de abertura</dt><dd>{payload.opened_at ? new Date(payload.opened_at).toLocaleString('pt-PT') : 'Não indicada'}</dd></div>
                      <div><dt className="text-xs text-muted-foreground">Quantidade aberta</dt><dd>{payload.opened_quantity ?? '—'} {payload.unit_code ?? ''}</dd></div>
                      <div><dt className="text-xs text-muted-foreground">Data de utilização indicada</dt><dd>{payload.use_by_date ? new Date(payload.use_by_date + 'T00:00:00').toLocaleDateString('pt-PT') : 'Não indicada'}</dd></div>
                      <div><dt className="text-xs text-muted-foreground">Origem da indicação</dt><dd>{payload.basis_type === 'manufacturer_label' ? 'Rótulo do fabricante' : payload.basis_type === 'validated_procedure' ? 'Procedimento validado' : payload.basis_type === 'other_document' ? 'Outro documento' : payload.basis_type ?? 'Não indicada'}</dd></div>
                      <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Referência documental</dt><dd className="break-words">{payload.basis_reference ?? 'Não indicada'}</dd></div>
                      {payload.notes && <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Observações</dt><dd className="break-words">{payload.notes}</dd></div>}
                    </dl>
                  ) : (
                    <pre className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">{JSON.stringify(payload, null, 2)}</pre>
                  )}
                </div>
              );
            })}
          </CardContent></Card>
        </>
      )}
    </div>
  );
}

export default function InspectTraceability() {
  return <ProtectedRoute><AppLayout><TraceabilityWorkspace /></AppLayout></ProtectedRoute>;
}
