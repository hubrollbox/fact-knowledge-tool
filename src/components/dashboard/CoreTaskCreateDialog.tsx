import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { toast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';

type CoreProject = { id: string; name: string };
type CoreAssignee = { user_id: string; display_name: string; workspace_role: 'owner' | 'editor' };

export function CoreTaskCreateDialog() {
  const { workspace, isLoading: workspaceLoading } = useModuloActivo();
  const { canWrite, isLoading: roleLoading } = useWorkspaceRole();
  const [open, setOpen] = useState(false);
  const [assignees, setAssignees] = useState<CoreAssignee[]>([]);
  const [projects, setProjects] = useState<CoreProject[]>([]);
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [assignedTo, setAssignedTo] = useState('unassigned');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<'low' | 'normal' | 'high'>('normal');
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const openDialog = () => {
      if (canWrite) setOpen(true);
    };
    window.addEventListener('fkt:open-core-task-dialog', openDialog);
    return () => window.removeEventListener('fkt:open-core-task-dialog', openDialog);
  }, [canWrite]);

  useEffect(() => {
    if (!open || !workspace?.id) return;
    let cancelled = false;
    setLoadingOptions(true);
    Promise.all([
      supabase.rpc('fkt_core_task_assignees', { _workspace_id: workspace.id }),
      supabase.from('core_projects').select('id,name').eq('workspace_id', workspace.id).not('status', 'in', '(completed,archived)').order('name'),
    ]).then(([assigneeResult, projectResult]) => {
      if (cancelled) return;
      if (assigneeResult.error) throw assigneeResult.error;
      if (projectResult.error) throw projectResult.error;
      setAssignees((assigneeResult.data ?? []) as CoreAssignee[]);
      setProjects(projectResult.data ?? []);
    }).catch(error => {
      if (!cancelled) toast({ title: 'Não foi possível carregar as opções da tarefa', description: error instanceof Error ? error.message : 'Tente novamente.', variant: 'destructive' });
    }).finally(() => {
      if (!cancelled) setLoadingOptions(false);
    });
    return () => { cancelled = true; };
  }, [open, workspace?.id]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setDueDate('');
    setPriority('normal');
    setAssignedTo('unassigned');
    setSelectedProjectIds([]);
  };

  const createTask = async () => {
    if (!workspace?.id || !canWrite || !title.trim() || saving) return;
    const workspaceId = workspace.id;
    setSaving(true);
    try {
      const { data, error } = await supabase.from('core_tasks').insert({
        workspace_id: workspaceId,
        title: title.trim(),
        description: description.trim() || null,
        due_date: dueDate || null,
        priority,
        assigned_to: assignedTo === 'unassigned' ? null : assignedTo,
      }).select('id').single();
      if (error) throw error;
      if (!data) throw new Error('A tarefa foi criada sem devolver o identificador.');
      if (selectedProjectIds.length) {
        const { error: linksError } = await supabase.rpc('save_core_task_projects', {
          p_workspace_id: workspaceId, p_task_id: data.id, p_project_ids: selectedProjectIds,
        });
        if (linksError) throw linksError;
      }
      toast({ title: 'Tarefa criada' });
      window.dispatchEvent(new Event('fkt:core-tasks-changed'));
      resetForm();
      setOpen(false);
    } catch (error) {
      toast({ title: 'Não foi possível criar a tarefa', description: error instanceof Error ? error.message : 'Tente novamente.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={nextOpen => { setOpen(nextOpen); if (!nextOpen) resetForm(); }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nova tarefa</DialogTitle>
          <DialogDescription>Crie uma tarefa partilhada no workspace, com prazo, responsável e projecto opcional.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="global-core-task-title">Tarefa</Label>
            <Input id="global-core-task-title" value={title} maxLength={180} placeholder="O que é necessário fazer?" onChange={event => setTitle(event.target.value)} autoFocus />
          </div>
          <div className="space-y-1">
            <Label htmlFor="global-core-task-description">Descrição (opcional)</Label>
            <Textarea id="global-core-task-description" value={description} onChange={event => setDescription(event.target.value)} rows={3} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="global-core-task-date">Prazo (opcional)</Label>
              <Input id="global-core-task-date" type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Responsável (opcional)</Label>
              <Select value={assignedTo} onValueChange={setAssignedTo}>
                <SelectTrigger><SelectValue placeholder="Sem responsável" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Sem responsável</SelectItem>
                  {assignees.map(person => <SelectItem key={person.user_id} value={person.user_id}>{person.display_name} · {person.workspace_role === 'owner' ? 'Owner' : 'Editor'}</SelectItem>)}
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
          {projects.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Projectos associados (opcional)</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {projects.map(project => <label key={project.id} className="flex items-center gap-2 text-sm"><Checkbox checked={selectedProjectIds.includes(project.id)} onCheckedChange={checked => setSelectedProjectIds(current => checked === true ? [...current, project.id] : current.filter(id => id !== project.id))} />{project.name}</label>)}
              </div>
            </fieldset>
          )}
          {loadingOptions && <p className="text-xs text-muted-foreground">A carregar responsáveis e projectos…</p>}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button type="button" onClick={() => void createTask()} disabled={!title.trim() || saving || workspaceLoading || roleLoading || !workspace?.id || !canWrite}>
            <Plus className="mr-2 h-4 w-4" />{saving ? 'A criar…' : 'Criar tarefa'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
