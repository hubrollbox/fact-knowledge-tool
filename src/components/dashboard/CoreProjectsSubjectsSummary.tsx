import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { BookOpen, FolderKanban } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardWidgetHeader } from '@/components/dashboard/DashboardWidgetHeader';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { supabase } from '@/integrations/supabase/client';

type Project = { id: string; name: string; status: string; due_date: string | null };
type Subject = { id: string; title: string; status: string; due_date: string | null };

const projectStatus: Record<string, string> = {
  planned: 'Planeado', active: 'Activo', on_hold: 'Em pausa',
  completed: 'Concluído', archived: 'Arquivado',
};
const subjectStatus: Record<string, string> = {
  open: 'Aberto', in_progress: 'Em curso', on_hold: 'Em espera',
  closed: 'Concluído', archived: 'Arquivado',
};
const dateKeyToday = () => {
  const today = new Date();
  return [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
};
const formatDate = (value: string) =>
  new Date(value + 'T12:00:00').toLocaleDateString('pt-PT');
const isPastDue = (value: string | null) => !!value && value < dateKeyToday();

export function CoreProjectsSubjectsSummary() {
  const { workspace, isLoading: workspaceLoading, isError: workspaceError } = useModuloActivo();
  const workspaceId = workspace?.id ?? null;

  const query = useQuery({
    queryKey: ['core-dashboard-projects-subjects', workspaceId],
    enabled: !!workspaceId && !workspaceError,
    queryFn: async () => {
      const [projectsResult, subjectsResult, subjectTasksResult, projectTasksResult] = await Promise.all([
        supabase.from('core_projects')
          .select('id,name,status,due_date')
          .eq('workspace_id', workspaceId!)
          .not('status', 'in', '(completed,archived)')
          .order('due_date', { ascending: true, nullsFirst: false })
          .limit(4),
        supabase.from('core_subjects')
          .select('id,title,status,due_date')
          .eq('workspace_id', workspaceId!)
          .not('status', 'in', '(closed,archived)')
          .order('updated_at', { ascending: false })
          .limit(4),
        supabase.from('core_subject_tasks')
          .select('subject_id,task_id')
          .eq('workspace_id', workspaceId!),
        supabase.from('core_task_projects')
          .select('project_id,task_id')
          .eq('workspace_id', workspaceId!),
      ]);
      if (projectsResult.error) throw projectsResult.error;
      if (subjectsResult.error) throw subjectsResult.error;
      if (subjectTasksResult.error) throw subjectTasksResult.error;
      if (projectTasksResult.error) throw projectTasksResult.error;
      const subjectTaskLinks = subjectTasksResult.data ?? [];
      const projectTaskLinks = projectTasksResult.data ?? [];
      const linkedTaskIds = [...new Set([...subjectTaskLinks.map(link => link.task_id), ...projectTaskLinks.map(link => link.task_id)])];
      const linkedTasksResult = linkedTaskIds.length > 0
        ? await supabase.from('core_tasks').select('id,status,due_date').eq('workspace_id', workspaceId!).in('id', linkedTaskIds)
        : { data: [], error: null };
      if (linkedTasksResult.error) throw linkedTasksResult.error;
      const today = new Date();
      const todayKey = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
      const taskById = new Map((linkedTasksResult.data ?? []).map(task => [task.id, task]));
      const taskCountsBySubject = subjectTaskLinks.reduce<Record<string, { pending: number; completed: number; overdue: number }>>((counts, link) => {
        const current = counts[link.subject_id] ?? { pending: 0, completed: 0, overdue: 0 };
        const task = taskById.get(link.task_id);
        if (task?.status === 'done') current.completed += 1;
        else if (task?.status === 'open' || task?.status === 'in_progress') {
          current.pending += 1;
          if (task.due_date && task.due_date < todayKey) current.overdue += 1;
        }
        counts[link.subject_id] = current;
        return counts;
      }, {});
      const taskCountsByProject = projectTaskLinks.reduce<Record<string, { pending: number; completed: number; overdue: number }>>((counts, link) => {
        const current = counts[link.project_id] ?? { pending: 0, completed: 0, overdue: 0 };
        const task = taskById.get(link.task_id);
        if (task?.status === 'done') current.completed += 1;
        else if (task?.status === 'open' || task?.status === 'in_progress') {
          current.pending += 1;
          if (task.due_date && task.due_date < todayKey) current.overdue += 1;
        }
        counts[link.project_id] = current;
        return counts;
      }, {});
      return {
        projects: (projectsResult.data ?? []) as Project[],
        subjects: (subjectsResult.data ?? []) as Subject[],
        taskCountsBySubject,
        taskCountsByProject,
      };
    },
    staleTime: 30_000,
  });

  return (
    <section className="col-span-full space-y-3" aria-label="Projectos e assuntos">
      <DashboardWidgetHeader title="Projectos e assuntos" icon={<FolderKanban className="h-4 w-4" />} />
      {workspaceLoading || query.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="h-40 animate-pulse rounded-lg bg-muted" />
          <div className="h-40 animate-pulse rounded-lg bg-muted" />
        </div>
      ) : workspaceError ? (
        <Card role="alert"><CardContent className="p-4 text-sm text-muted-foreground">Não foi possível confirmar o workspace activo.</CardContent></Card>
      ) : !workspaceId ? (
        <Card><CardContent className="p-4 text-sm text-muted-foreground">Sem workspace seleccionado.</CardContent></Card>
      ) : query.isError ? (
        <Card role="alert">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-sm text-muted-foreground">Não foi possível carregar projectos e assuntos. Confirme as permissões de acesso.</p>
            <button type="button" className="text-sm font-medium underline" onClick={() => void query.refetch()} disabled={query.isFetching}>
              Tentar novamente
            </button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <FolderKanban className="h-4 w-4 text-muted-foreground" />Projectos não concluídos
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {query.data.projects.length === 0 ? (
                <p className="text-sm text-muted-foreground">Não existem projectos por concluir.</p>
              ) : query.data.projects.map(project => (
                <div key={project.id} className="min-w-0">
                  <p className="truncate text-sm font-medium">{project.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {projectStatus[project.status] ?? project.status}
                    {project.due_date ? ' · Previsto: ' + formatDate(project.due_date) : ''}
                    {isPastDue(project.due_date) ? ' · Prazo ultrapassado' : ''}{' · ' + (query.data.taskCountsByProject[project.id]?.pending ?? 0) + ' tarefas por concluir · ' + (query.data.taskCountsByProject[project.id]?.overdue ?? 0) + ' atrasadas · ' + (query.data.taskCountsByProject[project.id]?.completed ?? 0) + ' concluídas'}
                  </p>
                </div>
              ))}
              <Link to="/projetos" className="inline-block pt-1 text-xs font-medium underline underline-offset-4">Ver todos os projectos</Link>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <BookOpen className="h-4 w-4 text-muted-foreground" />Assuntos não concluídos
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {query.data.subjects.length === 0 ? (
                <p className="text-sm text-muted-foreground">Não existem assuntos por concluir.</p>
              ) : query.data.subjects.map(subject => (
                <div key={subject.id} className="min-w-0">
                  <p className="truncate text-sm font-medium">{subject.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {subjectStatus[subject.status] ?? subject.status}
                    {' · ' + (query.data.taskCountsBySubject[subject.id]?.pending ?? 0) + ' por concluir · ' + (query.data.taskCountsBySubject[subject.id]?.overdue ?? 0) + ' atrasadas · ' + (query.data.taskCountsBySubject[subject.id]?.completed ?? 0) + ' concluídas'}
                    {subject.due_date ? ' · Limite: ' + formatDate(subject.due_date) : ''}
                    {isPastDue(subject.due_date) ? ' · Prazo ultrapassado' : ''}
                  </p>
                </div>
              ))}
              <Link to="/assuntos" className="inline-block pt-1 text-xs font-medium underline underline-offset-4">Ver todos os assuntos</Link>
            </CardContent>
          </Card>
        </div>
      )}
    </section>
  );
}
