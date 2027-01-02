import { PageHeader } from '@/modules/experience/components/PageHeader';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useAuth } from '@/contexts/AuthContext';
import { inspectDb } from '../types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { ArrowLeft, Loader2, Plus, Trash2, GitBranch } from 'lucide-react';

// The generated Supabase types do not yet include the Inspect schema.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = inspectDb as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
type InputLot = { rowId: number; lotId: string; quantity: string; unitCode: string };

function localDateTimeValue() {
  const date = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
  return date.toISOString().slice(0, 16);
}

function LotTransformationWorkspace() {
  const { workspace, activeModules } = useModuloActivo();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [establishmentId, setEstablishmentId] = useState('');
  const [outputCode, setOutputCode] = useState('');
  const [outputProductId, setOutputProductId] = useState('');
  const [performedAt, setPerformedAt] = useState(localDateTimeValue());
  const [description, setDescription] = useState('');
  const [procedureReference, setProcedureReference] = useState('');
  const [procedureVersion, setProcedureVersion] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [outputQuantity, setOutputQuantity] = useState('');
  const [outputUnit, setOutputUnit] = useState('kg');
  const [inputs, setInputs] = useState<InputLot[]>([{ rowId: 1, lotId: '', quantity: '', unitCode: 'kg' }]);
  const [nextRowId, setNextRowId] = useState(2);
  const [busy, setBusy] = useState(false);
  const [createdLot, setCreatedLot] = useState<Row | null>(null);

  const organisationQuery = useQuery({
    queryKey: ['inspect-transformation-organisation', workspace?.id],
    enabled: activeModules.includes('inspect') && !!workspace?.id,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_organisations').select('id')
        .eq('workspace_id', workspace!.id).maybeSingle();
      if (error) throw error;
      return data as Row | null;
    },
  });
  const organisationId = organisationQuery.data?.id;

  const establishmentsQuery = useQuery({
    queryKey: ['inspect-transformation-establishments', organisationId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_establishments')
        .select('id,display_name,locality').eq('inspect_organisation_id', organisationId)
        .eq('status', 'active').order('display_name');
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  const membershipQuery = useQuery({
    queryKey: ['inspect-transformation-membership', establishmentId, user?.id],
    enabled: !!establishmentId && !!user?.id,
    queryFn: async () => {
      const now = new Date().toISOString();
      const { data, error } = await db.from('inspect_establishment_memberships')
        .select('role,status,valid_from,valid_until')
        .eq('establishment_id', establishmentId).eq('user_id', user!.id)
        .eq('status', 'active').lte('valid_from', now).or('valid_until.is.null,valid_until.gt.' + now);
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });
  const canTransform = (membershipQuery.data ?? []).some(row =>
    row.role === 'manager' || row.role === 'haccp_responsible'
  );

  const lotsQuery = useQuery({
    queryKey: ['inspect-transformation-lots', establishmentId],
    enabled: !!establishmentId && canTransform,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_lots')
        .select('id,internal_lot_code,food_product_id,quantity,unit_code,expiry_date,origin_type,status,inspect_food_products(name)')
        .eq('establishment_id', establishmentId).eq('status', 'active')
        .order('internal_lot_code');
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });
  const productsQuery = useQuery({
    queryKey: ['inspect-transformation-products', establishmentId],
    enabled: !!establishmentId && canTransform,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_food_products')
        .select('id,name,product_code').eq('establishment_id', establishmentId)
        .eq('status', 'active').order('name');
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  const lots = lotsQuery.data ?? [];
  const products = productsQuery.data ?? [];
  const selectedIds = inputs.map(item => item.lotId).filter(Boolean);
  const validInputs = inputs.length > 0 && inputs.every(item =>
    !!item.lotId && (item.quantity.trim() === '' || (Number(item.quantity) > 0 && !!item.unitCode))
  ) && new Set(selectedIds).size === selectedIds.length;

  const addInput = () => {
    setInputs(current => [...current, { rowId: nextRowId, lotId: '', quantity: '', unitCode: 'kg' }]);
    setNextRowId(current => current + 1);
  };
  const updateInput = (rowId: number, patch: Partial<InputLot>) => {
    setInputs(current => current.map(item => item.rowId === rowId ? { ...item, ...patch } : item));
  };
  const removeInput = (rowId: number) => setInputs(current => current.filter(item => item.rowId !== rowId));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!organisationId || !establishmentId || !canTransform || !outputProductId || !outputCode.trim() || !description.trim() || !validInputs) return;
    void (async () => {
      setBusy(true);
      setCreatedLot(null);
      try {
        const payload = inputs.map(item => ({
          lot_id: item.lotId,
          quantity: item.quantity.trim() ? Number(item.quantity) : null,
          unit_code: item.quantity.trim() ? item.unitCode : null,
        }));
        const { data, error } = await db.rpc('inspect_record_lot_transformation', {
          _output_internal_lot_code: outputCode.trim(),
          _output_food_product_id: outputProductId,
          _performed_at: new Date(performedAt).toISOString(),
          _description: description.trim(),
          _inputs: payload,
          _output_expiry_date: expiryDate || null,
          _output_quantity: outputQuantity.trim() ? Number(outputQuantity) : null,
          _output_unit_code: outputQuantity.trim() ? outputUnit : null,
          _procedure_reference: procedureReference.trim() || null,
          _procedure_version: procedureVersion.trim() || null,
        });
        if (error) throw error;
        const product = products.find(item => item.id === outputProductId);
        setCreatedLot({ id: data, internal_lot_code: outputCode.trim(), product_name: product?.name || 'Produto' });
        setOutputCode(''); setDescription(''); setProcedureReference(''); setProcedureVersion('');
        setExpiryDate(''); setOutputQuantity(''); setInputs([{ rowId: nextRowId, lotId: '', quantity: '', unitCode: 'kg' }]);
        setNextRowId(value => value + 1);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['inspect-transformation-lots', establishmentId] }),
          queryClient.invalidateQueries({ queryKey: ['inspect-traceability-lot'] }),
        ]);
        toast({ title: 'Transformação registada', description: 'O novo lote ficou ligado aos lotes de entrada.' });
      } catch (error) {
        toast({ title: 'Não foi possível registar a transformação', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
      } finally {
        setBusy(false);
      }
    })();
  };

  if (!activeModules.includes('inspect')) return <div className="mx-auto max-w-3xl p-8"><h1 className="text-xl font-semibold">Transformação de lotes</h1><p className="mt-2 text-sm text-muted-foreground">Esta área só está disponível quando o módulo Inspect está activo no workspace.</p><Button asChild className="mt-4" variant="outline"><Link to="/aplicacoes">Ver módulos</Link></Button></div>;

  return (
    <div className="w-full space-y-6">
      <div className="space-y-2">
        <Button variant="ghost" size="sm" asChild><Link to="/inspect/rastreabilidade"><ArrowLeft className="mr-2 h-4 w-4" />Voltar à rastreabilidade</Link></Button>
        <p className="text-sm font-medium text-muted-foreground">FKT Inspect</p>
        <PageHeader title="Preparação e transformação de lotes" description={<>Regista um lote interno resultante de preparação ou transformação e conserva a ligação aos lotes de origem. Não gere stock nem calcula prazos de conservação.</>} />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">Estabelecimento</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <Label>Seleccionar estabelecimento</Label>
          <Select value={establishmentId} onValueChange={value => { setEstablishmentId(value); setCreatedLot(null); setOutputProductId(''); setInputs([{ rowId: 1, lotId: '', quantity: '', unitCode: 'kg' }]); }}>
            <SelectTrigger><SelectValue placeholder="Escolher estabelecimento" /></SelectTrigger>
            <SelectContent>{(establishmentsQuery.data ?? []).map(item => <SelectItem key={item.id} value={item.id}>{item.display_name}{item.locality ? ' · ' + item.locality : ''}</SelectItem>)}</SelectContent>
          </Select>
          {establishmentsQuery.isLoading && <p className="text-sm text-muted-foreground">A carregar estabelecimentos…</p>}
          {establishmentsQuery.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os estabelecimentos.</p>}
          {membershipQuery.isLoading && establishmentId && <p className="text-sm text-muted-foreground">A verificar permissões…</p>}
          {membershipQuery.isError && <p role="alert" className="text-sm text-destructive">Não foi possível verificar as permissões deste estabelecimento.</p>}
          {establishmentId && !membershipQuery.isLoading && !membershipQuery.isError && !canTransform && <p className="text-sm text-muted-foreground">É necessário o perfil de gestor ou responsável HACCP para registar transformações.</p>}
        </CardContent>
      </Card>

      {establishmentId && canTransform && (
        <>
          <Card><CardHeader><CardTitle className="text-lg">Novo lote interno</CardTitle></CardHeader><CardContent>
            <form onSubmit={submit} className="space-y-5">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="inspect-transform-code">Código interno do novo lote</Label><Input id="inspect-transform-code" value={outputCode} onChange={e => setOutputCode(e.target.value)} minLength={1} maxLength={100} required /></div>
                <div className="space-y-2"><Label>Produto resultante</Label><Select value={outputProductId} onValueChange={setOutputProductId}><SelectTrigger><SelectValue placeholder="Seleccionar produto" /></SelectTrigger><SelectContent>{products.map(item => <SelectItem key={item.id} value={item.id}>{item.name}{item.product_code ? ' · ' + item.product_code : ''}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label htmlFor="inspect-transform-date">Data/hora da preparação</Label><Input id="inspect-transform-date" type="datetime-local" value={performedAt} onChange={e => setPerformedAt(e.target.value)} required /></div>
                <div className="space-y-2"><Label htmlFor="inspect-transform-expiry">Validade (opcional)</Label><Input id="inspect-transform-expiry" type="date" value={expiryDate} onChange={e => setExpiryDate(e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="inspect-transform-quantity">Quantidade de saída (opcional)</Label><Input id="inspect-transform-quantity" type="number" min="0.001" step="0.001" value={outputQuantity} onChange={e => setOutputQuantity(e.target.value)} /></div>
                <div className="space-y-2"><Label>Unidade de saída</Label><Select value={outputUnit} onValueChange={setOutputUnit}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="kg">kg</SelectItem><SelectItem value="g">g</SelectItem><SelectItem value="l">l</SelectItem><SelectItem value="ml">ml</SelectItem><SelectItem value="un">unidade</SelectItem></SelectContent></Select></div>
              </div>

              <div className="space-y-2"><Label htmlFor="inspect-transform-description">Descrição da preparação/transformação</Label><Textarea id="inspect-transform-description" value={description} onChange={e => setDescription(e.target.value)} minLength={3} maxLength={2000} required placeholder="Descreva o processo efectuado, sem presumir procedimentos ou prazos não validados." /></div>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="inspect-transform-procedure">Procedimento de referência (opcional)</Label><Input id="inspect-transform-procedure" value={procedureReference} onChange={e => setProcedureReference(e.target.value)} maxLength={200} /></div>
                <div className="space-y-2"><Label htmlFor="inspect-transform-version">Versão do procedimento (opcional)</Label><Input id="inspect-transform-version" value={procedureVersion} onChange={e => setProcedureVersion(e.target.value)} maxLength={80} /></div>
              </div>

              <div className="space-y-3 rounded-md border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-medium">Lotes de origem</h3><p className="text-xs text-muted-foreground">Seleccione um ou mais lotes activos do mesmo estabelecimento.</p></div><Button type="button" variant="outline" size="sm" onClick={addInput}><Plus className="mr-2 h-4 w-4" />Adicionar origem</Button></div>
                {inputs.map((item, index) => {
                  const usedByOtherRows = inputs.filter(row => row.rowId !== item.rowId).map(row => row.lotId);
                  return <div key={item.rowId} className="grid gap-2 rounded-md bg-muted/30 p-3 md:grid-cols-[1.4fr_0.8fr_0.8fr_auto]">
                    <div className="space-y-1"><Label>Lote de origem {index + 1}</Label><Select value={item.lotId} onValueChange={value => updateInput(item.rowId, { lotId: value })}><SelectTrigger><SelectValue placeholder="Seleccionar lote" /></SelectTrigger><SelectContent>{lots.filter(lot => !usedByOtherRows.includes(lot.id)).map(lot => <SelectItem key={lot.id} value={lot.id}>{lot.internal_lot_code} · {lot.inspect_food_products?.name || 'Produto'}{lot.expiry_date ? ' · Val. ' + lot.expiry_date : ''}</SelectItem>)}</SelectContent></Select></div>
                    <div className="space-y-1"><Label>Quantidade usada (opcional)</Label><Input type="number" min="0.001" step="0.001" value={item.quantity} onChange={e => updateInput(item.rowId, { quantity: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Unidade</Label><Select value={item.unitCode} onValueChange={value => updateInput(item.rowId, { unitCode: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="kg">kg</SelectItem><SelectItem value="g">g</SelectItem><SelectItem value="l">l</SelectItem><SelectItem value="ml">ml</SelectItem><SelectItem value="un">unidade</SelectItem></SelectContent></Select></div>
                    <div className="flex items-end"><Button type="button" variant="ghost" size="icon" aria-label="Remover lote de origem" disabled={inputs.length === 1} onClick={() => removeInput(item.rowId)}><Trash2 className="h-4 w-4" /></Button></div>
                  </div>;
                })}
                {lotsQuery.isLoading && <p className="text-sm text-muted-foreground">A carregar lotes activos…</p>}
                {lotsQuery.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os lotes de origem.</p>}
                {lots.length === 0 && !lotsQuery.isLoading && <p className="text-sm text-muted-foreground">Não existem lotes activos neste estabelecimento.</p>}
              </div>
              <div className="flex flex-wrap items-center gap-3"><Button type="submit" disabled={busy || !outputCode.trim() || !outputProductId || description.trim().length < 3 || !validInputs || !performedAt || (outputQuantity.trim() !== '' && Number(outputQuantity) <= 0)}><GitBranch className="mr-2 h-4 w-4" />Registar transformação</Button><p className="text-xs text-muted-foreground">A gravação é transaccional e o histórico não pode ser editado.</p></div>
            </form>
          </CardContent></Card>

          {createdLot && <Card><CardHeader><CardTitle className="flex items-center gap-2"><Badge>Registado</Badge>Lote interno criado</CardTitle></CardHeader><CardContent className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium">{createdLot.internal_lot_code} · {createdLot.product_name}</p><p className="text-xs text-muted-foreground">Identificador: {createdLot.id}</p></div><Button asChild variant="outline"><Link to="/inspect/rastreabilidade">Abrir rastreabilidade</Link></Button></CardContent></Card>}
        </>
      )}
    </div>
  );
}

export default function InspectLotTransformation() {
  return <ProtectedRoute><AppLayout><LotTransformationWorkspace /></AppLayout></ProtectedRoute>;
}
