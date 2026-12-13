import { useCallback, useEffect, useState } from 'react';
import { FolderKanban, Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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

type Project = Database['public']['Tables']['core_projects']['Row'];
type ProjectStatus = 'planned' | 'active' | 'on_hold' | 'completed' | 'archived';
const emptyForm = { name: '', description: '', status: 'active' as ProjectStatus, start_date: '', due_date: '' };
const statusLabels: Record<ProjectStatus, string> = { planned: 'Planeado', active: 'Activo', on_hold: 'Em pausa', completed: 'Concluído', archived: 'Arquivado' };

export default function CoreProjectsPage() {
  const { user } = useAuth();
  const { workspace } = useModuloActivo();
  const { canWrite } = useWorkspaceRole();
  const [items, setItems] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const load = useCallback(async () => {
    if (!workspace?.id) { setItems([]); setLoading(false); return; }
    setLoading(true);
    const { data, error } = await supabase.from('core_projects').select('*').eq('workspace_id', workspace.id).order('created_at', { ascending: false });
    if (error) toast.error('Não foi possível carregar os projectos: ' + error.message);
    else setItems(data ?? []);
    setLoading(false);
  }, [workspace?.id]);

  useEffect(() => { void load(); }, [load]);

  const reset = () => { setEditing(null); setForm(emptyForm); };
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspace?.id || !user || !form.name.trim()) return;
    if (form.start_date && form.due_date && form.due_date < form.start_date) { toast.error('A data final não pode anteceder a data de início.'); return; }
    setSaving(true);
    const payload = { name: form.name.trim(), description: form.description.trim() || null, status: form.status, start_date: form.start_date || null, due_date: form.due_date || null };
    const result = editing
      ? await supabase.from('core_projects').update(payload).eq('id', editing).eq('workspace_id', workspace.id)
      : await supabase.from('core_projects').insert({ ...payload, workspace_id: workspace.id, created_by: user.id });
    if (result.error) toast.error('Não foi possível guardar o projecto: ' + result.error.message);
    else { toast.success(editing ? 'Projecto actualizado.' : 'Projecto criado.'); reset(); await load(); }
    setSaving(false);
  };

  const edit = (item: Project) => { setEditing(item.id); setForm({ name: item.name, description: item.description ?? '', status: item.status as ProjectStatus, start_date: item.start_date ?? '', due_date: item.due_date ?? '' }); };
  const remove = async (id: string) => {
    if (!workspace?.id || !window.confirm('Eliminar este projecto?')) return;
    const { error } = await supabase.from('core_projects').delete().eq('id', id).eq('workspace_id', workspace.id);
    if (error) toast.error('Não foi possível eliminar: ' + error.message);
    else { toast.success('Projecto eliminado.'); await load(); }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Projectos" description="Organize o trabalho transversal do espaço de trabalho." breadcrumbs={[{ label: 'FKT Core', href: '/dashboard' }, { label: 'Projectos' }]} />
      {!workspace ? <p className="text-sm text-muted-foreground">Seleccione ou configure um espaço de trabalho para gerir projectos.</p> : <>
        <Card><CardContent className="p-4"><form onSubmit={save} className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2 md:col-span-2"><h2 className="font-semibold">{editing ? 'Editar projecto' : 'Novo projecto'}</h2></div>
          <div className="space-y-2"><Label htmlFor="core-project-name">Nome *</Label><Input id="core-project-name" required maxLength={180} value={form.name} onChange={e => setForm(v => ({ ...v, name: e.target.value }))} /></div>
          <div className="space-y-2"><Label>Estado</Label><Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as ProjectStatus }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(statusLabels).map(([value,label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label htmlFor="core-project-start">Data de início</Label><Input id="core-project-start" type="date" value={form.start_date} onChange={e => setForm(v => ({ ...v, start_date: e.target.value }))} /></div>
          <div className="space-y-2"><Label htmlFor="core-project-due">Data prevista de conclusão</Label><Input id="core-project-due" type="date" value={form.due_date} onChange={e => setForm(v => ({ ...v, due_date: e.target.value }))} /></div>
          <div className="space-y-2 md:col-span-2"><Label htmlFor="core-project-description">Descrição</Label><Textarea id="core-project-description" rows={3} value={form.description} onChange={e => setForm(v => ({ ...v, description: e.target.value }))} /></div>
          <div className="flex gap-2 md:col-span-2"><Button type="submit" disabled={!canWrite || saving || !form.name.trim()}><Plus className="mr-2 h-4 w-4" />{saving ? 'A guardar…' : editing ? 'Guardar alterações' : 'Criar projecto'}</Button>{editing && <Button type="button" variant="outline" onClick={reset}>Cancelar</Button>}</div>
        </form></CardContent></Card>
        <section className="space-y-3"><div className="flex items-center justify-between"><h2 className="font-semibold">Projectos</h2><span className="text-sm text-muted-foreground">{items.length}</span></div>
          {loading ? <p className="text-sm text-muted-foreground">A carregar…</p> : items.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Ainda não existem projectos neste espaço de trabalho.</p> : items.map(item => <Card key={item.id}><CardContent className="flex items-center gap-3 p-4"><FolderKanban className="h-5 w-5 text-muted-foreground" /><div className="min-w-0 flex-1"><p className="font-medium">{item.name}</p><p className="text-sm text-muted-foreground">{statusLabels[item.status as ProjectStatus]}{item.due_date ? ' · Até ' + new Date(item.due_date + 'T00:00:00').toLocaleDateString('pt-PT') : ''}</p>{item.description && <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>}</div>{canWrite && <><Button type="button" size="icon" variant="ghost" aria-label={'Editar ' + item.name} onClick={() => edit(item)}><Pencil className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label={'Eliminar ' + item.name} onClick={() => void remove(item.id)}><Trash2 className="h-4 w-4" /></Button></>}</CardContent></Card>)}
        </section>
      </>}
    </div>
  );
}
