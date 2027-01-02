import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Package, Wrench, Plus, Pencil, Power, Search, Box, Layers, ClipboardList, Download, Upload } from 'lucide-react';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { toast } from 'sonner';
import type { Database } from '@/integrations/supabase/types';
import { parseDelimitedCsv } from '@/modules/core/utils/parseDelimitedCsv';
import { fetchAllPages } from '@/lib/fetchAllPages';

type Item = Database['public']['Tables']['core_catalog_items']['Row'];
type Unit = Database['public']['Tables']['core_units']['Row'];
type Category = Database['public']['Tables']['core_catalog_categories']['Row'];
type TaxProfile = Database['public']['Tables']['core_tax_profiles']['Row'];
type Currency = Pick<Database['public']['Tables']['finance_assets']['Row'], 'code' | 'is_active' | 'asset_type'>;
type ItemType = 'product' | 'service';
type Treatment = 'standard' | 'reduced' | 'zero' | 'exempt' | 'out_of_scope' | 'reverse_charge' | 'custom';

const blankItem = { item_type: 'product' as ItemType, reference: '', name: '', description: '', category_id: '', unit_id: '', barcode: '', base_price: '', currency_code: '', default_tax_profile_id: '' };
const blankUnit = { code: '', name: '', dimension: '' };
const blankCategory = { name: '', applies_to: 'both' as 'product' | 'service' | 'both' };
const blankTax = { code: '', name: '', country_code: 'PT', region: '', treatment: 'standard' as Treatment, rate: '' };

export default function CoreProductServiceCatalogPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { workspace } = useModuloActivo();
  const { canWrite } = useWorkspaceRole();
  const [items, setItems] = useState<Item[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [profiles, setProfiles] = useState<TaxProfile[]>([]);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadRequest = useRef(0);
  const [saving, setSaving] = useState(false);
  const [configSaving, setConfigSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(blankItem);
  const [unitOpen, setUnitOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [taxOpen, setTaxOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<Array<{ row: number; values: string[] }>>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [unitForm, setUnitForm] = useState(blankUnit);
  const [editingUnit, setEditingUnit] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState(blankCategory);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [taxForm, setTaxForm] = useState(blankTax);
  const [editingTax, setEditingTax] = useState<string | null>(null);
  const activeWorkspace = useRef(workspace?.id);
  activeWorkspace.current = workspace?.id;

  const load = useCallback(async (): Promise<boolean> => {
    const id = workspace?.id;
    const request = ++loadRequest.current;
    if (!id) {
      setItems([]); setUnits([]); setCategories([]); setProfiles([]); setCurrencies([]);
      setLoadError(null); setLoading(false); return false;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const [loadedItems, loadedUnits, loadedCategories, loadedProfiles, loadedCurrencies] = await Promise.all([
        fetchAllPages<Item>((from, to) => supabase.from('core_catalog_items')
          .select('*').eq('workspace_id', id).order('name').order('id').range(from, to)),
        fetchAllPages<Unit>((from, to) => supabase.from('core_units')
          .select('*').eq('workspace_id', id).order('name').order('id').range(from, to)),
        fetchAllPages<Category>((from, to) => supabase.from('core_catalog_categories')
          .select('*').eq('workspace_id', id).order('name').order('id').range(from, to)),
        fetchAllPages<TaxProfile>((from, to) => supabase.from('core_tax_profiles')
          .select('*').eq('workspace_id', id).order('name').order('id').range(from, to)),
        fetchAllPages<Currency>((from, to) => supabase.from('finance_assets')
          .select('code,is_active,asset_type').eq('is_active', true).eq('asset_type', 'fiat').order('code').order('id').range(from, to)),
      ]);
      if (request !== loadRequest.current || activeWorkspace.current !== id) return false;
      setItems(loadedItems);
      setUnits(loadedUnits);
      setCategories(loadedCategories);
      setProfiles(loadedProfiles);
      setCurrencies(loadedCurrencies);
      return true;
    } catch (error) {
      if (request !== loadRequest.current || activeWorkspace.current !== id) return false;
      setLoadError(error instanceof Error ? error.message : 'Ocorreu um erro inesperado.');
      return false;
    } finally {
      if (request === loadRequest.current && activeWorkspace.current === id) setLoading(false);
    }
  }, [workspace?.id]);

  useEffect(() => {
    void load();
    return () => { loadRequest.current += 1; };
  }, [load]);
  const reset = () => { setEditing(null); setForm(blankItem); setFormOpen(false); };
  useEffect(() => {
    setEditing(null);
    setForm(blankItem);
    setFormOpen(false);
    setEditingUnit(null);
    setUnitForm(blankUnit);
    setUnitOpen(false);
    setEditingCategory(null);
    setCategoryForm(blankCategory);
    setCategoryOpen(false);
    setEditingTax(null);
    setTaxForm(blankTax);
    setTaxOpen(false);
  }, [workspace?.id]);

  useEffect(() => {
    if (location.hash !== '#novo-artigo' || !canWrite) return;
    setEditing(null);
    setForm(blankItem);
    setFormOpen(true);
    navigate(`${location.pathname}${location.search}`, { replace: true });
  }, [canWrite, location.hash, location.key, location.pathname, location.search, navigate]);

  const saveItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspace?.id || !user || !canWrite || !form.name.trim() || !form.unit_id) return;
    const price = form.base_price.trim() === '' ? null : Number(form.base_price);
    if (price !== null && (!Number.isFinite(price) || price < 0 || !form.currency_code)) { toast.error('Indique um preço válido e a respectiva moeda.'); return; }
    setSaving(true);
    try {
      const payload = {
        item_type: form.item_type, reference: form.reference.trim() || null, name: form.name.trim(),
        description: form.description.trim() || null, category_id: form.category_id || null,
        unit_id: form.unit_id, barcode: form.barcode.trim() || null, base_price: price,
        currency_code: price === null ? null : form.currency_code,
        default_tax_profile_id: form.default_tax_profile_id || null,
      };
      const result = editing
        ? await supabase.from('core_catalog_items').update(payload).eq('id', editing).eq('workspace_id', workspace.id).select('id').single()
        : await supabase.from('core_catalog_items').insert({ ...payload, workspace_id: workspace.id, created_by: user.id });
      if (result.error) {
        toast.error('Não foi possível guardar: ' + result.error.message);
      } else {
        toast.success(editing ? 'Artigo actualizado.' : 'Artigo criado.');
        if (activeWorkspace.current === workspace.id) { reset(); await load(); }
      }
    } catch (error) {
      toast.error('Não foi possível guardar o artigo. Verifique a ligação e tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  const editItem = (item: Item) => {
    setEditing(item.id);
    setForm({ item_type: item.item_type as ItemType, reference: item.reference ?? '', name: item.name, description: item.description ?? '', category_id: item.category_id ?? '', unit_id: item.unit_id, barcode: item.barcode ?? '', base_price: item.base_price === null ? '' : String(item.base_price), currency_code: item.currency_code ?? '', default_tax_profile_id: item.default_tax_profile_id ?? '' });
    setFormOpen(true);
  };

  const toggleItem = async (item: Item) => {
    if (!workspace?.id || !canWrite) return;
    try {
      const { error } = await supabase.from('core_catalog_items').update({ is_active: !item.is_active }).eq('id', item.id).eq('workspace_id', workspace.id).select('id').single();
      if (error) toast.error('Não foi possível alterar o estado: ' + error.message);
      else { toast.success(item.is_active ? 'Artigo desactivado.' : 'Artigo activado.'); await load(); }
    } catch {
      toast.error('Não foi possível alterar o estado do artigo. Verifique a ligação e tente novamente.');
    }
  };

  const saveUnit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspace?.id || !user || !canWrite || configSaving || !unitForm.code.trim() || !unitForm.name.trim()) return;
    setConfigSaving(true);
    try {
      const payload = { code: unitForm.code.trim().toLowerCase(), name: unitForm.name.trim(), dimension: unitForm.dimension.trim() || null };
      const result = editingUnit
        ? await supabase.from('core_units').update(payload).eq('id', editingUnit).eq('workspace_id', workspace.id).select('id').single()
        : await supabase.from('core_units').insert({ ...payload, workspace_id: workspace.id, created_by: user.id });
      if (result.error) toast.error('Não foi possível guardar a unidade: ' + result.error.message);
      else { setUnitForm(blankUnit); setEditingUnit(null); toast.success(editingUnit ? 'Unidade actualizada.' : 'Unidade criada.'); await load(); }
    } catch {
      toast.error('Não foi possível guardar a unidade. Verifique a ligação e tente novamente.');
    } finally {
      setConfigSaving(false);
    }
  };

  const saveCategory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspace?.id || !user || !canWrite || configSaving || !categoryForm.name.trim()) return;
    setConfigSaving(true);
    try {
      const payload = { name: categoryForm.name.trim(), applies_to: categoryForm.applies_to };
      const result = editingCategory
        ? await supabase.from('core_catalog_categories').update(payload).eq('id', editingCategory).eq('workspace_id', workspace.id).select('id').single()
        : await supabase.from('core_catalog_categories').insert({ ...payload, workspace_id: workspace.id, created_by: user.id });
      if (result.error) toast.error('Não foi possível guardar a categoria: ' + result.error.message);
      else { setCategoryForm(blankCategory); setEditingCategory(null); toast.success(editingCategory ? 'Categoria actualizada.' : 'Categoria criada.'); await load(); }
    } catch {
      toast.error('Não foi possível guardar a categoria. Verifique a ligação e tente novamente.');
    } finally {
      setConfigSaving(false);
    }
  };

  const saveTax = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspace?.id || !user || !canWrite || configSaving || !taxForm.code.trim() || !taxForm.name.trim() || taxForm.country_code.trim().length !== 2) return;
    const rate = taxForm.rate.trim() === '' ? null : Number(taxForm.rate);
    if (rate !== null && (!Number.isFinite(rate) || rate < 0 || rate > 100)) { toast.error('A taxa deve estar entre 0 e 100.'); return; }
    setConfigSaving(true);
    try {
      const payload = { code: taxForm.code.trim().toUpperCase(), name: taxForm.name.trim(), country_code: taxForm.country_code.trim().toUpperCase(), region: taxForm.region.trim() || null, treatment: taxForm.treatment, rate };
      const result = editingTax
        ? await supabase.from('core_tax_profiles').update(payload).eq('id', editingTax).eq('workspace_id', workspace.id).select('id').single()
        : await supabase.from('core_tax_profiles').insert({ ...payload, workspace_id: workspace.id, created_by: user.id });
      if (result.error) toast.error('Não foi possível guardar o perfil fiscal: ' + result.error.message);
      else { setTaxForm(blankTax); setEditingTax(null); toast.success(editingTax ? 'Perfil fiscal actualizado.' : 'Perfil fiscal criado.'); await load(); }
    } catch {
      toast.error('Não foi possível guardar o perfil fiscal. Verifique a ligação e tente novamente.');
    } finally {
      setConfigSaving(false);
    }
  };

  const toggleConfig = async (table: 'core_units' | 'core_catalog_categories' | 'core_tax_profiles', id: string, active: boolean) => {
    if (!workspace?.id || !canWrite) return;
    try {
      const payload = { is_active: !active };
      const result = table === 'core_units'
        ? await supabase.from('core_units').update(payload).eq('id', id).eq('workspace_id', workspace.id).select('id').single()
        : table === 'core_catalog_categories'
          ? await supabase.from('core_catalog_categories').update(payload).eq('id', id).eq('workspace_id', workspace.id).select('id').single()
          : await supabase.from('core_tax_profiles').update(payload).eq('id', id).eq('workspace_id', workspace.id).select('id').single();
      if (result.error) toast.error('Não foi possível alterar o estado: ' + result.error.message);
      else await load();
    } catch {
      toast.error('Não foi possível alterar o estado da configuração. Verifique a ligação e tente novamente.');
    }
  };

  const filtered = items.filter(item => {
    if (typeFilter !== 'all' && item.item_type !== typeFilter) return false;
    if (statusFilter !== 'all' && item.is_active !== (statusFilter === 'active')) return false;
    if (categoryFilter !== 'all' && item.category_id !== categoryFilter) return false;
    const unit = units.find(value => value.id === item.unit_id)?.name ?? '';
    const category = categories.find(value => value.id === item.category_id)?.name ?? '';
    return [item.name, item.reference, item.barcode, item.description, unit, category].some(value => value?.toLocaleLowerCase('pt-PT').includes(search.trim().toLocaleLowerCase('pt-PT')));
  });

  useEffect(() => { setPage(1); }, [search, typeFilter, statusFilter, categoryFilter]);
  const exportFilteredCsv = () => {
    const headers = ['Tipo', 'Designação', 'Referência', 'Código de barras', 'Descrição', 'Categoria', 'Unidade', 'Preço-base', 'Moeda', 'Activo'];
    const escapeCsv = (value: string | number | boolean | null | undefined) => {
      const raw = value === null || value === undefined ? '' : String(value);
      // Prevent spreadsheet formula injection when opening exported CSV files.
      const safe = /^[=+@-]/.test(raw.trimStart()) ? "'" + raw : raw;
      return '"' + safe.replace(/"/g, '""') + '"';
    };
    const rows = filtered.map(item => [
      item.item_type === 'product' ? 'Produto' : 'Serviço',
      item.name,
      item.reference,
      item.barcode,
      item.description,
      categories.find(category => category.id === item.category_id)?.name ?? '',
      units.find(unit => unit.id === item.unit_id)?.name ?? '',
      item.base_price,
      item.currency_code,
      item.is_active ? 'Sim' : 'Não',
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map(row => row.map(escapeCsv).join(';')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'fkt-catalogo-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success('Exportação do catálogo preparada.');
  };


  const readCatalogCsv = async (file: File) => {
    setImportRows([]); setImportErrors([]);
    if (file.size > 5 * 1024 * 1024) { setImportErrors(['O ficheiro excede 5 MB.']); return; }
    try {
      const parsed = parseDelimitedCsv(await file.text());
      const expected = ['tipo','designação','referência','código de barras','descrição','categoria','unidade','preço-base','moeda','activo'];
      const headers = (parsed[0] ?? []).map(v => v.trim().toLocaleLowerCase('pt-PT'));
      if (headers.length !== expected.length || expected.some((v,i) => headers[i] !== v)) {
        setImportErrors(['Cabeçalho inválido. Utilize um CSV exportado pelo catálogo FKT.']); return;
      }
      const rows = parsed.slice(1).map((values,index) => ({row:index+2,values}));
      if (!rows.length) { setImportErrors(['O ficheiro não contém artigos.']); return; }
      if (rows.length > 1000) { setImportErrors(['O limite é 1.000 artigos por importação.']); return; }
      const errors: string[] = []; const refs = new Set<string>(); const bars = new Set<string>();
      rows.forEach(({row,values}) => {
        if (values.length !== 10) { errors.push(`Linha ${row}: número de colunas inválido.`); return; }
        const [type,name,reference,barcode,,categoryName,unitName,priceText,currency,active] = values.map(v=>v.trim());
        const itemType = type === 'Produto' ? 'product' : 'service';
        if (!['Produto','Serviço'].includes(type) || !name || !unitName) errors.push(`Linha ${row}: tipo, designação e unidade são obrigatórios.`);
        if (!units.some(u=>u.is_active && u.name.toLocaleLowerCase('pt-PT')===unitName.toLocaleLowerCase('pt-PT'))) errors.push(`Linha ${row}: unidade activa "${unitName}" não encontrada.`);
        if (categoryName && !categories.some(v=>v.is_active && v.name.toLocaleLowerCase('pt-PT')===categoryName.toLocaleLowerCase('pt-PT') && (v.applies_to==='both'||v.applies_to===itemType))) errors.push(`Linha ${row}: categoria "${categoryName}" inexistente ou incompatível.`);
        if (reference) { const key=reference.toLocaleLowerCase('pt-PT'); if(refs.has(key)||items.some(v=>v.reference?.toLocaleLowerCase('pt-PT')===key)) errors.push(`Linha ${row}: referência duplicada "${reference}".`); refs.add(key); }
        if (barcode) { const key=barcode.toLocaleLowerCase('pt-PT'); if(bars.has(key)||items.some(v=>v.barcode?.toLocaleLowerCase('pt-PT')===key)) errors.push(`Linha ${row}: código de barras duplicado "${barcode}".`); bars.add(key); }
        const price=priceText ? Number(priceText.replace(/\s/g,'').replace(',','.')) : null;
        if(priceText && (!Number.isFinite(price)||price!<0||!currencies.some(v=>v.code===currency))) errors.push(`Linha ${row}: preço ou moeda inválidos.`);
        if(!priceText && currency) errors.push(`Linha ${row}: moeda sem preço-base.`);
        if(!['Sim','Não'].includes(active)) errors.push(`Linha ${row}: estado inválido.`);
      });
      setImportRows(rows); setImportErrors([...new Set(errors)]);
    } catch(error) { setImportErrors([error instanceof Error?error.message:'Não foi possível ler o CSV.']); }
  };
  const confirmCatalogImport = async () => {
    if(!workspace?.id||!user||!canWrite||importing||!importRows.length||importErrors.length) return;
    setImporting(true);
    try {
      const payload=importRows.map(({values})=>{
        const [type,name,reference,barcode,description,categoryName,unitName,priceText,currency,active]=values.map(v=>v.trim());
        const itemType:ItemType=type==='Produto'?'product':'service';
        const price=priceText?Number(priceText.replace(/\\s/g,'').replace(',','.')):null;
        const unit=units.find(v=>v.is_active&&v.name.toLocaleLowerCase('pt-PT')===unitName.toLocaleLowerCase('pt-PT'));
        if(!unit) throw new Error(`A unidade "${unitName}" deixou de estar disponível. Volte a validar o ficheiro.`);
        const category=categoryName?categories.find(v=>v.is_active&&v.name.toLocaleLowerCase('pt-PT')===categoryName.toLocaleLowerCase('pt-PT')&&(v.applies_to==='both'||v.applies_to===itemType)):undefined;
        if(categoryName&&!category) throw new Error(`A categoria "${categoryName}" deixou de estar disponível ou já não é compatível.`);
        return {workspace_id:workspace.id,created_by:user.id,item_type:itemType,name,reference:reference||null,barcode:barcode||null,description:description||null,
          category_id:category?.id??null,unit_id:unit.id,base_price:price,currency_code:price===null?null:currency,is_active:active==='Sim'};
      });
      const {error}=await supabase.from('core_catalog_items').insert(payload);
      if(error) throw error;
      setImportOpen(false); setImportRows([]); setImportErrors([]);
      toast.success(`${payload.length} artigos importados.`);
      const refreshed = await load();
      if (!refreshed) toast.error('Os artigos foram importados, mas a lista não foi actualizada. Actualize a página para consultar os registos.');
    } catch(error) {
      toast.error('Não foi possível importar: '+(error instanceof Error?error.message:'erro inesperado.'));
    } finally {
      setImporting(false);
    }
  };

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginatedItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  return <div className="space-y-6">
    <PageHeader title="Produtos e serviços" description="Catálogo transversal do FKT Core, partilhado pelo Escritório, Campo e módulos activos." breadcrumbs={[{ label: 'FKT Core', href: '/dashboard' }, { label: 'Dados de base', href: '/entidades' }, { label: 'Produtos e serviços' }]} />
    {!workspace ? <p className="text-sm text-muted-foreground">Seleccione ou configure um espaço de trabalho para gerir o catálogo.</p> : <>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" disabled={!canWrite} onClick={() => setUnitOpen(true)}><Box className="mr-2 h-4 w-4" />Unidades</Button>
        <Button type="button" variant="outline" disabled={!canWrite} onClick={() => setCategoryOpen(true)}><Layers className="mr-2 h-4 w-4" />Categorias</Button>
        <Button type="button" variant="outline" disabled={!canWrite} onClick={() => setTaxOpen(true)}><ClipboardList className="mr-2 h-4 w-4" />Perfis fiscais</Button>
      </div>

      <Dialog open={formOpen} onOpenChange={open => { if (!open) reset(); else setFormOpen(true); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>{editing ? 'Editar artigo' : 'Novo artigo'}</DialogTitle></DialogHeader>
          <form onSubmit={saveItem} className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="catalog-type">Tipo *</Label><Select value={form.item_type} onValueChange={v => setForm(f => ({ ...f, item_type: v as ItemType, category_id: '' }))}><SelectTrigger id="catalog-type"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="product">Produto</SelectItem><SelectItem value="service">Serviço</SelectItem></SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="catalog-name">Designação *</Label><Input id="catalog-name" required maxLength={180} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
            <div className="space-y-2"><Label htmlFor="catalog-ref">Referência interna</Label><Input id="catalog-ref" maxLength={80} value={form.reference} onChange={e => setForm(f => ({ ...f, reference: e.target.value }))} /></div>
            <div className="space-y-2"><Label htmlFor="catalog-unit">Unidade *</Label><Select value={form.unit_id} onValueChange={v => setForm(f => ({ ...f, unit_id: v }))}><SelectTrigger id="catalog-unit"><SelectValue placeholder="Seleccione a unidade" /></SelectTrigger><SelectContent>{units.filter(u => u.is_active).map(u => <SelectItem key={u.id} value={u.id}>{u.name} ({u.code})</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="catalog-category">Categoria</Label><Select value={form.category_id || 'none'} onValueChange={v => setForm(f => ({ ...f, category_id: v === 'none' ? '' : v }))}><SelectTrigger id="catalog-category"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sem categoria</SelectItem>{categories.filter(c => c.is_active && (c.applies_to === 'both' || c.applies_to === form.item_type)).map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="catalog-barcode">Código de barras</Label><Input id="catalog-barcode" maxLength={100} value={form.barcode} onChange={e => setForm(f => ({ ...f, barcode: e.target.value }))} /></div>
            <div className="space-y-2"><Label htmlFor="catalog-price">Preço-base (opcional)</Label><Input id="catalog-price" type="number" min="0" step="0.0001" value={form.base_price} onChange={e => setForm(f => ({ ...f, base_price: e.target.value }))} /></div>
            <div className="space-y-2"><Label htmlFor="catalog-currency">Moeda</Label><Select value={form.currency_code || 'none'} onValueChange={v => setForm(f => ({ ...f, currency_code: v === 'none' ? '' : v }))}><SelectTrigger id="catalog-currency"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sem preço-base</SelectItem>{currencies.map(c => <SelectItem key={c.code} value={c.code}>{c.code}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2 md:col-span-2"><Label htmlFor="catalog-tax-profile">Perfil fiscal predefinido</Label><Select value={form.default_tax_profile_id || 'none'} onValueChange={v => setForm(f => ({ ...f, default_tax_profile_id: v === 'none' ? '' : v }))}><SelectTrigger id="catalog-tax-profile"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sem perfil fiscal</SelectItem>{profiles.filter(p => p.is_active).map(p => <SelectItem key={p.id} value={p.id}>{p.name} ({p.country_code})</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2 md:col-span-2"><Label htmlFor="catalog-description">Descrição</Label><Textarea id="catalog-description" rows={3} maxLength={4000} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
            <div className="flex gap-2 md:col-span-2"><Button type="submit" disabled={!canWrite || saving || !form.name.trim() || !form.unit_id || (form.base_price.trim() !== '' && !form.currency_code)}>{saving ? 'A guardar…' : editing ? 'Guardar alterações' : 'Criar artigo'}</Button><Button type="button" variant="outline" onClick={reset}>Cancelar</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={unitOpen} onOpenChange={setUnitOpen}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Unidades</DialogTitle></DialogHeader>
        <form onSubmit={saveUnit} className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="unit-code">Código *</Label><Input id="unit-code" required maxLength={24} value={unitForm.code} onChange={e => setUnitForm(f => ({ ...f, code: e.target.value }))} placeholder="h, un, kg…" /></div>
          <div className="space-y-2"><Label htmlFor="unit-name">Designação *</Label><Input id="unit-name" required maxLength={80} value={unitForm.name} onChange={e => setUnitForm(f => ({ ...f, name: e.target.value }))} /></div>
          <div className="space-y-2 sm:col-span-2"><Label htmlFor="unit-dimension">Dimensão</Label><Input id="unit-dimension" maxLength={80} value={unitForm.dimension} onChange={e => setUnitForm(f => ({ ...f, dimension: e.target.value }))} /></div>
          <div className="flex gap-2"><Button type="submit" disabled={!canWrite || configSaving || !unitForm.code.trim() || !unitForm.name.trim()}>{editingUnit ? "Guardar alterações" : "Criar unidade"}</Button>{editingUnit && <Button type="button" variant="outline" onClick={() => { setEditingUnit(null); setUnitForm(blankUnit); }}>Cancelar edição</Button>}</div>
        </form>
        <div className="max-h-52 space-y-2 overflow-y-auto border-t pt-3">{units.map(u => <div key={u.id} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1">{u.name} ({u.code})</span>{canWrite && <><Button type="button" size="icon" variant="ghost" aria-label="Editar unidade" onClick={() => { setEditingUnit(u.id); setUnitForm({ code: u.code, name: u.name, dimension: u.dimension ?? '' }); }}><Pencil className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" onClick={() => void toggleConfig('core_units', u.id, u.is_active)} aria-label="Alterar estado da unidade"><Power className="h-4 w-4" /></Button></>}<span className="text-xs text-muted-foreground">{u.is_active ? 'Activa' : 'Inactiva'}</span></div>)}</div>
      </DialogContent></Dialog>

      <Dialog open={categoryOpen} onOpenChange={setCategoryOpen}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Categorias</DialogTitle></DialogHeader>
        <form onSubmit={saveCategory} className="space-y-3"><div className="space-y-2"><Label htmlFor="category-name">Designação *</Label><Input id="category-name" required maxLength={120} value={categoryForm.name} onChange={e => setCategoryForm(f => ({ ...f, name: e.target.value }))} /></div>
          <div className="space-y-2"><Label htmlFor="category-applies-to">Aplica-se a</Label><Select value={categoryForm.applies_to} onValueChange={v => setCategoryForm(f => ({ ...f, applies_to: v as typeof f.applies_to }))}><SelectTrigger id="category-applies-to"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="both">Produtos e serviços</SelectItem><SelectItem value="product">Produtos</SelectItem><SelectItem value="service">Serviços</SelectItem></SelectContent></Select></div>
          <div className="flex gap-2"><Button type="submit" disabled={!canWrite || configSaving || !categoryForm.name.trim()}>{editingCategory ? "Guardar alterações" : "Criar categoria"}</Button>{editingCategory && <Button type="button" variant="outline" onClick={() => { setEditingCategory(null); setCategoryForm(blankCategory); }}>Cancelar edição</Button>}</div>
        </form>
        <div className="max-h-52 space-y-2 overflow-y-auto border-t pt-3">{categories.map(c => <div key={c.id} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1">{c.name} · {c.applies_to === 'both' ? 'Ambos' : c.applies_to === 'product' ? 'Produtos' : 'Serviços'}</span>{canWrite && <><Button type="button" size="icon" variant="ghost" aria-label="Editar categoria" onClick={() => { setEditingCategory(c.id); setCategoryForm({ name: c.name, applies_to: c.applies_to as typeof categoryForm.applies_to }); }}><Pencil className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" onClick={() => void toggleConfig('core_catalog_categories', c.id, c.is_active)} aria-label="Alterar estado da categoria"><Power className="h-4 w-4" /></Button></>}<span className="text-xs text-muted-foreground">{c.is_active ? 'Activa' : 'Inactiva'}</span></div>)}</div>
      </DialogContent></Dialog>

      <Dialog open={taxOpen} onOpenChange={setTaxOpen}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Perfis fiscais</DialogTitle></DialogHeader>
        <form onSubmit={saveTax} className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="tax-code">Código *</Label><Input id="tax-code" required maxLength={32} value={taxForm.code} onChange={e => setTaxForm(f => ({ ...f, code: e.target.value }))} /></div>
          <div className="space-y-2"><Label htmlFor="tax-name">Designação *</Label><Input id="tax-name" required maxLength={120} value={taxForm.name} onChange={e => setTaxForm(f => ({ ...f, name: e.target.value }))} /></div>
          <div className="space-y-2"><Label htmlFor="tax-country">País ISO *</Label><Input id="tax-country" required minLength={2} maxLength={2} value={taxForm.country_code} onChange={e => setTaxForm(f => ({ ...f, country_code: e.target.value.toUpperCase() }))} /></div>
          <div className="space-y-2"><Label htmlFor="tax-region">Região</Label><Input id="tax-region" maxLength={120} value={taxForm.region} onChange={e => setTaxForm(f => ({ ...f, region: e.target.value }))} /></div>
          <div className="space-y-2"><Label htmlFor="tax-treatment">Tratamento</Label><Select value={taxForm.treatment} onValueChange={v => setTaxForm(f => ({ ...f, treatment: v as Treatment }))}><SelectTrigger id="tax-treatment"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="standard">Normal</SelectItem><SelectItem value="reduced">Reduzido</SelectItem><SelectItem value="zero">Taxa zero</SelectItem><SelectItem value="exempt">Isento</SelectItem><SelectItem value="out_of_scope">Fora do âmbito</SelectItem><SelectItem value="reverse_charge">Autoliquidação</SelectItem><SelectItem value="custom">Personalizado</SelectItem></SelectContent></Select></div>
          <div className="space-y-2"><Label htmlFor="tax-rate">Taxa (%)</Label><Input id="tax-rate" type="number" min="0" max="100" step="0.0001" value={taxForm.rate} onChange={e => setTaxForm(f => ({ ...f, rate: e.target.value }))} /></div>
          <p className="text-xs text-muted-foreground sm:col-span-2">Predefinição configurável; não determina a taxa legal nem calcula impostos.</p>
          <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={!canWrite || configSaving || !taxForm.code.trim() || !taxForm.name.trim() || taxForm.country_code.trim().length !== 2}>{editingTax ? "Guardar alterações" : "Criar perfil fiscal"}</Button>{editingTax && <Button type="button" variant="outline" onClick={() => { setEditingTax(null); setTaxForm(blankTax); }}>Cancelar edição</Button>}</div>
        </form>
        <div className="max-h-52 space-y-2 overflow-y-auto border-t pt-3">{profiles.map(p => <div key={p.id} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1">{p.name} ({p.code}) · {p.country_code}{p.rate === null ? '' : ` · ${p.rate}%`}</span>{canWrite && <><Button type="button" size="icon" variant="ghost" aria-label="Editar perfil fiscal" onClick={() => { setEditingTax(p.id); setTaxForm({ code: p.code, name: p.name, country_code: p.country_code, region: p.region ?? '', treatment: p.treatment as Treatment, rate: p.rate === null ? '' : String(p.rate) }); }}><Pencil className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" onClick={() => void toggleConfig('core_tax_profiles', p.id, p.is_active)} aria-label="Alterar estado do perfil fiscal"><Power className="h-4 w-4" /></Button></>}<span className="text-xs text-muted-foreground">{p.is_active ? 'Activo' : 'Inactivo'}</span></div>)}</div>
      </DialogContent></Dialog>

      <Dialog open={importOpen} onOpenChange={open=>{setImportOpen(open);if(!open){setImportRows([]);setImportErrors([]);}}}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>Importar catálogo CSV</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Importa CSV exportado pelo FKT, até 1.000 artigos e 5 MB. Só cria artigos novos; unidades e categorias têm de existir e estar activas. Não actualiza artigos existentes.</p>
          <Input type="file" accept=".csv,text/csv" onChange={event=>{const file=event.target.files?.[0];if(file)void readCatalogCsv(file);event.currentTarget.value='';}} />
          {importRows.length>0&&<p className="text-sm">{importRows.length} linhas preparadas.</p>}
          {importErrors.length>0&&<div role="alert" className="space-y-1 rounded-md border border-destructive/40 p-3 text-sm text-destructive">{importErrors.map((v,i)=><p key={i}>{v}</p>)}</div>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={()=>setImportOpen(false)}>Cancelar</Button><Button type="button" disabled={!canWrite||importing||!importRows.length||importErrors.length>0} onClick={()=>void confirmCatalogImport()}>{importing?'A importar…':`Importar ${importRows.length} artigos`}</Button></div>
        </DialogContent>
      </Dialog>
      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" type="search" aria-label="Pesquisar catálogo" placeholder="Pesquisar designação, referência ou código de barras…" value={search} onChange={e => setSearch(e.target.value)} /></div>
          <Select value={typeFilter} onValueChange={setTypeFilter}><SelectTrigger className="w-full sm:w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos os tipos</SelectItem><SelectItem value="product">Produtos</SelectItem><SelectItem value="service">Serviços</SelectItem></SelectContent></Select>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}><SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="Todas as categorias" /></SelectTrigger><SelectContent><SelectItem value="all">Todas as categorias</SelectItem>{categories.map(category => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}</SelectContent></Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger className="w-full sm:w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Activos</SelectItem><SelectItem value="inactive">Inactivos</SelectItem><SelectItem value="all">Todos os estados</SelectItem></SelectContent></Select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Catálogo</h2><div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">{filtered.length} de {items.length}</span><Button type="button" size="sm" variant="outline" disabled={loading || !!loadError || filtered.length === 0} onClick={exportFilteredCsv}><Download className="mr-2 h-4 w-4" />Exportar CSV</Button><Button type="button" size="sm" variant="outline" disabled={loading || !!loadError || !canWrite} onClick={()=>setImportOpen(true)}><Upload className="mr-2 h-4 w-4" />Importar CSV</Button></div></div>
        {loading ? <p className="text-sm text-muted-foreground">A carregar catálogo…</p> : loadError ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 p-4"><p className="text-sm text-destructive">Não foi possível carregar todos os dados do catálogo. {loadError}</p><Button type="button" size="sm" variant="outline" onClick={() => void load()}>Tentar novamente</Button></div> : items.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Ainda não existem artigos. Crie primeiro uma unidade e depois adicione produtos ou serviços.</p> : filtered.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Não foram encontrados artigos para estes filtros.</p> : paginatedItems.map(item => {
          const unit = units.find(u => u.id === item.unit_id);
          const category = categories.find(c => c.id === item.category_id);
          return <Card key={item.id}><CardContent className="flex items-center gap-3 p-4">
            {item.item_type === 'product' ? <Package className="h-5 w-5 shrink-0 text-muted-foreground" /> : <Wrench className="h-5 w-5 shrink-0 text-muted-foreground" />}
            <div className="min-w-0 flex-1"><p className="font-medium">{item.name}</p><p className="text-sm text-muted-foreground">{item.item_type === 'product' ? 'Produto' : 'Serviço'} · {unit?.name ?? 'Unidade indisponível'}{item.reference ? ' · ' + item.reference : ''}{category ? ' · ' + category.name : ''}</p></div>
            <div className="hidden text-right sm:block"><p className="text-sm font-medium">{item.base_price === null ? 'Sem preço-base' : item.base_price.toLocaleString('pt-PT') + ' ' + (item.currency_code ?? '')}</p><p className="text-xs text-muted-foreground">{item.is_active ? 'Activo' : 'Inactivo'}</p></div>
            {canWrite && <><Button type="button" size="icon" variant="ghost" aria-label={'Editar ' + item.name} onClick={() => editItem(item)}><Pencil className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Alterar estado do artigo" onClick={() => void toggleItem(item)}><Power className="h-4 w-4" /></Button></>}
          </CardContent></Card>;
        })}
        {filtered.length > pageSize && <div className="flex items-center justify-between gap-3 pt-2"><span className="text-sm text-muted-foreground">Página {page} de {pageCount}</span><div className="flex gap-2"><Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(current => Math.max(1, current - 1))}>Anterior</Button><Button type="button" size="sm" variant="outline" disabled={page >= pageCount} onClick={() => setPage(current => Math.min(pageCount, current + 1))}>Seguinte</Button></div></div>}
      </section>
    </>}
  </div>;
}
