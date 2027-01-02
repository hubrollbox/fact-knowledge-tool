import { PageHeader } from '@/modules/experience/components/PageHeader';
import { CampoHeader } from '@/core/campo/CampoHeader';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useAuth } from '@/contexts/AuthContext';
import { inspectDb } from '../types';
import { InspectRecordEvidenceList } from '../components/InspectRecordEvidenceList';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { ArrowLeft, ClipboardCheck, FileText, Loader2, Plus, Truck, RefreshCw } from 'lucide-react';

// Supabase client and legacy row payloads are not fully represented in the generated Inspect types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = inspectDb as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

function localDateTimeValue() {
  const date = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
  return date.toISOString().slice(0, 16);
}

function InspectReceivingWorkspace() {
  const [searchParams] = useSearchParams();
  const fieldMode = searchParams.get('campo') === '1';
  const { workspace, activeModules, isLoading: contextLoading, isError: contextError, isModulesError, error: contextErrorDetails, refetchModules } = useModuloActivo();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [establishmentId, setEstablishmentId] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [supplierReference, setSupplierReference] = useState('');
  const [productName, setProductName] = useState('');
  const [productCode, setProductCode] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [receivedAt, setReceivedAt] = useState(localDateTimeValue());
  const [deliveryReference, setDeliveryReference] = useState('');
  const [receiptNotes, setReceiptNotes] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState('');
  const [showPrintReport, setShowPrintReport] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitCode, setUnitCode] = useState('kg');
  const [temperature, setTemperature] = useState('');
  const [temperatureUnit, setTemperatureUnit] = useState('°C');
  const [condition, setCondition] = useState<'accepted' | 'rejected'>('accepted');
  const [rejectionReason, setRejectionReason] = useState('');
  const [lotReceiptItemId, setLotReceiptItemId] = useState('');
  const [internalLotCode, setInternalLotCode] = useState('');
  const [supplierLotCode, setSupplierLotCode] = useState('');
  const [lotExpiryDate, setLotExpiryDate] = useState('');
  const [lotQuantity, setLotQuantity] = useState('');
  const [lotNotes, setLotNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setEstablishmentId('');
    setSelectedSupplier('');
    setSelectedReceipt('');
    setSelectedProduct('');
    setLotReceiptItemId('');
    setShowPrintReport(false);
  }, [workspace?.id]);

  const organisationQuery = useQuery({
    queryKey: ['inspect-receiving-organisation', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('inspect'),
    queryFn: async () => {
      const { data, error } = await db.from('inspect_organisations').select('id')
        .eq('workspace_id', workspace!.id).maybeSingle();
      if (error) throw error;
      return data as Row | null;
    },
  });
  const organisationId = organisationQuery.data?.id;

  const establishmentsQuery = useQuery({
    queryKey: ['inspect-receiving-establishments', workspace?.id, organisationId],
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
    queryKey: ['inspect-receiving-membership', workspace?.id, establishmentId, user?.id],
    enabled: !!establishmentId && !!user?.id,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_establishment_memberships').select('role,status,valid_from,valid_until')
        .eq('establishment_id', establishmentId).eq('user_id', user!.id)
        .eq('status', 'active').lte('valid_from', new Date().toISOString())
        .or('valid_until.is.null,valid_until.gt.' + new Date().toISOString());
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });
  const roles = membershipQuery.data ?? [];
  const canReceive = roles.some(role => role.role === 'manager' || role.role === 'haccp_responsible');
  const canManageCatalog = roles.some(role => role.role === 'manager');

  const suppliersQuery = useQuery({
    queryKey: ['inspect-receiving-suppliers', workspace?.id, establishmentId],
    enabled: !!establishmentId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_suppliers')
        .select('id,display_name,supplier_reference,status').eq('establishment_id', establishmentId)
        .eq('status', 'active').order('display_name');
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });
  const productsQuery = useQuery({
    queryKey: ['inspect-receiving-products', workspace?.id, establishmentId],
    enabled: !!establishmentId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_food_products')
        .select('id,name,product_code').eq('establishment_id', establishmentId)
        .eq('status', 'active').order('name');
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });
  const receiptsQuery = useQuery({
    queryKey: ['inspect-receiving-receipts', workspace?.id, establishmentId],
    enabled: !!establishmentId,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_receipts')
        .select('id,received_at,delivery_reference,overall_status,finalized_at,inspect_suppliers(display_name)')
        .eq('establishment_id', establishmentId).order('received_at', { ascending: false }).limit(50);
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });
  const itemsQuery = useQuery({
    queryKey: ['inspect-receiving-items', workspace?.id, selectedReceipt],
    enabled: !!selectedReceipt,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_receipt_items')
        .select('id,created_at,quantity,unit_code,temperature_value,temperature_unit,condition_status,rejection_reason,notes,inspect_food_products(name)')
        .eq('receipt_id', selectedReceipt).order('created_at');
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  const items = itemsQuery.data ?? [];

  const lotLinksQuery = useQuery({
    queryKey: ['inspect-receiving-lot-links', workspace?.id, selectedReceipt, items.map(item => item.id).join(',')],
    enabled: !!selectedReceipt && items.length > 0,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_lot_receipt_items')
        .select('id,receipt_item_id,quantity,unit_code,inspect_lots(internal_lot_code,supplier_lot_code,expiry_date,quantity,unit_code)')
        .in('receipt_item_id', items.map(item => item.id));
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['inspect-receiving-suppliers', workspace?.id, establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-receiving-products', workspace?.id, establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-receiving-receipts', workspace?.id, establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-receiving-items', workspace?.id, selectedReceipt] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-receiving-lot-links', workspace?.id, selectedReceipt] }),
    ]);
  };
  const run = async (action: () => Promise<void>, success: string) => {
    setBusy(true);
    try { await action(); await refresh(); toast({ title: success }); }
    catch (error) {
      toast({ title: 'Não foi possível concluir a operação', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    } finally { setBusy(false); }
  };

  const createSupplier = (event: FormEvent) => {
    event.preventDefault();
    if (!organisationId || !establishmentId) return;
    void run(async () => {
      const { error } = await db.from('inspect_suppliers').insert({
        inspect_organisation_id: organisationId, establishment_id: establishmentId,
        display_name: supplierName.trim(), supplier_reference: supplierReference.trim() || null,
      });
      if (error) throw error;
      setSupplierName(''); setSupplierReference('');
    }, 'Fornecedor registado');
  };
  const createProduct = (event: FormEvent) => {
    event.preventDefault();
    if (!organisationId || !establishmentId) return;
    void run(async () => {
      const { error } = await db.from('inspect_food_products').insert({
        inspect_organisation_id: organisationId, establishment_id: establishmentId,
        name: productName.trim(), product_code: productCode.trim() || null,
      });
      if (error) throw error;
      setProductName(''); setProductCode('');
    }, 'Produto alimentar registado');
  };
  const createReceipt = (event: FormEvent) => {
    event.preventDefault();
    if (!organisationId || !establishmentId || !selectedSupplier) return;
    void run(async () => {
      const { data, error } = await db.rpc('inspect_create_receipt', {
        _inspect_organisation_id: organisationId,
        _establishment_id: establishmentId,
        _supplier_id: selectedSupplier,
        _received_at: new Date(receivedAt).toISOString(),
        _delivery_reference: deliveryReference.trim() || null,
        _notes: receiptNotes.trim() || null,
      });
      if (error) throw error;
      setSelectedReceipt(data.id);
      setDeliveryReference(''); setReceiptNotes('');
    }, 'Recepção iniciada');
  };
  const addReceiptItem = (event: FormEvent) => {
    event.preventDefault();
    if (!organisationId || !establishmentId || !selectedReceipt || !selectedProduct) return;
    void run(async () => {
      const { error } = await db.rpc('inspect_add_receipt_item', {
        _receipt_id: selectedReceipt,
        _food_product_id: selectedProduct,
        _quantity: quantity ? Number(quantity) : null,
        _unit_code: quantity ? unitCode : null,
        _temperature_value: temperature ? Number(temperature) : null,
        _temperature_unit: temperature ? temperatureUnit : null,
        _condition_status: condition,
        _rejection_reason: condition === 'rejected' ? rejectionReason.trim() : null,
        _notes: null,
      });
      if (error) throw error;
      setQuantity(''); setTemperature(''); setRejectionReason('');
    }, 'Linha de recepção registada');
  };
  const registerSupplierLot = (event: FormEvent) => {
    event.preventDefault();
    const item = items.find(row => row.id === lotReceiptItemId);
    if (!item || !lotQuantity || !internalLotCode.trim()) return;
    void run(async () => {
      const { error } = await db.rpc('inspect_register_supplier_lot', {
        _receipt_item_id: item.id,
        _internal_lot_code: internalLotCode.trim(),
        _supplier_lot_code: supplierLotCode.trim() || null,
        _expiry_date: lotExpiryDate || null,
        _quantity: Number(lotQuantity),
        _unit_code: item.unit_code,
        _notes: lotNotes.trim() || null,
      });
      if (error) throw error;
      setLotReceiptItemId(''); setInternalLotCode(''); setSupplierLotCode('');
      setLotExpiryDate(''); setLotQuantity(''); setLotNotes('');
    }, 'Lote registado e associado à recepção');
  };

  const finalizeReceipt = () => void run(async () => {
    const { error } = await db.rpc('inspect_finalize_receipt', { _receipt_id: selectedReceipt });
    if (error) throw error;
  }, 'Recepção finalizada e histórico registado');

  const establishments = establishmentsQuery.data ?? [];
  const suppliers = suppliersQuery.data ?? [];
  const products = productsQuery.data ?? [];
  const receipts = receiptsQuery.data ?? [];
  const lotLinks = lotLinksQuery.data ?? [];
  const allocatedFor = (itemId: string) => lotLinks.filter(link => link.receipt_item_id === itemId).reduce((sum, link) => sum + Number(link.quantity || 0), 0);
  const currentReceipt = receipts.find(receipt => receipt.id === selectedReceipt);
  const canFinalize = items.length > 0 && items.every(item => item.condition_status === 'accepted' || item.condition_status === 'rejected');
  const statusLabel: Record<string, string> = { pending_review: 'Em revisão', accepted: 'Aceite', partially_accepted: 'Parcialmente aceite', rejected: 'Rejeitada' };
  const pageQueries = [
    organisationQuery, establishmentsQuery, membershipQuery, suppliersQuery, productsQuery,
    receiptsQuery, itemsQuery, lotLinksQuery,
  ];
  const failedQueries = pageQueries.filter((query) => query.isError);
  const pageQueriesLoading = pageQueries.some((query) => query.isLoading || query.isFetching);
  const retryFailedQueries = async () => {
    await Promise.all(failedQueries.map((query) => query.refetch()));
  };

  useEffect(() => {
    if (!showPrintReport || pageQueriesLoading) return;
    if (failedQueries.length > 0 || !currentReceipt) {
      setShowPrintReport(false);
      return;
    }
    window.print();
    setShowPrintReport(false);
  }, [showPrintReport, pageQueriesLoading, failedQueries.length, currentReceipt]);

  if (contextLoading) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></div>;

  if (contextError) return <div className="mx-auto max-w-2xl p-6"><Card role="alert"><CardHeader><CardTitle>Não foi possível confirmar o acesso ao Inspect</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">{contextErrorDetails instanceof Error ? contextErrorDetails.message : 'Confirme a ligação e tente novamente.'}</p><Button type="button" variant="outline" onClick={() => { if (isModulesError) void refetchModules(); else window.location.reload(); }}>Tentar novamente</Button></CardContent></Card></div>;

  if (failedQueries.length > 0) return <div className="mx-auto max-w-2xl p-6"><Card role="alert"><CardHeader><CardTitle>Não foi possível carregar a recepção</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">Uma ou mais consultas falharam. Os dados em falta não serão apresentados como listas vazias e a impressão fica bloqueada até recuperar.</p><Button type="button" onClick={() => void retryFailedQueries()} disabled={pageQueriesLoading}><RefreshCw className="mr-2 h-4 w-4" />Tentar novamente</Button></CardContent></Card></div>;

  if (!activeModules.includes('inspect')) return <div className="mx-auto max-w-3xl p-8"><h1 className="text-xl font-semibold">Recepção alimentar</h1><p className="mt-2 text-sm text-muted-foreground">Esta área só está disponível quando o módulo Inspect está activo no workspace.</p><Button asChild className="mt-4" variant="outline"><Link to="/aplicacoes">Ver módulos</Link></Button></div>;

  return (
    <>
      {showPrintReport && currentReceipt && (
        <section className="hidden print:block space-y-4 p-6 text-black">
          <header className="border-b pb-3">
            <h1 className="text-2xl font-semibold">Relatório de recepção alimentar</h1>
            <p className="text-sm">FKT Inspect · Documento de consulta</p>
            <p className="text-sm">Data da recepção: {new Date(currentReceipt.received_at).toLocaleString('pt-PT')}</p>
            <p className="text-sm">Fornecedor: {currentReceipt.inspect_suppliers?.display_name || 'Não identificado'}</p>
            <p className="text-sm">Referência da guia: {currentReceipt.delivery_reference || 'Não indicada'}</p>
            <p className="text-sm">Estado: {statusLabel[currentReceipt.overall_status] || currentReceipt.overall_status}</p>
          </header>
          <table className="w-full border-collapse text-sm"><thead><tr><th className="border p-2 text-left">Produto</th><th className="border p-2 text-left">Quantidade</th><th className="border p-2 text-left">Temperatura</th><th className="border p-2 text-left">Decisão</th><th className="border p-2 text-left">Motivo / lotes</th></tr></thead>
            <tbody>{items.map(item => { const linked = lotLinks.filter(link => link.receipt_item_id === item.id); return <tr key={item.id}>
              <td className="border p-2">{item.inspect_food_products?.name || 'Produto'}</td><td className="border p-2">{item.quantity ?? '—'} {item.unit_code || ''}</td>
              <td className="border p-2">{item.temperature_value !== null ? item.temperature_value + ' ' + (item.temperature_unit || '') : '—'}</td>
              <td className="border p-2">{item.condition_status === 'accepted' ? 'Aceite' : item.condition_status === 'rejected' ? 'Rejeitado' : 'Pendente'}</td>
              <td className="border p-2">{[item.rejection_reason, ...linked.map(link => 'Lote ' + (link.inspect_lots?.internal_lot_code || '—') + ' (' + link.quantity + ' ' + link.unit_code + ') · Fornecedor: ' + (link.inspect_lots?.supplier_lot_code || '—') + ' · Validade: ' + (link.inspect_lots?.expiry_date || '—'))].filter(Boolean).join('; ') || '—'}</td>
            </tr>; })}</tbody></table>
          <p className="text-xs border-t pt-3">Relatório gerado a partir dos registos visíveis ao utilizador no momento da impressão. Não substitui o histórico original da recepção.</p>
        </section>
      )}
    <div className="w-full space-y-6 print:hidden">
      <div className="space-y-2">
        <Button variant="ghost" size="sm" asChild><Link to={fieldMode ? "/inspect/campo" : "/inspect"}><ArrowLeft className="mr-2 h-4 w-4" />{fieldMode ? "Voltar ao Campo" : "Voltar à carteira"}</Link></Button>
        {fieldMode ? <CampoHeader moduleName="FKT Inspecção" title="Recepção alimentar" description="Regista a entrega, avalia cada artigo e conserva o histórico da decisão." /> : <><p className="text-sm font-medium text-muted-foreground">FKT Inspect</p><PageHeader title="Recepção alimentar" description={<>Regista a entrega, avalia cada artigo e conserva o histórico da decisão. Não é um sistema de compras ou gestão de stock.</>} /></>}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">Estabelecimento</CardTitle></CardHeader>
        <CardContent>
          <Label>Seleccionar estabelecimento</Label>
          <Select value={establishmentId} onValueChange={value => { setEstablishmentId(value); setSelectedReceipt(''); setSelectedSupplier(''); setSelectedProduct(''); }}>
            <SelectTrigger><SelectValue placeholder="Escolher estabelecimento" /></SelectTrigger>
            <SelectContent>{establishments.map(item => <SelectItem key={item.id} value={item.id}>{item.display_name}{item.locality ? ' · ' + item.locality : ''}</SelectItem>)}</SelectContent>
          </Select>
          {establishmentsQuery.isLoading && <p className="mt-2 text-sm text-muted-foreground">A carregar estabelecimentos…</p>}
          {membershipQuery.isLoading && <p className="mt-2 text-sm text-muted-foreground">A verificar permissões do estabelecimento…</p>}
          {membershipQuery.isError && <p role="alert" className="mt-2 text-sm text-destructive">Não foi possível verificar as permissões Inspect deste estabelecimento.</p>}
          {establishmentsQuery.isError && <p role="alert" className="mt-2 text-sm text-destructive">Não foi possível carregar os estabelecimentos. Confirma a membership Inspect e as migrações disponíveis.</p>}
        </CardContent>
      </Card>

      {establishmentId && (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card><CardHeader><CardTitle className="text-lg">Fornecedores</CardTitle></CardHeader><CardContent className="space-y-3">
              <div className="divide-y">{suppliers.map(item => <div key={item.id} className="py-2"><p className="font-medium">{item.display_name}</p><p className="text-xs text-muted-foreground">{item.supplier_reference || 'Sem referência'}</p></div>)}{suppliers.length === 0 && <p className="text-sm text-muted-foreground">Ainda não existem fornecedores.</p>}{suppliersQuery.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os fornecedores.</p>}</div>
              {canManageCatalog && <form onSubmit={createSupplier} className="space-y-2">
                <div><Label htmlFor="inspect-supplier-name">Nome do fornecedor</Label><Input id="inspect-supplier-name" value={supplierName} onChange={e => setSupplierName(e.target.value)} minLength={2} maxLength={180} required /></div>
                <div><Label htmlFor="inspect-supplier-ref">Referência (opcional)</Label><Input id="inspect-supplier-ref" value={supplierReference} onChange={e => setSupplierReference(e.target.value)} maxLength={120} /></div>
                <Button type="submit" disabled={busy || supplierName.trim().length < 2}><Plus className="mr-2 h-4 w-4" />Registar fornecedor</Button>
              </form>}
            </CardContent></Card>
            <Card><CardHeader><CardTitle className="text-lg">Produtos alimentares</CardTitle></CardHeader><CardContent className="space-y-3">
              <div className="divide-y">{products.map(item => <div key={item.id} className="py-2"><p className="font-medium">{item.name}</p><p className="text-xs text-muted-foreground">{item.product_code || 'Sem código'}</p></div>)}{products.length === 0 && <p className="text-sm text-muted-foreground">Ainda não existem produtos.</p>}{productsQuery.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os produtos alimentares.</p>}</div>
              {canManageCatalog && <form onSubmit={createProduct} className="space-y-2">
                <div><Label htmlFor="inspect-product-name">Nome do produto</Label><Input id="inspect-product-name" value={productName} onChange={e => setProductName(e.target.value)} minLength={2} maxLength={180} required /></div>
                <div><Label htmlFor="inspect-product-code">Código (opcional)</Label><Input id="inspect-product-code" value={productCode} onChange={e => setProductCode(e.target.value)} maxLength={100} /></div>
                <Button type="submit" disabled={busy || productName.trim().length < 2}><Plus className="mr-2 h-4 w-4" />Registar produto</Button>
              </form>}
            </CardContent></Card>
          </div>

          

          <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
            <Card><CardHeader><CardTitle className="text-lg">Histórico de recepções</CardTitle></CardHeader><CardContent className="space-y-2">
              {receiptsQuery.isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
              {receipts.map(receipt => <button type="button" key={receipt.id} onClick={() => setSelectedReceipt(receipt.id)} className={'w-full rounded-md border p-3 text-left transition-colors hover:bg-muted/50 ' + (selectedReceipt === receipt.id ? 'border-primary bg-muted/40' : '')}>
                <div className="flex items-center justify-between gap-2"><span className="font-medium">{receipt.inspect_suppliers?.display_name || 'Fornecedor'}</span><Badge variant={receipt.overall_status === 'pending_review' ? 'secondary' : 'default'}>{statusLabel[receipt.overall_status] || receipt.overall_status}</Badge></div>
                <p className="mt-1 text-xs text-muted-foreground">{new Date(receipt.received_at).toLocaleString('pt-PT')} · {receipt.delivery_reference || 'Sem referência'}</p>
              </button>)}
              {receipts.length === 0 && <p className="text-sm text-muted-foreground">Ainda não existem recepções neste estabelecimento.</p>}{receiptsQuery.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar o histórico de recepções.</p>}
            </CardContent></Card>

          <Card><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Truck className="h-5 w-5" />Nova recepção</CardTitle></CardHeader><CardContent>
            {canReceive && <form onSubmit={createReceipt} className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2"><Label>Fornecedor</Label><Select value={selectedSupplier} onValueChange={setSelectedSupplier}><SelectTrigger><SelectValue placeholder="Seleccionar fornecedor" /></SelectTrigger><SelectContent>{suppliers.map(item => <SelectItem key={item.id} value={item.id}>{item.display_name}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-2"><Label htmlFor="inspect-received-at">Data/hora da recepção</Label><Input id="inspect-received-at" type="datetime-local" value={receivedAt} onChange={e => setReceivedAt(e.target.value)} required /></div>
              <div className="space-y-2"><Label htmlFor="inspect-delivery-ref">Referência da guia (opcional)</Label><Input id="inspect-delivery-ref" value={deliveryReference} onChange={e => setDeliveryReference(e.target.value)} maxLength={160} /></div>
              <div className="space-y-2"><Label htmlFor="inspect-receipt-notes">Observações (opcional)</Label><Input id="inspect-receipt-notes" value={receiptNotes} onChange={e => setReceiptNotes(e.target.value)} maxLength={2000} /></div>
              <div><Button type="submit" disabled={busy || !selectedSupplier}><Plus className="mr-2 h-4 w-4" />Criar recepção</Button></div>
            </form>}
            {!membershipQuery.isLoading && !membershipQuery.isError && !canReceive && <p className="text-sm text-muted-foreground">É necessário ter o perfil de responsável HACCP ou gestor para registar e finalizar recepções.</p>}
          </CardContent></Card>

            <Card><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><ClipboardCheck className="h-5 w-5" />Artigos e decisão</CardTitle></CardHeader><CardContent className="space-y-4">
              {selectedReceipt && <div className="flex flex-wrap items-center justify-between gap-2"><InspectRecordEvidenceList recordKind="receipt" preferCamera={fieldMode} records={receipts.filter(receipt => receipt.id === selectedReceipt).map(receipt => ({ id: receipt.id, date: receipt.received_at }))} /><Button type="button" size="sm" variant="outline" onClick={() => setShowPrintReport(true)} disabled={pageQueriesLoading || failedQueries.length > 0}><FileText className="mr-2 h-4 w-4" />Relatório / PDF</Button></div>}
              {!selectedReceipt && <p className="text-sm text-muted-foreground">Seleccione uma recepção ou crie uma nova para registar os artigos entregues.</p>}
              {selectedReceipt && currentReceipt?.overall_status === 'pending_review' && canReceive && (
                <form onSubmit={addReceiptItem} className="space-y-3 rounded-md border p-3">
                  <div className="space-y-2"><Label>Produto</Label><Select value={selectedProduct} onValueChange={setSelectedProduct}><SelectTrigger><SelectValue placeholder="Seleccionar produto" /></SelectTrigger><SelectContent>{products.map(item => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="space-y-2"><Label htmlFor="inspect-quantity">Quantidade (opcional)</Label><Input id="inspect-quantity" type="number" min="0.001" step="0.001" value={quantity} onChange={e => setQuantity(e.target.value)} /></div>
                    <div className="space-y-2"><Label>Unidade</Label><Select value={unitCode} onValueChange={setUnitCode}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="kg">kg</SelectItem><SelectItem value="g">g</SelectItem><SelectItem value="l">l</SelectItem><SelectItem value="ml">ml</SelectItem><SelectItem value="un">unidade</SelectItem></SelectContent></Select></div>
                    <div className="space-y-2"><Label htmlFor="inspect-temperature">Temperatura (opcional)</Label><Input id="inspect-temperature" type="number" min="-100" max="200" step="0.1" value={temperature} onChange={e => setTemperature(e.target.value)} /></div>
                    <div className="space-y-2"><Label>Unidade da temperatura</Label><Select value={temperatureUnit} onValueChange={setTemperatureUnit}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="°C">°C</SelectItem><SelectItem value="°F">°F</SelectItem></SelectContent></Select></div>
                  </div>
                  <div className="space-y-2"><Label>Decisão sobre o artigo</Label><Select value={condition} onValueChange={value => setCondition(value as 'accepted' | 'rejected')}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="accepted">Aceitar</SelectItem><SelectItem value="rejected">Rejeitar</SelectItem></SelectContent></Select></div>
                  {condition === 'rejected' && <div className="space-y-2"><Label htmlFor="inspect-rejection-reason">Motivo da rejeição</Label><Textarea id="inspect-rejection-reason" value={rejectionReason} onChange={e => setRejectionReason(e.target.value)} minLength={2} maxLength={1000} required /></div>}
                  <Button type="submit" disabled={busy || !selectedProduct || (condition === 'rejected' && rejectionReason.trim().length < 2)}><Plus className="mr-2 h-4 w-4" />Adicionar artigo</Button>
                </form>
              )}
              {selectedReceipt && itemsQuery.isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
              {selectedReceipt && <div className="divide-y">{items.map(item => {
                const linked = lotLinks.filter(link => link.receipt_item_id === item.id);
                const allocated = allocatedFor(item.id);
                const remaining = item.quantity === null ? 0 : Math.max(0, Number(item.quantity) - allocated);
                const canRegisterLot = canReceive && item.condition_status === 'accepted'
                  && currentReceipt && ['accepted', 'partially_accepted'].includes(currentReceipt.overall_status)
                  && !!item.quantity && !!item.unit_code && remaining > 0;
                return <div key={item.id} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div><p className="font-medium">{item.inspect_food_products?.name || 'Produto'}</p><p className="text-xs text-muted-foreground">{item.quantity ?? 'Quantidade não indicada'} {item.unit_code || ''}{item.temperature_value !== null ? ' · ' + item.temperature_value + ' ' + item.temperature_unit : ''}</p>{item.rejection_reason && <p className="text-xs text-destructive">Motivo: {item.rejection_reason}</p>}</div>
                    <Badge variant={item.condition_status === 'rejected' ? 'destructive' : 'secondary'}>{item.condition_status === 'accepted' ? 'Aceite' : item.condition_status === 'rejected' ? 'Rejeitado' : 'Pendente'}</Badge>
                  </div>
                  {item.condition_status === 'rejected' && <Link className="inline-flex text-sm font-medium text-destructive underline underline-offset-4" to={`/inspect/nao-conformidades?campo=1&establishmentId=${encodeURIComponent(establishmentId)}&sourceKind=receipt_item&sourceRecordId=${encodeURIComponent(item.id)}`}>Registar não conformidade deste artigo</Link>}
                  {linked.map(link => <div key={link.id} className="rounded-md bg-muted/40 px-3 py-2 text-xs">
                    <p className="font-medium">Lote interno: {link.inspect_lots?.internal_lot_code}</p>
                    <p className="text-muted-foreground">Lote fornecedor: {link.inspect_lots?.supplier_lot_code || 'Não indicado'} · Quantidade: {link.quantity} {link.unit_code}{link.inspect_lots?.expiry_date ? ' · Validade: ' + link.inspect_lots.expiry_date : ''}</p>
                  </div>)}
                  {canRegisterLot && <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Quantidade ainda sem lote: {remaining} {item.unit_code}</p>
                    {lotReceiptItemId === item.id ? <form onSubmit={registerSupplierLot} className="grid gap-2 rounded-md border p-3 sm:grid-cols-2">
                      <div className="space-y-1"><Label htmlFor={'lot-internal-' + item.id}>Código interno</Label><Input id={'lot-internal-' + item.id} value={internalLotCode} onChange={e => setInternalLotCode(e.target.value)} minLength={1} maxLength={100} required /></div>
                      <div className="space-y-1"><Label htmlFor={'lot-supplier-' + item.id}>Lote do fornecedor</Label><Input id={'lot-supplier-' + item.id} value={supplierLotCode} onChange={e => setSupplierLotCode(e.target.value)} maxLength={100} /></div>
                      <div className="space-y-1"><Label htmlFor={'lot-expiry-' + item.id}>Validade (opcional)</Label><Input id={'lot-expiry-' + item.id} type="date" value={lotExpiryDate} onChange={e => setLotExpiryDate(e.target.value)} /></div>
                      <div className="space-y-1"><Label htmlFor={'lot-quantity-' + item.id}>Quantidade ({item.unit_code})</Label><Input id={'lot-quantity-' + item.id} type="number" min="0.001" max={remaining} step="0.001" value={lotQuantity} onChange={e => setLotQuantity(e.target.value)} required /></div>
                      <div className="space-y-1 sm:col-span-2"><Label htmlFor={'lot-notes-' + item.id}>Observações (opcional)</Label><Input id={'lot-notes-' + item.id} value={lotNotes} onChange={e => setLotNotes(e.target.value)} maxLength={2000} /></div>
                      <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={busy || Number(lotQuantity) <= 0 || Number(lotQuantity) > remaining || !internalLotCode.trim()}>Registar lote</Button><Button type="button" variant="outline" onClick={() => setLotReceiptItemId('')}>Cancelar</Button></div>
                    </form> : <Button type="button" variant="outline" size="sm" onClick={() => { setLotReceiptItemId(item.id); setLotQuantity(String(remaining)); }}><Plus className="mr-2 h-4 w-4" />Associar lote de fornecedor</Button>}
                  </div>}
                  {item.condition_status === 'accepted' && currentReceipt && ['accepted', 'partially_accepted'].includes(currentReceipt.overall_status) && (!item.quantity || !item.unit_code) && <p className="text-xs text-muted-foreground">Para registar lotes, esta linha necessita de quantidade e unidade definidas na recepção.</p>}
                </div>;
              })}{items.length === 0 && <p className="py-3 text-sm text-muted-foreground">Ainda não foram registados artigos.</p>}</div>}
              {selectedReceipt && <InspectRecordEvidenceList recordKind="receipt_item" preferCamera={fieldMode} records={items.map(item => ({ id: item.id, date: item.created_at }))} />}
              {selectedReceipt && currentReceipt?.overall_status === 'pending_review' && canReceive && <div className="border-t pt-4"><p className="mb-2 text-xs text-muted-foreground">A finalização é definitiva. Confirme que todos os artigos estão classificados.</p><Button onClick={finalizeReceipt} disabled={busy || !canFinalize}>Finalizar recepção</Button></div>}
              {selectedReceipt && currentReceipt && currentReceipt.overall_status !== 'pending_review' && <div className="rounded-md border bg-muted/30 p-3"><p className="font-medium">Recepção finalizada</p><p className="text-sm text-muted-foreground">{statusLabel[currentReceipt.overall_status]}. O registo é imutável; a decisão ficou guardada no histórico.</p></div>}
              {lotLinksQuery.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os lotes associados às linhas.</p>}
              {itemsQuery.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os artigos desta recepção.</p>}
            </CardContent></Card>
          </div>
        </>
      )}
    </div>
    </>
  );
}

export default function InspectReceiving() {
  const [searchParams] = useSearchParams();
  if (searchParams.get("campo") === "1") return <InspectReceivingWorkspace />;
  return <ProtectedRoute><AppLayout><InspectReceivingWorkspace /></AppLayout></ProtectedRoute>;
}
