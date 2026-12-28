import { CoreRecordReader } from '@/components/core/CoreRecordReader';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { FormEvent } from 'react';
import { FolderKanban, Pencil, Plus, Trash2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { toast } from 'sonner';
import type { Database } from '@/integrations/supabase/types';

type Project = Database['public']['Tables']['core_projects']['Row'];
type EntityOption = Pick<Database['public']['Tables']['core_entities']['Row'], 'id' | 'name'>;
type ProjectStatus = 'planned' | 'active' | 'on_hold' | 'completed' | 'archived';
const emptyForm = { name: '', description: '', status: 'active' as ProjectStatus, start_date: '', due_date: '' };
const statusLabels: Record<ProjectStatus, string> = { planned: 'Planeado', active: 'Activo', on_hold: 'Em pausa', completed: 'Concluído', archived: 'Arquivado' };

export default function CoreProjectsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { workspace } = useModuloActivo();
  const { canWrite } = useWorkspaceRole();
  const [items, setItems] = useState<Project[]>([]);
  const loadRequestId = useRef(0);
  const activeWorkspaceId = useRef(workspace?.id);
  activeWorkspaceId.current = workspace?.id;
  const [entities, setEntities] = useState<EntityOption[]>([]);
  const [selectedEntityIds, setSelectedEntityIds] = useState<string[]>([]);
  const [entityLinks, setEntityLinks] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    if (!workspace?.id) { setItems([]); setEntities([]); setEntityLinks({}); setLoading(false); return; }
    setLoading(true);
    setItems([]); setEntities([]); setEntityLinks({});
    const [projectsResult, entitiesResult, linksResult] = await Promise.all([
      supabase.from('core_projects').select('*').eq('workspace_id', workspace.id).order('created_at', { ascending: false }),
      supabase.from('core_entities').select('id,name').eq('workspace_id', workspace.id).order('name'),
      supabase.from('core_project_entities').select('project_id,entity_id').eq('workspace_id', workspace.id),
    ]);
    if (requestId !== loadRequestId.current) return;
    if (projectsResult.error) toast.error('Não foi possível carregar os projectos: ' + projectsResult.error.message);
    else setItems(projectsResult.data ?? []);
    if (entitiesResult.error) toast.error('Não foi possível carregar as entidades: ' + entitiesResult.error.message);
    else setEntities(entitiesResult.data ?? []);
    if (linksResult.error) toast.error('Não foi possível carregar as associações: ' + linksResult.error.message);
    else {
      const links: Record<string, string[]> = {};
      (linksResult.data ?? []).forEach(link => { (links[link.project_id] ??= []).push(link.entity_id); });
      setEntityLinks(links);
    }
    setLoading(false);
  }, [workspace?.id]);

  useEffect(() => { void load(); }, [load]);

  const reset = () => { setEditing(null); setForm(emptyForm); setSelectedEntityIds([]); setFormOpen(false); };
  useEffect(() => {
    if (location.hash !== '#novo-projecto' || !canWrite) return;
    setEditing(null);
    setForm(emptyForm);
    setSelectedEntityIds([]);
    setFormOpen(true);
    navigate(`${location.pathname}${location.search}`, { replace: true });
  }, [canWrite, location.hash, location.key, location.pathname, location.search, navigate]);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspace?.id || !form.name.trim()) return;
    const workspaceId = workspace.id;
    if (form.start_date && form.due_date && form.due_date < form.start_date) { toast.error('A data final não pode anteceder a data de início.'); return; }
    setSaving(true);
    try {
      const { error } = await supabase.rpc('save_core_project_with_entities', {
        p_workspace_id: workspaceId,
        p_project_id: editing,
        p_name: form.name.trim(),
        p_description: form.description.trim() || null,
        p_status: form.status,
        p_start_date: form.start_date || null,
        p_due_date: form.due_date || null,
        p_entity_ids: selectedEntityIds,
      });
      if (error) throw error;
      toast.success(editing ? 'Projecto actualizado.' : 'Projecto criado.');
      if (activeWorkspaceId.current === workspaceId) { reset(); await load(); }
    } catch (error) {
      toast.error('Não foi possível guardar o projecto e as entidades associadas: ' + (error instanceof Error ? error.message : 'Erro inesperado.'));
    } finally {
      setSaving(false);
    }
  };

  const edit = (item: Project) => { setEditing(item.id); setFormOpen(true); setForm({ name: item.name, description: item.description ?? '', status: item.status as ProjectStatus, start_date: item.start_date ?? '', due_date: item.due_date ?? '' }); setSelectedEntityIds(entityLinks[item.id] ?? []); };
  const filteredItems = items.filter(item => [item.name, item.description, statusLabels[item.status as ProjectStatus], ...(entityLinks[item.id] ?? []).map(id => entities.find(entity => entity.id === id)?.name ?? '')].some(value => value?.toLocaleLowerCase('pt-PT').includes(search.trim().toLocaleLowerCase('pt-PT'))));

  const remove = async (id: string) => {
    if (!workspace?.id || !window.confirm('Eliminar este projecto?')) return;
    const workspaceId = workspace.id;
    const { error } = await supabase.from('core_projects').delete().eq('id', id).eq('workspace_id', workspaceId);
    if (error) toast.error('Não foi possível eliminar: ' + error.message);
    else if (activeWorkspaceId.current === workspaceId) { toast.success('Projecto eliminado.'); await load(); }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Projectos" description="Organize o trabalho transversal do espaço de trabalho." breadcrumbs={[{ label: 'FKT Core', href: '/dashboard' }, { label: 'Projectos' }]} />
      {!workspace ? <p className="text-sm text-muted-foreground">Seleccione ou configure um espaço de trabalho para gerir projectos.</p> : <>
        <Dialog open={formOpen} onOpenChange={open => { if (!open) reset(); else setFormOpen(true); }}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>{editing ? 'Editar projecto' : 'Novo projecto'}</DialogTitle></DialogHeader>
            <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="core-project-name">Nome *</Label><Input id="core-project-name" required maxLength={180} value={form.name} onChange={e => setForm(v => ({ ...v, name: e.target.value }))} /></div>
          <div className="space-y-2"><Label>Estado</Label><Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as ProjectStatus }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(statusLabels).map(([value,label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label htmlFor="core-project-start">Data de início</Label><Input id="core-project-start" type="date" value={form.start_date} onChange={e => setForm(v => ({ ...v, start_date: e.target.value }))} /></div>
          <div className="space-y-2"><Label htmlFor="core-project-due">Data prevista de conclusão</Label><Input id="core-project-due" type="date" value={form.due_date} onChange={e => setForm(v => ({ ...v, due_date: e.target.value }))} /></div>
          <div className="space-y-2 md:col-span-2"><Label htmlFor="core-project-description">Descrição</Label><Textarea id="core-project-description" rows={3} value={form.description} onChange={e => setForm(v => ({ ...v, description: e.target.value }))} /></div>
          <fieldset className="space-y-2 md:col-span-2"><legend className="text-sm font-medium">Entidades associadas</legend><p className="text-xs text-muted-foreground">Uma entidade pode participar em vários projectos; a associação não cria uma hierarquia obrigatória.</p>{entities.length === 0 ? <p className="text-sm text-muted-foreground">Registe primeiro as entidades para as poder associar.</p> : <div className="grid gap-2 sm:grid-cols-2">{entities.map(entity => <label key={entity.id} className="flex items-center gap-2 rounded-md border p-2 text-sm"><Checkbox checked={selectedEntityIds.includes(entity.id)} onCheckedChange={checked => setSelectedEntityIds(current => checked === true ? [...new Set([...current, entity.id])] : current.filter(id => id !== entity.id))} />{entity.name}</label>)}</div>}</fieldset>
          <div className="flex gap-2 md:col-span-2"><Button type="submit" disabled={!canWrite || saving || !form.name.trim()}><Plus className="mr-2 h-4 w-4" />{saving ? 'A guardar…' : editing ? 'Guardar alterações' : 'Criar projecto'}</Button>{editing && <Button type="button" variant="outline" onClick={reset}>Cancelar</Button>}</div>
        </form></DialogContent></Dialog>
        <section className="space-y-3"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><h2 className="font-semibold">Projectos</h2><span className="text-sm text-muted-foreground">{filteredItems.length} de {items.length}</span></div>
          <Input type="search" aria-label="Pesquisar projectos" placeholder="Pesquisar por nome, descrição, estado ou entidade…" value={search} onChange={event => setSearch(event.target.value)} />
          {loading ? <p className="text-sm text-muted-foreground">A carregar…</p> : items.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Ainda não existem projectos neste espaço de trabalho.</p> : filteredItems.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Não foram encontrados projectos para esta pesquisa.</p> : filteredItems.map(item => <Card key={item.id}><CardContent className="flex items-center gap-3 p-4"><FolderKanban className="h-5 w-5 text-muted-foreground" /><div className="min-w-0 flex-1"><p className="font-medium">{item.name}</p><p className="text-sm text-muted-foreground">{statusLabels[item.status as ProjectStatus]}{item.due_date ? ' · Até ' + new Date(item.due_date + 'T00:00:00').toLocaleDateString('pt-PT') : ''}</p>{item.description && <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>}{(entityLinks[item.id]?.length ?? 0) > 0 && <p className="mt-1 text-xs text-muted-foreground">Entidades: {(entityLinks[item.id] ?? []).map(id => entities.find(entity => entity.id === id)?.name).filter(Boolean).join(', ')}</p>}</div><CoreRecordReader recordType="project" recordId={item.id} title={item.name} />{canWrite && <><Button type="button" size="icon" variant="ghost" aria-label={'Editar ' + item.name} onClick={() => edit(item)}><Pencil className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label={'Eliminar ' + item.name} onClick={() => void remove(item.id)}><Trash2 className="h-4 w-4" /></Button></>}</CardContent></Card>)}
        </section>
      </>}
    </div>
  );
}
