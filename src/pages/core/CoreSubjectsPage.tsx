import { CoreRecordReader } from '@/components/core/CoreRecordReader';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { toast } from 'sonner';
import type { Database } from '@/integrations/supabase/types';

type Subject = Database['public']['Tables']['core_subjects']['Row'];
type EntityOption = Pick<Database['public']['Tables']['core_entities']['Row'], 'id' | 'name'>;
type ProjectOption = Pick<Database['public']['Tables']['core_projects']['Row'], 'id' | 'name'>;
type TaskOption = Pick<Database['public']['Tables']['core_tasks']['Row'], 'id' | 'title'>;
type SubjectStatus = 'open' | 'in_progress' | 'on_hold' | 'closed' | 'archived';
type SubjectType = 'general' | 'client' | 'project' | 'legal' | 'operational';

const emptyForm = {
  title: '', description: '', subject_type: 'general' as SubjectType,
  status: 'open' as SubjectStatus, reference_code: '', start_date: '', due_date: '',
};
const statusLabels: Record<SubjectStatus, string> = {
  open: 'Aberto', in_progress: 'Em curso', on_hold: 'Em espera',
  closed: 'Concluído', archived: 'Arquivado',
};
const typeLabels: Record<SubjectType, string> = {
  general: 'Geral', client: 'Cliente', project: 'Projecto',
  legal: 'Jurídico', operational: 'Operacional',
};

export default function CoreSubjectsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { workspace } = useModuloActivo();
  const { canWrite } = useWorkspaceRole();
  const [items, setItems] = useState<Subject[]>([]);
  const [entities, setEntities] = useState<EntityOption[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [tasks, setTasks] = useState<TaskOption[]>([]);
  const [entityIds, setEntityIds] = useState<string[]>([]);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [taskIds, setTaskIds] = useState<string[]>([]);
  const [links, setLinks] = useState<Record<string, { entities: string[]; projects: string[]; tasks: string[] }>>({});
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const requestId = useRef(0);
  const activeWorkspaceId = useRef(workspace?.id);
  activeWorkspaceId.current = workspace?.id;

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current;
    const workspaceId = workspace?.id;
    if (!workspaceId) {
      setItems([]); setEntities([]); setProjects([]); setTasks([]); setLinks({});
      setLoading(false);
      return;
    }
    setLoading(true);
    setItems([]); setEntities([]); setProjects([]); setTasks([]); setLinks({});
    const [subjectsRes, entitiesRes, projectsRes, tasksRes, entityLinksRes, projectLinksRes, taskLinksRes] = await Promise.all([
      supabase.from('core_subjects').select('*').eq('workspace_id', workspaceId).order('updated_at', { ascending: false }),
      supabase.from('core_entities').select('id,name').eq('workspace_id', workspaceId).order('name'),
      supabase.from('core_projects').select('id,name').eq('workspace_id', workspaceId).order('name'),
      supabase.from('core_tasks').select('id,title').eq('workspace_id', workspaceId).order('created_at', { ascending: false }),
      supabase.from('core_subject_entities').select('subject_id,entity_id').eq('workspace_id', workspaceId),
      supabase.from('core_subject_projects').select('subject_id,project_id').eq('workspace_id', workspaceId),
      supabase.from('core_subject_tasks').select('subject_id,task_id').eq('workspace_id', workspaceId),
    ]);
    if (currentRequest !== requestId.current) return;
    if (subjectsRes.error) toast.error('Não foi possível carregar os assuntos: ' + subjectsRes.error.message);
    else setItems(subjectsRes.data ?? []);
    if (entitiesRes.error) toast.error('Não foi possível carregar as entidades.');
    else setEntities(entitiesRes.data ?? []);
    if (projectsRes.error) toast.error('Não foi possível carregar os projectos.');
    else setProjects(projectsRes.data ?? []);
    if (tasksRes.error) toast.error('Não foi possível carregar as tarefas.');
    else setTasks(tasksRes.data ?? []);
    if (entityLinksRes.error || projectLinksRes.error || taskLinksRes.error) {
      toast.error('Não foi possível carregar todas as relações dos assuntos.');
    } else {
      const next: Record<string, { entities: string[]; projects: string[]; tasks: string[] }> = {};
      const get = (id: string) => next[id] ??= { entities: [], projects: [], tasks: [] };
      (entityLinksRes.data ?? []).forEach(link => get(link.subject_id).entities.push(link.entity_id));
      (projectLinksRes.data ?? []).forEach(link => get(link.subject_id).projects.push(link.project_id));
      (taskLinksRes.data ?? []).forEach(link => get(link.subject_id).tasks.push(link.task_id));
      setLinks(next);
    }
    setLoading(false);
  }, [workspace?.id]);

  useEffect(() => { void load(); }, [load]);

  const reset = () => {
    setEditing(null); setForm(emptyForm); setFormOpen(false);
    setEntityIds([]); setProjectIds([]); setTaskIds([]);
  };

  useEffect(() => {
    if (location.hash !== '#novo-assunto' || !canWrite) return;
    setEditing(null);
    setForm(emptyForm);
    setEntityIds([]);
    setProjectIds([]);
    setTaskIds([]);
    setFormOpen(true);
    navigate(`${location.pathname}${location.search}`, { replace: true });
  }, [canWrite, location.hash, location.key, location.pathname, location.search, navigate]);
  const toggle = (values: string[], setter: (next: string[]) => void, id: string, checked: boolean) => {
    setter(checked ? [...values, id] : values.filter(value => value !== id));
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspace?.id || !form.title.trim() || !canWrite) return;
    const workspaceId = workspace.id;
    setSaving(true);
    try {
      const { error } = await supabase.rpc('save_core_subject_with_links_and_dates', {
        p_workspace_id: workspaceId,
        p_subject_id: editing,
        p_title: form.title.trim(),
        p_description: form.description.trim() || null,
        p_subject_type: form.subject_type,
        p_status: form.status,
        p_reference_code: form.reference_code.trim() || null,
        p_start_date: form.start_date || null,
        p_due_date: form.due_date || null,
        p_entity_ids: entityIds,
        p_project_ids: projectIds,
        p_task_ids: taskIds,
      });
      if (error) throw error;
      toast.success(editing ? 'Assunto actualizado.' : 'Assunto criado.');
      if (activeWorkspaceId.current === workspaceId) { reset(); await load(); }
    } catch (error) {
      toast.error('Não foi possível guardar o assunto e as relações: ' + (error instanceof Error ? error.message : 'Erro inesperado.'));
    } finally {
      setSaving(false);
    }
  };

  const edit = (item: Subject) => {
    setEditing(item.id);
    setFormOpen(true);
    setForm({
      title: item.title, description: item.description ?? '',
      subject_type: item.subject_type as SubjectType, status: item.status as SubjectStatus,
      reference_code: item.reference_code ?? '',
      start_date: item.start_date ?? '', due_date: item.due_date ?? '',
    });
    setEntityIds(links[item.id]?.entities ?? []);
    setProjectIds(links[item.id]?.projects ?? []);
    setTaskIds(links[item.id]?.tasks ?? []);
  };

  const remove = async (id: string) => {
    if (!workspace?.id || !canWrite || !window.confirm('Eliminar este assunto e as respectivas relações?')) return;
    const workspaceId = workspace.id;
    const { error } = await supabase.from('core_subjects').delete().eq('id', id).eq('workspace_id', workspaceId);
    if (error) toast.error('Não foi possível eliminar o assunto: ' + error.message);
    else if (activeWorkspaceId.current === workspaceId) {
      toast.success('Assunto eliminado.');
      if (editing === id) reset();
      await load();
    }
  };

  const filteredItems = items.filter(item => {
    const itemLinks = links[item.id] ?? { entities: [], projects: [], tasks: [] };
    const related = [
      ...entities.filter(value => itemLinks.entities.includes(value.id)).map(value => value.name),
      ...projects.filter(value => itemLinks.projects.includes(value.id)).map(value => value.name),
      ...tasks.filter(value => itemLinks.tasks.includes(value.id)).map(value => value.title),
    ];
    return [item.title, item.description, item.reference_code, statusLabels[item.status as SubjectStatus], typeLabels[item.subject_type as SubjectType], ...related].some(value => value?.toLocaleLowerCase('pt-PT').includes(search.trim().toLocaleLowerCase('pt-PT')));
  });

  const relationList = <T extends { id: string }>(
    title: string, values: T[], selected: string[], setter: (next: string[]) => void,
    getLabel: (value: T) => string, emptyLabel: string
  ) => (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{title}</legend>
      {values.length === 0 ? <p className="text-xs text-muted-foreground">{emptyLabel}</p> : (
        <div className="grid gap-2 sm:grid-cols-2">
          {values.map(value => (
            <label key={value.id} className="flex items-center gap-2 text-sm">
              <Checkbox checked={selected.includes(value.id)}
                onCheckedChange={checked => toggle(selected, setter, value.id, checked === true)} />
              <span>{getLabel(value)}</span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Assuntos" description="Acompanhe temas e dossiers transversais do espaço de trabalho."
        breadcrumbs={[{ label: 'FKT Core', href: '/dashboard' }, { label: 'Assuntos' }]} />
      {!workspace ? <p className="text-sm text-muted-foreground">Seleccione ou configure um espaço de trabalho para gerir assuntos.</p> : <>
        <div className="flex justify-end"><Button type="button" disabled={!canWrite} onClick={() => { reset(); setFormOpen(true); }}><Plus className="mr-2 h-4 w-4" />Novo assunto</Button></div>
        <Dialog open={formOpen} onOpenChange={open => { if (!open) reset(); else setFormOpen(true); }}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>{editing ? 'Editar assunto' : 'Novo assunto'}</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="core-subject-title">Título *</Label><Input id="core-subject-title" required maxLength={180} value={form.title} onChange={e => setForm(v => ({ ...v, title: e.target.value }))} /></div>
              <div className="space-y-2"><Label htmlFor="core-subject-reference">Referência</Label><Input id="core-subject-reference" value={form.reference_code} onChange={e => setForm(v => ({ ...v, reference_code: e.target.value }))} /></div>
              <div className="space-y-2"><Label>Tipo</Label><Select value={form.subject_type} onValueChange={v => setForm(f => ({ ...f, subject_type: v as SubjectType }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(typeLabels).map(([value,label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-2"><Label>Estado</Label><Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as SubjectStatus }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(statusLabels).map(([value,label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-2"><Label htmlFor="core-subject-start-date">Data de início</Label><Input id="core-subject-start-date" type="date" value={form.start_date} onChange={e => setForm(v => ({ ...v, start_date: e.target.value }))} /></div>
              <div className="space-y-2"><Label htmlFor="core-subject-due-date">Data-limite</Label><Input id="core-subject-due-date" type="date" min={form.start_date || undefined} value={form.due_date} onChange={e => setForm(v => ({ ...v, due_date: e.target.value }))} /></div>
              <div className="space-y-2 md:col-span-2"><Label htmlFor="core-subject-description">Descrição</Label><Textarea id="core-subject-description" rows={3} value={form.description} onChange={e => setForm(v => ({ ...v, description: e.target.value }))} /></div>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {relationList('Entidades', entities, entityIds, setEntityIds, value => value.name, 'Ainda não existem entidades.')}
              {relationList('Projectos', projects, projectIds, setProjectIds, value => value.name, 'Ainda não existem projectos.')}
              {relationList('Tarefas', tasks, taskIds, setTaskIds, value => value.title, 'Ainda não existem tarefas.')}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={!canWrite || saving || !form.title.trim()}><Plus className="mr-2 h-4 w-4" />{saving ? 'A guardar…' : editing ? 'Guardar alterações' : 'Criar assunto'}</Button>
              {editing && <Button type="button" variant="outline" onClick={reset}>Cancelar</Button>}
            </div>
            </form>
          </DialogContent>
        </Dialog>
        <section className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><h2 className="font-semibold">Assuntos do espaço de trabalho</h2><span className="text-sm text-muted-foreground">{filteredItems.length} de {items.length}</span></div>
          <Input type="search" aria-label="Pesquisar assuntos" placeholder="Pesquisar por título, referência, estado ou relação…" value={search} onChange={event => setSearch(event.target.value)} />
          {loading ? <p className="text-sm text-muted-foreground">A carregar…</p> : items.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Ainda não existem assuntos neste espaço de trabalho.</p> : filteredItems.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Não foram encontrados assuntos para esta pesquisa.</p> : filteredItems.map(item => {
            const itemLinks = links[item.id] ?? { entities: [], projects: [], tasks: [] };
            const related = [
              ...entities.filter(value => itemLinks.entities.includes(value.id)).map(value => value.name),
              ...projects.filter(value => itemLinks.projects.includes(value.id)).map(value => value.name),
              ...tasks.filter(value => itemLinks.tasks.includes(value.id)).map(value => value.title),
            ];
            return <Card key={item.id}><CardContent className="flex items-start gap-3 p-4">
              <BookOpen className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><p className="font-medium">{item.title}</p><span className="rounded bg-muted px-2 py-0.5 text-xs">{statusLabels[item.status as SubjectStatus] ?? item.status}</span></div>
                <p className="mt-1 text-xs text-muted-foreground">{typeLabels[item.subject_type as SubjectType] ?? item.subject_type}{item.reference_code ? ' · ' + item.reference_code : ''}</p>
                {(item.start_date || item.due_date) && <p className="mt-2 text-xs text-muted-foreground">{item.start_date ? 'Início: ' + new Date(item.start_date + 'T00:00:00').toLocaleDateString('pt-PT') : ''}{item.start_date && item.due_date ? ' · ' : ''}{item.due_date ? 'Data-limite: ' + new Date(item.due_date + 'T00:00:00').toLocaleDateString('pt-PT') : ''}</p>}
                {item.description && <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>}
                {related.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Relacionados: {related.join(' · ')}</p>}
              </div>
              <CoreRecordReader recordType="subject" recordId={item.id} title={item.title} />
              {canWrite && <div className="flex shrink-0 gap-1"><Button type="button" size="icon" variant="ghost" aria-label={'Editar ' + item.title} onClick={() => edit(item)}><Pencil className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label={'Eliminar ' + item.title} onClick={() => void remove(item.id)}><Trash2 className="h-4 w-4" /></Button></div>}
            </CardContent></Card>;
          })}
        </section>
      </>}
    </div>
  );
}
