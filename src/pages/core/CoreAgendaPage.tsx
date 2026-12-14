import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CalendarDays, ClipboardList, FolderKanban, Scale } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { toast } from 'sonner';
import { CountdownWidgetsBoard } from '@/components/dashboard/CountdownWidgetsBoard';

type AgendaItem = {
  id: string;
  date: string;
  title: string;
  area: 'Tarefa' | 'Projecto' | 'Assunto';
  kind: 'Prazo' | 'Início';
  status: string;
  href: string;
  assignee_name?: string | null;
};

type DatedRecord = {
  id: string;
  title: string;
  start_date?: string | null;
  due_date?: string | null;
  status: string;
  assignee_name?: string | null;
};

const todayLocal = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatDate = (value: string) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('pt-PT', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

const statusLabels: Record<string, string> = {
  open: 'Aberta',
  in_progress: 'Em curso',
  on_hold: 'Em espera',
  planned: 'Planeado',
  active: 'Activo',
  done: 'Concluída',
  completed: 'Concluído',
  closed: 'Fechado',
};

function buildAgendaItems(
  tasks: DatedRecord[],
  projects: DatedRecord[],
  subjects: DatedRecord[],
  today: string,
): AgendaItem[] {
  const items: AgendaItem[] = [];

  tasks.forEach((task) => {
    if (task.due_date && task.status !== 'done') {
      items.push({
        id: `task-${task.id}-due`,
        date: task.due_date,
        title: task.title,
        area: 'Tarefa',
        kind: 'Prazo',
        status: task.status,
        href: '/tarefas',
        assignee_name: task.assignee_name ?? null,
      });
    }
  });

  projects.forEach((project) => {
    if (['completed', 'archived'].includes(project.status)) return;
    if (project.start_date && project.start_date >= today) {
      items.push({
        id: `project-${project.id}-start`,
        date: project.start_date,
        title: project.title,
        area: 'Projecto',
        kind: 'Início',
        status: project.status,
        href: '/projetos',
      });
    }
    if (project.due_date) {
      items.push({
        id: `project-${project.id}-due`,
        date: project.due_date,
        title: project.title,
        area: 'Projecto',
        kind: 'Prazo',
        status: project.status,
        href: '/projetos',
      });
    }
  });

  subjects.forEach((subject) => {
    if (['closed', 'archived'].includes(subject.status)) return;
    if (subject.start_date && subject.start_date >= today) {
      items.push({
        id: `subject-${subject.id}-start`,
        date: subject.start_date,
        title: subject.title,
        area: 'Assunto',
        kind: 'Início',
        status: subject.status,
        href: '/assuntos',
      });
    }
    if (subject.due_date) {
      items.push({
        id: `subject-${subject.id}-due`,
        date: subject.due_date,
        title: subject.title,
        area: 'Assunto',
        kind: 'Prazo',
        status: subject.status,
        href: '/assuntos',
      });
    }
  });

  return items.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

function AreaIcon({ area }: { area: AgendaItem['area'] }) {
  if (area === 'Tarefa') return <ClipboardList className="h-4 w-4" aria-hidden="true" />;
  if (area === 'Projecto') return <FolderKanban className="h-4 w-4" aria-hidden="true" />;
  return <Scale className="h-4 w-4" aria-hidden="true" />;
}

export default function CoreAgendaPage() {
  const { workspace, isLoading: workspaceLoading } = useModuloActivo();
  const [items, setItems] = useState<AgendaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const requestId = useRef(0);

  const loadAgenda = useCallback(async () => {
    const currentRequest = ++requestId.current;
    if (workspaceLoading) return;
    if (!workspace?.id) {
      setItems([]);
      setLoadError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);
    const workspaceId = workspace.id;

    try {
      const [tasksResult, projectsResult, subjectsResult, assigneesResult] = await Promise.all([
        supabase
          .from('core_tasks')
          .select('id,title,due_date,status,assigned_to')
          .eq('workspace_id', workspaceId),
        supabase
          .from('core_projects')
          .select('id,name,start_date,due_date,status')
          .eq('workspace_id', workspaceId),
        supabase
          .from('core_subjects')
          .select('id,title,start_date,due_date,status')
          .eq('workspace_id', workspaceId),
        supabase.rpc('fkt_core_task_assignees', { _workspace_id: workspaceId }),
      ]);

      if (currentRequest !== requestId.current) return;
      if (tasksResult.error) throw tasksResult.error;
      if (projectsResult.error) throw projectsResult.error;
      if (subjectsResult.error) throw subjectsResult.error;
      if (assigneesResult.error) throw assigneesResult.error;

      const assigneeNames = new Map(
        (assigneesResult.data ?? []).map(person => [person.user_id, person.display_name] as const),
      );
      const tasks: DatedRecord[] = (tasksResult.data ?? []).map((task) => ({
        id: task.id,
        title: task.title,
        due_date: task.due_date,
        status: task.status,
        assignee_name: task.assigned_to ? assigneeNames.get(task.assigned_to) ?? 'Membro atribuído' : null,
      }));
      const projects: DatedRecord[] = (projectsResult.data ?? []).map((project) => ({
        id: project.id,
        title: project.name,
        start_date: project.start_date,
        due_date: project.due_date,
        status: project.status,
      }));
      const subjects: DatedRecord[] = (subjectsResult.data ?? []).map((subject) => ({
        id: subject.id,
        title: subject.title,
        start_date: subject.start_date,
        due_date: subject.due_date,
        status: subject.status,
      }));

      setItems(buildAgendaItems(tasks, projects, subjects, todayLocal()));
    } catch (error) {
      if (currentRequest !== requestId.current) return;
      const message = error instanceof Error ? error.message : 'Ocorreu um erro inesperado.';
      setLoadError(message);
      toast.error('Não foi possível carregar a agenda: ' + message);
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [workspace?.id, workspaceLoading]);

  useEffect(() => {
    void loadAgenda();
    return () => {
      requestId.current += 1;
    };
  }, [loadAgenda]);

  const today = todayLocal();
  const overdue = items.filter((item) => item.kind === 'Prazo' && item.date < today);
  const upcoming = items.filter((item) => item.date >= today);
  const grouped = upcoming.reduce<Record<string, AgendaItem[]>>((groups, item) => {
    (groups[item.date] ??= []).push(item);
    return groups;
  }, {});

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground">FKT Core</p>
        <h1 className="text-2xl font-semibold tracking-tight">Agenda</h1>
        <p className="text-sm text-muted-foreground">
          Prazos e datas de início das tarefas, projectos e assuntos deste espaço de trabalho.
        </p>
      </header>

      {!workspace && !workspaceLoading ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">
          Seleccione ou configure um espaço de trabalho para consultar a agenda.
        </CardContent></Card>
      ) : loading || workspaceLoading ? (
        <div className="h-32 animate-pulse rounded-lg bg-muted" />
      ) : loadError ? (
        <Card role="alert"><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm text-destructive">Não foi possível carregar os dados da agenda.</p>
          <Button variant="outline" size="sm" onClick={() => void loadAgenda()}>Tentar novamente</Button>
        </CardContent></Card>
      ) : (
        <div className="space-y-5">
          {overdue.length > 0 && (
            <section className="space-y-3" aria-labelledby="agenda-overdue">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
                <h2 id="agenda-overdue" className="font-semibold">Prazos ultrapassados</h2>
                <span className="text-sm text-muted-foreground">{overdue.length}</span>
              </div>
              {overdue.map((item) => (
                <Card key={item.id} className="border-destructive/30">
                  <CardContent className="flex items-center gap-3 p-3">
                    <AreaIcon area={item.area} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{item.title}</p>
                      <p className="text-xs text-destructive">{formatDate(item.date)} · {item.area} · {item.kind}</p>
                      {item.area === 'Tarefa' && <p className="text-xs text-muted-foreground">Responsável: {item.assignee_name ?? 'Sem responsável'}</p>}
                    </div>
                    <Link className="text-sm font-medium text-primary hover:underline" to={item.href}>Abrir</Link>
                  </CardContent>
                </Card>
              ))}
            </section>
          )}

          <section className="space-y-3" aria-labelledby="agenda-upcoming">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              <h2 id="agenda-upcoming" className="font-semibold">Próximas datas</h2>
              <span className="text-sm text-muted-foreground">{upcoming.length}</span>
            </div>
            {Object.keys(grouped).length === 0 ? (
              <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">
                Não existem prazos ou datas de início futuros registados.
              </CardContent></Card>
            ) : Object.entries(grouped).map(([date, dayItems]) => (
              <section key={date} className="space-y-2">
                <h3 className="text-sm font-medium capitalize">{formatDate(date)}</h3>
                {dayItems.map((item) => (
                  <Card key={item.id}><CardContent className="flex items-center gap-3 p-3">
                    <AreaIcon area={item.area} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{item.title}</p>
                      <p className="text-xs text-muted-foreground">{item.area} · {item.kind} · {statusLabels[item.status] ?? item.status}</p>
                      {item.area === 'Tarefa' && <p className="text-xs text-muted-foreground">Responsável: {item.assignee_name ?? 'Sem responsável'}</p>}
                    </div>
                    <Link className="text-sm font-medium text-primary hover:underline" to={item.href}>Abrir</Link>
                  </CardContent></Card>
                ))}
              </section>
            ))}
          </section>
        </div>
      )}

      <CountdownWidgetsBoard />
    </div>
  );
}
