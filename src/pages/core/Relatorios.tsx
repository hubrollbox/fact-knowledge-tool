import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileSearch, FileText, Printer } from 'lucide-react';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages } from '@/lib/fetchAllPages';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { PeritoReportsQuery } from './PeritoReportsQuery';
import { ObrasReportsQuery } from './ObrasReportsQuery';
import { InspectReportsQuery } from './InspectReportsQuery';
import { FleetReportsQuery } from './FleetReportsQuery';
import { ComplianceReportsQuery } from './ComplianceReportsQuery';
import { CanilReportsQuery } from './CanilReportsQuery';
import { JuridicoReportsQuery } from './JuridicoReportsQuery';

type ReportSource = 'entities' | 'receivables' | 'payables' | 'catalog';
type Entity = { id: string; name: string; entity_type: string; email: string | null; phone: string | null; tax_id: string | null; address: string | null };
type FinanceItem = { id: string; item_type: string; description: string; entity_id: string | null; asset_code: string; amount: number; due_date: string | null; status: string };
type Allocation = { item_id: string; amount: number };
type CatalogItem = { id: string; item_type: string; reference: string | null; name: string; description: string | null; category_id: string | null; base_price: number | null; currency_code: string | null; is_active: boolean };
type CatalogCategory = { id: string; name: string; applies_to: string; is_active: boolean };
type FinanceCapabilityClient = { rpc: (fn: 'fkt_finance_can', args: { _workspace_id: string; _capability: 'view_finance' }) => PromiseLike<{ data: boolean | null; error: { message: string } | null }> };
const financeCapabilityDb = supabase as unknown as FinanceCapabilityClient;

const sourceLabels: Record<ReportSource, string> = {
  entities: 'Entidades',
  receivables: 'Valores a receber',
  payables: 'Valores a pagar',
  catalog: 'Produtos e serviços',
};
const csvCell = (value: unknown) => {
  const raw = value == null ? '' : String(value);
  const safe = /^[=+@-]/.test(raw.trimStart()) ? "'" + raw : raw;
  return '"' + safe.replace(/"/g, '""') + '"';
};
const today = () => { const date = new Date(); return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-'); };
const money = (value: number, currency: string) => {
  try { return new Intl.NumberFormat('pt-PT', { style: 'currency', currency }).format(value); }
  catch { return new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2 }).format(value) + ' ' + currency; }
};

export default function Relatorios() {
  const { workspace, activeModules, isModulesError, isLoading: modulesLoading } = useModuloActivo();
  const [source, setSource] = useState<ReportSource>('entities');
  const [search, setSearch] = useState('');
  const [minimum, setMinimum] = useState('');
  const [maximum, setMaximum] = useState('');
  const [currency, setCurrency] = useState('all');
  const [entityType, setEntityType] = useState('all');
  const [catalogType, setCatalogType] = useState('all');
  const [catalogCategory, setCatalogCategory] = useState('all');
  const [catalogStatus, setCatalogStatus] = useState('all');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [groupByEntity, setGroupByEntity] = useState(true);
  const workspaceId = workspace?.id ?? null;
  const financeCapabilityQuery = useQuery({
    queryKey: ['reports-finance-capability', workspaceId, 'view_finance'],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await financeCapabilityDb.rpc('fkt_finance_can', {
        _workspace_id: workspaceId!,
        _capability: 'view_finance',
      });
      if (error) throw error;
      return data === true;
    },
    staleTime: 30_000,
  });
  const canViewFinance = financeCapabilityQuery.data === true;
  const minPrice = minimum.trim() === '' ? null : Number(minimum.replace(',', '.'));
  const maxPrice = maximum.trim() === '' ? null : Number(maximum.replace(',', '.'));
  const invalidPriceRange = source === 'catalog' && (
    (minPrice !== null && (!Number.isFinite(minPrice) || minPrice < 0)) ||
    (maxPrice !== null && (!Number.isFinite(maxPrice) || maxPrice < 0)) ||
    (minPrice !== null && maxPrice !== null && minPrice > maxPrice)
  );

  const entitiesQuery = useQuery({
    queryKey: ['reports-core-entities', workspaceId],
    enabled: !!workspaceId && source === 'entities',
    queryFn: async () => {
      return fetchAllPages<Entity>((from, to) => supabase.from('core_entities')
        .select('id,name,entity_type,email,phone,tax_id,address')
        .eq('workspace_id', workspaceId!).order('id', { ascending: true }).range(from, to));
    },
  });
  const financeQuery = useQuery({
    queryKey: ['reports-core-finance', workspaceId, source],
    enabled: !!workspaceId && canViewFinance && (source === 'receivables' || source === 'payables'),
    queryFn: async () => {
      const [items, allocations, entities] = await Promise.all([
        fetchAllPages<FinanceItem>((from, to) => supabase.from('finance_items').select('id,item_type,description,entity_id,asset_code,amount,due_date,status').eq('workspace_id', workspaceId!).eq('status', 'open').eq('item_type', source === 'receivables' ? 'receivable' : 'payable').order('id', { ascending: true }).range(from, to)),
        fetchAllPages<Allocation>((from, to) => supabase.from('finance_allocations').select('id,item_id,amount').eq('workspace_id', workspaceId!).order('id', { ascending: true }).range(from, to)),
        fetchAllPages<Entity>((from, to) => supabase.from('core_entities').select('id,name,entity_type,email,phone,tax_id,address').eq('workspace_id', workspaceId!).order('id', { ascending: true }).range(from, to)),
      ]);
      return { items, allocations, entities };
    },
  });
  const catalogQuery = useQuery({
    queryKey: ['reports-core-catalog', workspaceId],
    enabled: !!workspaceId && source === 'catalog',
    queryFn: async () => {
      return fetchAllPages<CatalogItem>((from, to) => supabase.from('core_catalog_items')
        .select('id,item_type,reference,name,description,category_id,base_price,currency_code,is_active')
        .eq('workspace_id', workspaceId!).order('id', { ascending: true }).range(from, to));
    },
  });

  const categoriesQuery = useQuery({
    queryKey: ['reports-core-catalog-categories', workspaceId],
    enabled: !!workspaceId && source === 'catalog',
    queryFn: async () => {
      return fetchAllPages<CatalogCategory>((from, to) => supabase.from('core_catalog_categories')
        .select('id,name,applies_to,is_active')
        .eq('workspace_id', workspaceId!).order('id', { ascending: true }).range(from, to));
    },
  });

  const rows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-PT');
    if (source === 'entities') {
      return (entitiesQuery.data ?? []).filter(item =>
        (entityType === 'all' || item.entity_type === entityType) &&
        (!term || [item.name, item.email, item.phone, item.tax_id, item.address].some(value => value?.toLocaleLowerCase('pt-PT').includes(term)))
      ).map(item => ({
        key: item.id, cells: [item.name, item.entity_type === 'person' ? 'Pessoa' : 'Organização', item.tax_id ?? '', item.email ?? '', item.phone ?? '', item.address ?? ''],
      }));
    }
    if (source === 'catalog') {
      return (catalogQuery.data ?? []).filter(item =>
        (term === '' || [item.name, item.reference, item.description].some(value => value?.toLocaleLowerCase('pt-PT').includes(term))) &&
        (catalogType === 'all' || item.item_type === catalogType) &&
        (catalogCategory === 'all' || item.category_id === catalogCategory) &&
        (catalogStatus === 'all' || (catalogStatus === 'active' ? item.is_active : !item.is_active)) &&
        (currency === 'all' || item.currency_code === currency) &&
        (!invalidPriceRange && (minPrice === null && maxPrice === null || item.base_price !== null && (minPrice === null || Number(item.base_price) >= minPrice) && (maxPrice === null || Number(item.base_price) <= maxPrice)))
      ).map(item => ({
        key: item.id, cells: [item.name, item.item_type === 'product' ? 'Produto' : 'Serviço', categoriesQuery.data?.find(category => category.id === item.category_id)?.name ?? '', item.reference ?? '', item.currency_code ?? '', item.base_price == null ? '' : money(Number(item.base_price), item.currency_code ?? 'EUR'), item.is_active ? 'Activo' : 'Inactivo'],
      }));
    }
    const data = financeQuery.data;
    if (!data) return [];
    const settledByItem = new Map<string, number>();
    for (const allocation of data.allocations) {
      settledByItem.set(allocation.item_id, (settledByItem.get(allocation.item_id) ?? 0) + Number(allocation.amount));
    }
    const openItems = data.items.map(item => {
      const settled = settledByItem.get(item.id) ?? 0;
      const outstanding = Math.max(0, Number(item.amount) - settled);
      const entity = data.entities.find(entry => entry.id === item.entity_id);
      return { item, entity, outstanding };
    }).filter(({ item, entity, outstanding }) =>
      outstanding > 0 &&
      (!onlyOverdue || (!!item.due_date && item.due_date < today())) &&
      (!term || [item.description, entity?.name, entity?.tax_id].some(value => value?.toLocaleLowerCase('pt-PT').includes(term)))
    );
    if (!groupByEntity) return openItems.map(({ item, entity, outstanding }) => ({
      key: item.id, cells: [entity?.name ?? 'Entidade não associada', item.description, item.due_date ?? '', item.asset_code, money(outstanding, item.asset_code)],
    }));
    const grouped = new Map<string, { name: string; asset: string; count: number; total: number; earliestDue: string }>();
    for (const { item, entity, outstanding } of openItems) {
      const asset = item.asset_code || 'Sem activo definido';
      const key = (entity?.id ?? 'unassigned') + ':' + asset;
      const current = grouped.get(key) ?? { name: entity?.name ?? 'Entidade não associada', asset, count: 0, total: 0, earliestDue: item.due_date ?? '' };
      current.count += 1;
      current.total += outstanding;
      if (item.due_date && (!current.earliestDue || item.due_date < current.earliestDue)) current.earliestDue = item.due_date;
      grouped.set(key, current);
    }
    return [...grouped.entries()].map(([key, group]) => ({
      key, cells: [group.name, String(group.count), group.earliestDue, group.asset, money(group.total, group.asset)],
    }));
  }, [source, entitiesQuery.data, financeQuery.data, catalogQuery.data, categoriesQuery.data, search, entityType, catalogType, catalogCategory, catalogStatus, currency, minimum, maximum, onlyOverdue, groupByEntity]);

  const loading = modulesLoading || (source === 'receivables' || source === 'payables' ? financeCapabilityQuery.isLoading : false) || entitiesQuery.isLoading || financeQuery.isLoading || catalogQuery.isLoading || categoriesQuery.isLoading;
  const financeSource = source === 'receivables' || source === 'payables';
  const error = entitiesQuery.error || catalogQuery.error || categoriesQuery.error || (financeSource && (financeQuery.error || financeCapabilityQuery.error));
  const headers = source === 'entities'
    ? ['Nome', 'Tipo', 'NIF', 'Email', 'Telefone', 'Morada']
    : source === 'catalog'
      ? ['Nome', 'Tipo', 'Categoria', 'Referência', 'Moeda/activo', 'Preço base', 'Estado']
      : groupByEntity
        ? ['Entidade', 'Documentos em aberto', 'Vencimento mais antigo', 'Moeda/activo', 'Total em aberto']
        : ['Entidade', 'Descrição', 'Vencimento', 'Moeda/activo', 'Valor em aberto'];

  const exportCsv = () => {
    const csv = [headers, ...rows.map(row => row.cells)].map(row => row.map(csvCell).join(';')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'fkt-consulta-' + source + '-' + today() + '.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <style>{`@media print { .reports-no-print { display: none !important; } .reports-print-table { overflow: visible !important; } .reports-print-table table { min-width: 0 !important; width: 100% !important; } .reports-print-table th, .reports-print-table td { padding: 4pt !important; font-size: 9pt !important; } }`}</style>
      <PageHeader title="Central de Impressões" description="Seleccione, filtre, consulte e exporte informação do Core. Os documentos técnicos continuam a ser emitidos nos respectivos módulos e registos." />
      {!workspace ? (
        <p className="text-sm text-muted-foreground">Seleccione ou configure um espaço de trabalho.</p>
      ) : (
        <>
          <Card className="reports-no-print">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><FileSearch className="h-5 w-5" /> Construtor de consultas</CardTitle>
              <CardDescription>Escolha a informação, aplique filtros e exporte os resultados. Os dados respeitam as permissões e o espaço de trabalho activo.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Origem dos dados</Label>
                  <Select value={source} onValueChange={value => { setSource(value as ReportSource); setSearch(''); setMinimum(''); setMaximum(''); setCurrency('all'); setEntityType('all'); setCatalogType('all'); setCatalogCategory('all'); setCatalogStatus('all'); setOnlyOverdue(false); }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="entities">Entidades</SelectItem>
                      {canViewFinance && <><SelectItem value="receivables">Valores a receber</SelectItem><SelectItem value="payables">Valores a pagar</SelectItem></>}
                      <SelectItem value="catalog">Produtos e serviços</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Pesquisar</Label>
                  <Input value={search} onChange={event => setSearch(event.target.value)} placeholder={source === 'catalog' ? 'Nome, referência ou descrição…' : source === 'entities' ? 'Nome, NIF, contacto ou morada (texto)…' : 'Entidade, NIF ou descrição…'} />
                </div>
                {source === 'entities' && <div className="space-y-2"><Label>Tipo de entidade</Label><Select value={entityType} onValueChange={setEntityType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="organization">Organizações</SelectItem><SelectItem value="person">Pessoas</SelectItem></SelectContent></Select></div>}
                {source === 'catalog' && <>
                  <div className="space-y-2"><Label>Tipo</Label><Select value={catalogType} onValueChange={setCatalogType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Produtos e serviços</SelectItem><SelectItem value="product">Produtos</SelectItem><SelectItem value="service">Serviços</SelectItem></SelectContent></Select></div>
                  <div className="space-y-2"><Label>Categoria</Label><Select value={catalogCategory} onValueChange={setCatalogCategory}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todas</SelectItem>{(categoriesQuery.data ?? []).filter(category => catalogType === 'all' || category.applies_to === 'both' || category.applies_to === catalogType).map(category => <SelectItem key={category.id} value={category.id}>{category.name}{!category.is_active ? ' (inactiva)' : ''}</SelectItem>)}</SelectContent></Select></div>
                  <div className="space-y-2"><Label>Estado</Label><Select value={catalogStatus} onValueChange={setCatalogStatus}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="active">Activos</SelectItem><SelectItem value="inactive">Inactivos</SelectItem></SelectContent></Select></div>
                  <div className="space-y-2"><Label>Moeda</Label><Select value={currency} onValueChange={setCurrency}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todas</SelectItem>{[...new Set((catalogQuery.data ?? []).map(item => item.currency_code).filter((value): value is string => !!value))].sort().map(code => <SelectItem key={code} value={code}>{code}</SelectItem>)}</SelectContent></Select></div>
                  <div className="space-y-2"><Label>Preço mínimo</Label><Input inputMode="decimal" value={minimum} onChange={event => setMinimum(event.target.value)} placeholder="0,00" /></div>
                  <div className="space-y-2"><Label>Preço máximo</Label><Input inputMode="decimal" value={maximum} onChange={event => setMaximum(event.target.value)} placeholder="Sem limite" /></div>
                </>}
                {(source === 'receivables' || source === 'payables') && <><label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" checked={onlyOverdue} onChange={event => setOnlyOverdue(event.target.checked)} /> Apenas vencidos</label><label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" checked={groupByEntity} onChange={event => setGroupByEntity(event.target.checked)} /> Agrupar por entidade</label></>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div><CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5" /> {sourceLabels[source]}</CardTitle><CardDescription>{loading ? 'A carregar resultados…' : error ? 'Não foi possível carregar esta consulta.' : invalidPriceRange ? 'Intervalo de preços inválido.' : rows.length + ' registos encontrados'}</CardDescription></div>
                <div className="reports-no-print flex flex-wrap gap-2"><Button onClick={() => window.print()} disabled={loading || !!error || invalidPriceRange || rows.length === 0} variant="outline"><Printer className="mr-2 h-4 w-4" /> Imprimir</Button><Button onClick={exportCsv} disabled={loading || !!error || invalidPriceRange || rows.length === 0} variant="outline"><Download className="mr-2 h-4 w-4" /> Exportar CSV</Button></div>
              </div>
            </CardHeader>
            <CardContent>
              {isModulesError && <p role="alert" className="mb-3 text-sm text-destructive">Não foi possível confirmar os módulos activos.</p>}
              {financeSource && financeCapabilityQuery.isError && <p role="alert" className="mb-3 text-sm text-destructive">Não foi possível confirmar as permissões da Tesouraria; as consultas financeiras foram ocultadas.</p>}
              {financeSource && !financeCapabilityQuery.isLoading && !financeCapabilityQuery.isError && !canViewFinance && <p className="mb-3 text-sm text-muted-foreground">O utilizador não tem a capacidade «Consultar Tesouraria» neste espaço de trabalho.</p>}
              {error && <p role="alert" className="text-sm text-destructive">A consulta foi recusada ou não pôde ser carregada. Confirme as permissões atribuídas.</p>}
              {invalidPriceRange && <p role="alert" className="text-sm text-destructive">Indique valores numéricos válidos e confirme que o preço mínimo não excede o máximo.</p>}
              {loading ? <p className="text-sm text-muted-foreground">A carregar…</p> : error ? null : rows.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Não existem registos para os filtros seleccionados.</p> : (
                <div className="reports-print-table overflow-x-auto">
                  <table className="w-full min-w-[680px] text-sm">
                    <thead><tr className="border-b text-left">{headers.map(header => <th key={header} className="px-3 py-3 font-medium text-muted-foreground">{header}</th>)}</tr></thead>
                    <tbody>{rows.map(row => <tr key={row.key} className="border-b last:border-0">{row.cells.map((cell, index) => <td key={index} className="px-3 py-3 align-top">{cell || '—'}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {activeModules.includes('obras') && <ObrasReportsQuery />}
          {activeModules.includes('inspect') && <InspectReportsQuery />}
          {activeModules.includes('fleet') && <FleetReportsQuery />}
          {activeModules.includes('compliance') && <ComplianceReportsQuery />}
          {activeModules.includes('canil') && <CanilReportsQuery />}
          {activeModules.includes('juridico') && <JuridicoReportsQuery />}
          {activeModules.includes('perito') && <PeritoReportsQuery />}

          <section className="reports-no-print space-y-3">
            <h2 className="font-semibold">Documentos dos módulos</h2>
            <p className="text-sm text-muted-foreground">Os documentos são emitidos junto dos respectivos processos e registos. Esta área central não apresenta atalhos sem emissão comprovada nem duplica a lógica dos módulos.</p>
            <div className="grid gap-3 md:grid-cols-2">
              {activeModules.includes('obras') && <Card><CardContent className="flex items-start gap-3 p-4"><FileText className="mt-1 h-5 w-5 text-muted-foreground" /><div><p className="font-medium">Obras</p><p className="text-sm text-muted-foreground">Diário, orçamento, visita, medição e execução, associados aos respectivos registos.</p></div></CardContent></Card>}
              {activeModules.includes('juridico') && <Card><CardContent className="flex items-start gap-3 p-4"><FileText className="mt-1 h-5 w-5 text-muted-foreground" /><div><p className="font-medium">Jurídico</p><p className="text-sm text-muted-foreground">Relatório FIRAC associado a processo jurídico.</p></div></CardContent></Card>}
              {activeModules.includes('perito') && <Card><CardContent className="flex items-start gap-3 p-4"><FileText className="mt-1 h-5 w-5 text-muted-foreground" /><div><p className="font-medium">Vistoria</p><p className="text-sm text-muted-foreground">Relatórios técnicos versionados, emitidos a partir dos registos de vistoria.</p></div></CardContent></Card>}
            </div>
            {isModulesError && <p className="text-sm text-muted-foreground">Lista de documentos dos módulos indisponível enquanto não for possível confirmar as activações.</p>}
          </section>
        </>
      )}
    </div>
  );
}
