import { CoreRecordReader } from '@/components/core/CoreRecordReader';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Building2, Pencil, Plus, Trash2, UserRound } from 'lucide-react';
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

type Entity = Database['public']['Tables']['core_entities']['Row'];
type EntityType = 'person' | 'organization';
const emptyForm = { name: '', entity_type: 'organization' as EntityType, email: '', phone: '', tax_id: '', address: '', notes: '' };

export default function CoreEntitiesPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { workspace } = useModuloActivo();
  const { canWrite } = useWorkspaceRole();
  const [items, setItems] = useState<Entity[]>([]);
  const loadRequestId = useRef(0);
  const activeWorkspaceId = useRef(workspace?.id);
  activeWorkspaceId.current = workspace?.id;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    if (!workspace?.id) { setItems([]); setLoading(false); return; }
    setLoading(true);
    setItems([]);
    const { data, error } = await supabase.from('core_entities').select('*').eq('workspace_id', workspace.id).order('name');
    if (requestId !== loadRequestId.current) return;
    if (error) toast.error('Não foi possível carregar as entidades: ' + error.message);
    else setItems(data ?? []);
    setLoading(false);
  }, [workspace?.id]);

  useEffect(() => { void load(); }, [load]);

  const reset = () => { setEditing(null); setForm(emptyForm); setFormOpen(false); };

  useEffect(() => {
    if (location.hash !== '#nova-entidade' || !canWrite) return;
    setEditing(null);
    setForm(emptyForm);
    setFormOpen(true);
    navigate(`${location.pathname}${location.search}`, { replace: true });
  }, [canWrite, location.hash, location.key, location.pathname, location.search, navigate]);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspace?.id || !user || !form.name.trim()) return;
    const workspaceId = workspace.id;
    setSaving(true);
    const payload = {
      name: form.name.trim(), entity_type: form.entity_type,
      email: form.email.trim() || null, phone: form.phone.trim() || null,
      tax_id: form.tax_id.trim() || null, address: form.address.trim() || null,
      notes: form.notes.trim() || null,
    };
    const result = editing
      ? await supabase.from('core_entities').update(payload).eq('id', editing).eq('workspace_id', workspaceId)
      : await supabase.from('core_entities').insert({ ...payload, workspace_id: workspaceId, created_by: user.id });
    if (result.error) toast.error('Não foi possível guardar a entidade: ' + result.error.message);
    else {
      toast.success(editing ? 'Entidade actualizada.' : 'Entidade criada.');
      if (activeWorkspaceId.current === workspaceId) { reset(); await load(); }
    }
    setSaving(false);
  };

  const edit = (item: Entity) => {
    setEditing(item.id);
    setFormOpen(true);
    setForm({ name: item.name, entity_type: item.entity_type as EntityType, email: item.email ?? '', phone: item.phone ?? '', tax_id: item.tax_id ?? '', address: item.address ?? '', notes: item.notes ?? '' });
  };

  const filteredItems = items.filter(item => [item.name, item.email, item.phone, item.tax_id, item.address, item.entity_type === 'person' ? 'Pessoa' : 'Organização'].some(value => value?.toLocaleLowerCase('pt-PT').includes(search.trim().toLocaleLowerCase('pt-PT'))));

  const remove = async (id: string) => {
    if (!workspace?.id || !window.confirm('Eliminar esta entidade? As associações a projectos também serão eliminadas.')) return;
    const workspaceId = workspace.id;
    const { error } = await supabase.from('core_entities').delete().eq('id', id).eq('workspace_id', workspaceId);
    if (error) toast.error('Não foi possível eliminar: ' + error.message);
    else if (activeWorkspaceId.current === workspaceId) { toast.success('Entidade eliminada.'); await load(); }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Entidades" description="Clientes, pessoas e organizações do espaço de trabalho." breadcrumbs={[{ label: 'FKT Core', href: '/dashboard' }, { label: 'Entidades' }]} />
      {!workspace ? <p className="text-sm text-muted-foreground">Seleccione ou configure um espaço de trabalho para gerir entidades.</p> : <>
        <div className="flex justify-end"><Button type="button" disabled={!canWrite} onClick={() => { reset(); setFormOpen(true); }}><Plus className="mr-2 h-4 w-4" />Nova entidade</Button></div>
        <Dialog open={formOpen} onOpenChange={open => { if (!open) reset(); else setFormOpen(true); }}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader><DialogTitle>{editing ? 'Editar entidade' : 'Nova entidade'}</DialogTitle></DialogHeader>
            <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="core-entity-name">Nome *</Label><Input id="core-entity-name" required maxLength={180} value={form.name} onChange={e => setForm(v => ({ ...v, name: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Tipo</Label><Select value={form.entity_type} onValueChange={v => setForm(f => ({ ...f, entity_type: v as EntityType }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="organization">Organização</SelectItem><SelectItem value="person">Pessoa</SelectItem></SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="core-entity-email">Email</Label><Input id="core-entity-email" type="email" value={form.email} onChange={e => setForm(v => ({ ...v, email: e.target.value }))} /></div>
            <div className="space-y-2"><Label htmlFor="core-entity-phone">Telefone</Label><Input id="core-entity-phone" value={form.phone} onChange={e => setForm(v => ({ ...v, phone: e.target.value }))} /></div>
            <div className="space-y-2"><Label htmlFor="core-entity-tax">NIF / Identificação fiscal</Label><Input id="core-entity-tax" value={form.tax_id} onChange={e => setForm(v => ({ ...v, tax_id: e.target.value }))} /></div>
            <div className="space-y-2"><Label htmlFor="core-entity-address">Morada</Label><Input id="core-entity-address" value={form.address} onChange={e => setForm(v => ({ ...v, address: e.target.value }))} /></div>
            <div className="space-y-2 md:col-span-2"><Label htmlFor="core-entity-notes">Notas</Label><Textarea id="core-entity-notes" rows={2} value={form.notes} onChange={e => setForm(v => ({ ...v, notes: e.target.value }))} /></div>
            <div className="flex gap-2 md:col-span-2"><Button type="submit" disabled={!canWrite || saving || !form.name.trim()}><Plus className="mr-2 h-4 w-4" />{saving ? 'A guardar…' : editing ? 'Guardar alterações' : 'Criar entidade'}</Button>{editing && <Button type="button" variant="outline" onClick={reset}>Cancelar</Button>}</div>
            </form>
          </DialogContent>
        </Dialog>
        <section className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><h2 className="font-semibold">Entidades registadas</h2><span className="text-sm text-muted-foreground">{filteredItems.length} de {items.length}</span></div>
          <Input type="search" aria-label="Pesquisar entidades" placeholder="Pesquisar por nome, email, telefone ou NIF…" value={search} onChange={event => setSearch(event.target.value)} />
          {loading ? <p className="text-sm text-muted-foreground">A carregar…</p> : items.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Ainda não existem entidades neste espaço de trabalho.</p> : filteredItems.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Não foram encontradas entidades para esta pesquisa.</p> : filteredItems.map(item => <Card key={item.id}><CardContent className="flex items-center gap-3 p-4">
            {item.entity_type === 'person' ? <UserRound className="h-5 w-5 text-muted-foreground" /> : <Building2 className="h-5 w-5 text-muted-foreground" />}
            <div className="min-w-0 flex-1"><p className="font-medium">{item.name}</p><p className="text-sm text-muted-foreground">{item.entity_type === 'person' ? 'Pessoa' : 'Organização'}{item.email ? ' · ' + item.email : ''}{item.phone ? ' · ' + item.phone : ''}</p></div>
            <CoreRecordReader recordType="entity" recordId={item.id} title={item.name} />
            {canWrite && <><Button type="button" size="icon" variant="ghost" aria-label={'Editar ' + item.name} onClick={() => edit(item)}><Pencil className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label={'Eliminar ' + item.name} onClick={() => void remove(item.id)}><Trash2 className="h-4 w-4" /></Button></>}
          </CardContent></Card>)}
        </section>
      </>}
    </div>
  );
}
