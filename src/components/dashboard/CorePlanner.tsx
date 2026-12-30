import { CoreRecordReader } from '@/components/core/CoreRecordReader';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Check, Circle, Plus, Trash2, FolderKanban } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { toast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type CoreTask = {
  id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  priority: 'low' | 'normal' | 'high';
  status: 'open' | 'in_progress' | 'done';
  created_at: string;
  assigned_to: string | null;
};

type CoreProject = { id: string; name: string };

type CoreAssignee = {
  user_id: string;
  display_name: string;
  workspace_role: 'owner' | 'editor';
};

const priorityLabels = { low: 'Baixa', normal: 'Normal', high: 'Alta' };

function formatTaskCountdown(dueDate: string, now: number) {
  const [year, month, day] = dueDate.split('-').map(Number);
  const deadline = new Date(year, month - 1, day, 23, 59, 59).getTime();
  const difference = deadline - now;
  const totalSeconds = Math.floor(Math.abs(difference) / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const remaining = [
    days > 0 ? days + 'd' : null,
    String(hours).padStart(2, '0') + 'h',
    String(minutes).padStart(2, '0') + 'm',
    String(seconds).padStart(2, '0') + 's',
  ].filter(Boolean).join(' ');

  if (difference < 0) return 'Prazo ultrapassado há ' + remaining;
  if (difference < 60000) return 'Prazo a terminar';
  return 'Faltam ' + remaining;
}

export function CorePlanner() {
  const location = useLocation();
  const taskTitleRef = useRef<HTMLInputElement | null>(null);
  const { workspace, isLoading: workspaceLoading } = useModuloActivo();
  const { canWrite, isLoading: roleLoading } = useWorkspaceRole();
  const [tasks, setTasks] = useState<CoreTask[]>([]);
  const [assignees, setAssignees] = useState<CoreAssignee[]>([]);
  const [projects, setProjects] = useState<CoreProject[]>([]);
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [editingProjectsFor, setEditingProjectsFor] = useState<string | null>(null);
  const [taskProjectIds, setTaskProjectIds] = useState<Record<string, string[]>>({});
  const [assignedTo, setAssignedTo] = useState('unassigned');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<'low' | 'normal' | 'high'>('normal');
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const loadRequestId = useRef(0);
  const activeWorkspaceId = useRef(workspace?.id);
  activeWorkspaceId.current = workspace?.id;

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (location.hash !== '#nova-tarefa' || !canWrite) return;
    setFormOpen(true);
    const frame = window.requestAnimationFrame(() => {
      taskTitleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      taskTitleRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [canWrite, location.hash, location.key]);

  const loadTasks = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    if (workspaceLoading) return;
    if (!workspace?.id) { setTasks([]); setAssignees([]); setLoadError(null); setLoading(false); return; }
    setLoading(true);
    setLoadError(null);
    setAssignees([]);
    setProjects([]);
    setTaskProjectIds({});
    setAssignedTo('unassigned');
    try {
      const { data, error } = await supabase
        .from('core_tasks')
        .select('id,title,description,due_date,priority,status,created_at,assigned_to')
        .eq('workspace_id', workspace.id)
        .order('status', { ascending: true })
        .order('due_date', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false });
      if (requestId !== loadRequestId.current) return;
      if (error) throw error;
      setTasks((data as CoreTask[] | null) ?? []);
      const [assigneeResult, projectResult, linksResult] = await Promise.all([
        supabase.rpc('fkt_core_task_assignees', { _workspace_id: workspace.id }),
        supabase.from('core_projects').select('id,name').eq('workspace_id', workspace.id).not('status', 'in', '(completed,archived)').order('name'),
        supabase.from('core_task_projects').select('task_id,project_id').eq('workspace_id', workspace.id),
      ]);
      if (assigneeResult.error) throw assigneeResult.error;
      if (projectResult.error) throw projectResult.error;
      if (linksResult.error) throw linksResult.error;
      setAssignees((assigneeResult.data ?? []) as CoreAssignee[]);
      setProjects(projectResult.data ?? []);
      const projectLinks: Record<string, string[]> = {};
      (linksResult.data ?? []).forEach(link => { (projectLinks[link.task_id] ??= []).push(link.project_id); });
      setTaskProjectIds(projectLinks);
      /* legacy assignment query removed */
      const { data: assigneeData, error: assigneeError } = await supabase.rpc('fkt_core_task_assignees', {
        _workspace_id: workspace.id,
      });
      if (assigneeError) throw assigneeError;
      setAssignees((assigneeData ?? []) as CoreAssignee[]);
    } catch (error) {
      if (requestId !== loadRequestId.current) return;
      setLoadError(error instanceof Error ? error.message : 'Ocorreu um erro inesperado.');
      toast({ title: 'Não foi possível carregar as tarefas', description: error instanceof Error ? error.message : 'Tente novamente.', variant: 'destructive' });
    } finally { if (requestId === loadRequestId.current) setLoading(false); }
  }, [workspace?.id, workspaceLoading, canWrite]);

  useEffect(() => {
    void loadTasks();
    return () => { loadRequestId.current += 1; };
  }, [loadTasks]);

  const createTask = async () => {
    if (!workspace?.id || !canWrite || !title.trim() || saving) return;
    const workspaceId = workspace.id;
    setSaving(true);
    try {
      const { error } = await supabase.from('core_tasks').insert({
        workspace_id: workspaceId,
        title: title.trim(),
        description: description.trim() || null,
        due_date: dueDate || null,
        priority,
        assigned_to: assignedTo === 'unassigned' ? null : assignedTo,
      }).select('id').single();
      if (error) throw error;
      if (selectedProjectIds.length) {
        const { error: linksError } = await supabase.rpc('save_core_task_projects', {
          p_workspace_id: workspaceId, p_task_id: data.id, p_project_ids: selectedProjectIds,
        });
        if (linksError) throw linksError;
      }
      toast({ title: 'Tarefa criada' });
      if (activeWorkspaceId.current === workspaceId) {
        setTitle(''); setDescription(''); setDueDate(''); setPriority('normal'); setAssignedTo('unassigned'); setSelectedProjectIds([]); setFormOpen(false);
        await loadTasks();
      }
    } catch (error) {
      toast({ title: 'Não foi possível criar a tarefa', description: error instanceof Error ? error.message : 'Tente novamente.', variant: 'destructive' });
    } finally { setSaving(false); }
  };

  const saveTaskProjects = async (task: CoreTask) => {
    if (!workspace?.id || !canWrite) return;
    const { error } = await supabase.rpc('save_core_task_projects', {
      p_workspace_id: workspace.id, p_task_id: task.id, p_project_ids: taskProjectIds[task.id] ?? [],
    });
    if (error) {
      toast({ title: 'Não foi possível guardar os projectos da tarefa', description: error.message, variant: 'destructive' });
      return;
    }
    setEditingProjectsFor(null);
    toast({ title: 'Projectos da tarefa actualizados' });
  };

  const toggleTask = async (task: CoreTask, checked: boolean) => {
    if (!workspace?.id || !canWrite) return;
    const workspaceId = workspace.id;
    const status = checked ? 'done' : 'open';
    const { data, error } = await supabase.from('core_tasks')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', task.id)
      .eq('workspace_id', workspaceId)
      .select('id')
      .maybeSingle();
    if (error || !data) {
      toast({
        title: 'Não foi possível actualizar a tarefa',
        description: error?.message ?? 'A tarefa não foi encontrada ou já não está disponível para alteração.',
        variant: 'destructive',
      });
      return;
    }
    if (activeWorkspaceId.current === workspaceId) setTasks(current => current.map(item => item.id === task.id ? { ...item, status } : item));
  };

  const assignTask = async (task: CoreTask, assigneeId: string) => {
    if (!workspace?.id || !canWrite) return;
    const workspaceId = workspace.id;
    const assigned_to = assigneeId === 'unassigned' ? null : assigneeId;
    const { data, error } = await supabase.from('core_tasks')
      .update({ assigned_to, updated_at: new Date().toISOString() })
      .eq('id', task.id)
      .eq('workspace_id', workspaceId)
      .select('id')
      .maybeSingle();
    if (error || !data) {
      toast({
        title: 'Não foi possível atribuir a tarefa',
        description: error?.message ?? 'A tarefa não foi encontrada ou já não está disponível para alteração.',
        variant: 'destructive',
      });
      return;
    }
    if (activeWorkspaceId.current === workspaceId) {
      setTasks(current => current.map(item => item.id === task.id ? { ...item, assigned_to } : item));
    }
  };

  const deleteTask = async (task: CoreTask) => {
    if (!workspace?.id || !canWrite) return;
    const workspaceId = workspace.id;
    const { data, error } = await supabase.from('core_tasks')
      .delete()
      .eq('id', task.id)
      .eq('workspace_id', workspaceId)
      .select('id')
      .maybeSingle();
    if (error || !data) {
      toast({
        title: 'Não foi possível eliminar a tarefa',
        description: error?.message ?? 'A tarefa não foi encontrada ou já não está disponível para eliminação.',
        variant: 'destructive',
      });
      return;
    }
    if (activeWorkspaceId.current === workspaceId) setTasks(current => current.filter(item => item.id !== task.id));
    toast({ title: 'Tarefa eliminada' });
  };

  const pending = tasks.filter(task => task.status !== 'done');
  const completed = tasks.filter(task => task.status === 'done');

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Tarefas do workspace</h2>
          <p className="text-sm text-muted-foreground">Tarefas partilhadas do Core, com prazos e contagem decrescente.</p>
        </div>
        <span className="text-sm text-muted-foreground">{pending.length} por concluir</span>
      </div>

      {canWrite && !roleLoading && formOpen && (
        <Card><CardContent className="space-y-3 p-4">
          <div id="nova-tarefa" className="space-y-1">
            <Label htmlFor="core-task-title">Nova tarefa</Label>
            <Input ref={taskTitleRef} id="core-task-title" value={title} maxLength={180} placeholder="O que é necessário fazer?" onChange={event => setTitle(event.target.value)} />
          </div>
          <Textarea value={description} onChange={event => setDescription(event.target.value)} placeholder="Descrição (opcional)" rows={2} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="core-task-date">Prazo (opcional)</Label>
              <Input id="core-task-date" type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Responsável (opcional)</Label>
              <Select value={assignedTo} onValueChange={setAssignedTo}>
                <SelectTrigger><SelectValue placeholder="Sem responsável" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Sem responsável</SelectItem>
                  {assignees.map(person => (
                    <SelectItem key={person.user_id} value={person.user_id}>
                      {person.display_name} · {person.workspace_role === 'owner' ? 'Owner' : 'Editor'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Prioridade</Label>
              <Select value={priority} onValueChange={(value: 'low' | 'normal' | 'high') => setPriority(value)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Baixa</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="high">Alta</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {projects.length > 0 && <fieldset className="space-y-2"><legend className="text-sm font-medium">Projectos associados (opcional)</legend><div className="grid gap-2 sm:grid-cols-2">{projects.map(project => <label key={project.id} className="flex items-center gap-2 text-sm"><Checkbox checked={selectedProjectIds.includes(project.id)} onCheckedChange={checked => setSelectedProjectIds(current => checked === true ? [...current, project.id] : current.filter(id => id !== project.id))} />{project.name}</label>)}</div></fieldset>}
          <div className="flex justify-end">
            <Button onClick={createTask} disabled={!title.trim() || saving}><Plus className="mr-2 h-4 w-4" />Adicionar tarefa</Button>
          </div>
        </CardContent></Card>
      )}

      {loadError && !loading && !workspaceLoading ? (
        <Card role="alert"><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm text-destructive">Não foi possível carregar as tarefas. {loadError}</p>
          <Button variant="outline" size="sm" onClick={() => void loadTasks()}>Tentar novamente</Button>
        </CardContent></Card>
      ) : loading || workspaceLoading || roleLoading ? (
        <div className="h-24 animate-pulse rounded-lg bg-muted" />
      ) : tasks.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Ainda não existem tarefas neste workspace.</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {[...pending, ...completed].map(task => (
            <Card key={task.id}><CardContent className="flex flex-wrap items-start gap-3 p-3">
              {canWrite ? (
                <Checkbox checked={task.status === 'done'} onCheckedChange={value => void toggleTask(task, value === true)} aria-label={task.status === 'done' ? 'Reabrir tarefa' : 'Concluir tarefa'} className="mt-1" />
              ) : (
                task.status === 'done' ? <Check className="mt-1 h-4 w-4 text-muted-foreground" /> : <Circle className="mt-1 h-4 w-4 text-muted-foreground" />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <p className={task.status === 'done' ? 'text-sm text-muted-foreground line-through' : 'text-sm font-medium'}>{task.title}</p>
                {task.description && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{task.description}</p>}
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>Prioridade: {priorityLabels[task.priority]}</span>
                  <span>Responsável: {assignees.find(person => person.user_id === task.assigned_to)?.display_name ?? (task.assigned_to ? 'Membro atribuído' : 'Sem responsável')}</span>
                  {task.due_date && (
                    <span className={task.status === 'done' ? '' : new Date(task.due_date + 'T23:59:59').getTime() < now ? 'font-medium text-destructive' : 'font-medium text-primary'}>
                      {task.status === 'done'
                        ? 'Prazo: ' + new Date(task.due_date + 'T12:00:00').toLocaleDateString('pt-PT')
                        : formatTaskCountdown(task.due_date, now) + ' · ' + new Date(task.due_date + 'T12:00:00').toLocaleDateString('pt-PT')}
                    </span>
                  )}
                </div>
              </div>
              <div className="w-full text-xs text-muted-foreground">
                <span>Projectos: {(taskProjectIds[task.id] ?? []).map(id => projects.find(project => project.id === id)?.name).filter(Boolean).join(', ') || 'Sem projecto associado'}</span>
                {canWrite && <Button variant="ghost" size="sm" className="ml-1 h-7" onClick={() => setEditingProjectsFor(editingProjectsFor === task.id ? null : task.id)}><FolderKanban className="mr-1 h-3 w-3" />Associar projectos</Button>}
                {editingProjectsFor === task.id && <div className="mt-2 space-y-2 rounded-md border p-3">
                  {projects.length === 0 ? <p>Não existem projectos disponíveis.</p> : projects.map(project => <label key={project.id} className="flex items-center gap-2"><Checkbox checked={(taskProjectIds[task.id] ?? []).includes(project.id)} onCheckedChange={checked => setTaskProjectIds(current => ({ ...current, [task.id]: checked === true ? [...(current[task.id] ?? []), project.id] : (current[task.id] ?? []).filter(id => id !== project.id) }))} />{project.name}</label>)}
                  <div className="flex justify-end"><Button size="sm" onClick={() => void saveTaskProjects(task)}>Guardar associações</Button></div>
                </div>}
              </div>
                            <CoreRecordReader recordType="task" recordId={task.id} title={task.title} />
              {canWrite && (
                <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                  <Select value={task.assigned_to ?? 'unassigned'} onValueChange={value => void assignTask(task, value)}>
                    <SelectTrigger className="h-8 w-[190px] max-w-full" aria-label={`Responsável pela tarefa ${task.title}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Sem responsável</SelectItem>
                      {assignees.map(person => (
                        <SelectItem key={person.user_id} value={person.user_id}>
                          {person.display_name} · {person.workspace_role === 'owner' ? 'Owner' : 'Editor'}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button variant="ghost" size="icon" aria-label="Eliminar tarefa" onClick={() => void deleteTask(task)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              )}
            </CardContent></Card>
          ))}
        </div>
      )}
    </section>
  );
}
