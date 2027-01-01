import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CalendarDays, ClipboardList, FolderKanban, Scale, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { toast } from 'sonner';
import { CorePlanner } from '@/components/dashboard/CorePlanner';
import { CountdownWidgetsBoard } from '@/components/dashboard/CountdownWidgetsBoard';

type AgendaItem = {
  id: string;
  date: string;
  title: string;
  area: 'Tarefa' | 'Projecto' | 'Assunto' | 'Calendário externo';
  kind: 'Prazo' | 'Início' | 'Evento';
  status: string;
  href?: string;
  assignee_name?: string | null;
  source?: 'Google Calendar' | 'Outlook';
  event_time?: string;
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
        href: '/agenda',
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
  if (area === 'Calendário externo') return <CalendarDays className="h-4 w-4" aria-hidden="true" />;
  return <Scale className="h-4 w-4" aria-hidden="true" />;
}

export default function CoreAgendaPage() {
  const { user } = useAuth();
  const { workspace, isLoading: workspaceLoading } = useModuloActivo();
  const [items, setItems] = useState<AgendaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [visibleMonth, setVisibleMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [selectedDate, setSelectedDate] = useState(todayLocal());
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('month');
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
      const [tasksResult, projectsResult, subjectsResult, assigneesResult, calendarServicesResult] = await Promise.all([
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
        user ? supabase.from('user_services').select('service,connected').eq('user_id', user.id).in('service', ['google_calendar', 'outlook_calendar']).eq('connected', true) : Promise.resolve({ data: [], error: null }),
      ]);

      if (currentRequest !== requestId.current) return;
      if (tasksResult.error) throw tasksResult.error;
      if (projectsResult.error) throw projectsResult.error;
      if (subjectsResult.error) throw subjectsResult.error;
      if (assigneesResult.error) throw assigneesResult.error;
      if (calendarServicesResult.error) throw calendarServicesResult.error;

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

      const agendaItems = buildAgendaItems(tasks, projects, subjects, todayLocal());
      const rangeStart = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
      const rangeEnd = new Date(rangeStart.getFullYear(), rangeStart.getMonth() + 2, 1);
      const timeMin = rangeStart.toISOString();
      const timeMax = rangeEnd.toISOString();
      const preferredCalendar = user?.user_metadata?.fkt_calendar_provider === 'outlook_calendar'
        ? 'outlook_calendar'
        : user?.user_metadata?.fkt_calendar_provider === 'none' ? null : 'google_calendar';
      const connectedCalendars = (calendarServicesResult.data ?? []).filter(({ service }) => service === preferredCalendar);
      const externalResults = await Promise.all(connectedCalendars.map(async ({ service }) => {
        const { data, error } = await supabase.functions.invoke('service-proxy', {
          body: { service, action: 'list_events', params: { timeMin, timeMax, maxResults: 250 } },
        });
        if (error) {
          console.error('external_calendar_load_failed', service);
          return [];
        }
        const events = service === 'outlook_calendar' ? data?.value : data?.items;
        if (!Array.isArray(events)) return [];
        return events.flatMap((event: Record<string, unknown>) => {
          const start = event.start as { dateTime?: string; date?: string } | undefined;
          const startValue = start?.dateTime || start?.date;
          if (typeof event.id !== 'string' || typeof startValue !== 'string') return [];
          const eventDate = startValue.slice(0, 10);
          const title = service === 'outlook_calendar' ? event.subject : event.summary;
          return [{
            id: 'external-' + service + '-' + event.id,
            date: eventDate,
            title: typeof title === 'string' && title.trim() ? title : '(Sem título)',
            area: 'Calendário externo' as const,
            kind: 'Evento' as const,
            status: 'Externo',
            source: service === 'outlook_calendar' ? 'Outlook' as const : 'Google Calendar' as const,
            event_time: typeof start?.dateTime === 'string' ? new Date(start.dateTime).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : undefined,
          }];
        });
      }));
      setItems([...agendaItems, ...externalResults.flat()].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title)));
    } catch (error) {
      if (currentRequest !== requestId.current) return;
      const message = error instanceof Error ? error.message : 'Ocorreu um erro inesperado.';
      setLoadError(message);
      toast.error('Não foi possível carregar a agenda: ' + message);
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [workspace?.id, workspaceLoading, user?.id, visibleMonth.getFullYear(), visibleMonth.getMonth()]);

  useEffect(() => {
    void loadAgenda();
    return () => {
      requestId.current += 1;
    };
  }, [loadAgenda]);

  const today = todayLocal();
  const overdue = items.filter((item) => item.kind === 'Prazo' && item.date < today);
  const monthStart = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
  const selectedDay = new Date(`${selectedDate}T12:00:00`);
  const gridStart = new Date(viewMode === 'month' ? monthStart : selectedDay);
  if (viewMode === 'month') gridStart.setDate(1 - ((monthStart.getDay() + 6) % 7));
  else if (viewMode === 'week') gridStart.setDate(selectedDay.getDate() - ((selectedDay.getDay() + 6) % 7));
  const calendarDays = Array.from({ length: viewMode === 'month' ? 42 : viewMode === 'week' ? 7 : 1 }, (_, index) => {
    const day = new Date(gridStart);
    day.setDate(gridStart.getDate() + index);
    const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    return { date, day, inMonth: day.getMonth() === visibleMonth.getMonth() };
  });
  const selectedItems = items.filter(item => item.date === selectedDate);
  const monthLabel = viewMode === 'month'
    ? visibleMonth.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' })
    : viewMode === 'day'
      ? selectedDay.toLocaleDateString('pt-PT', { dateStyle: 'full' })
      : `${calendarDays[0]?.day.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })} – ${calendarDays[6]?.day.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' })}`;
  const moveCalendar = (direction: -1 | 1) => {
    const nextDate = new Date(`${selectedDate}T12:00:00`);
    if (viewMode === 'month') nextDate.setMonth(nextDate.getMonth() + direction);
    else nextDate.setDate(nextDate.getDate() + direction * (viewMode === 'week' ? 7 : 1));
    const key = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(nextDate.getDate()).padStart(2, '0')}`;
    setSelectedDate(key);
    setVisibleMonth(new Date(nextDate.getFullYear(), nextDate.getMonth(), 1));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agenda"
        description="Calendário de prazos e datas de início das tarefas, projectos e assuntos deste espaço de trabalho."
        breadcrumbs={[{ label: 'FKT Core', href: '/dashboard' }, { label: 'Agenda' }]}
      />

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
                    {item.href && <Link className="text-sm font-medium text-primary hover:underline" to={item.href}>Abrir</Link>}
                  </CardContent>
                </Card>
              ))}
          <div className="grid gap-5 xl:grid-cols-2 xl:items-start">
            <div className="min-w-0 space-y-5">
          <section className="min-w-0 space-y-3" aria-label="Calendário">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold capitalize">{monthLabel}</h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center rounded-md border p-1" aria-label="Vista do calendário">
                  {(['month', 'week', 'day'] as const).map(mode => <Button key={mode} size="sm" variant={viewMode === mode ? 'secondary' : 'ghost'} onClick={() => setViewMode(mode)}>{mode === 'month' ? 'Mês' : mode === 'week' ? 'Semana' : 'Dia'}</Button>)}
                </div>
                <Button size="sm" variant="outline" onClick={() => { const now = new Date(); setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1)); setSelectedDate(today); }}>Hoje</Button>
                <Button size="icon" variant="outline" aria-label="Período anterior" onClick={() => moveCalendar(-1)}><ChevronLeft className="h-4 w-4" /></Button>
                <Button size="icon" variant="outline" aria-label="Período seguinte" onClick={() => moveCalendar(1)}><ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
            <div className={`grid ${viewMode === 'day' ? 'grid-cols-1' : 'grid-cols-7'} overflow-hidden rounded-lg border`}>
              {viewMode !== 'day' && ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(day => <div key={day} className="border-b bg-muted/50 p-2 text-center text-xs font-medium">{day}</div>)}
              {calendarDays.map(({ date, day, inMonth }) => {
                const count = items.filter(item => item.date === date).length;
                const selected = selectedDate === date;
                return <button key={date} type="button" onClick={() => { setSelectedDate(date); if (viewMode === 'month' && !inMonth) setVisibleMonth(new Date(day.getFullYear(), day.getMonth(), 1)); }} aria-pressed={selected} className={`min-h-12 border-b border-r p-1 text-left transition-colors hover:bg-accent sm:min-h-16 sm:p-1.5 ${viewMode === 'day' ? 'min-h-24' : ''} ${!inMonth && viewMode === 'month' ? 'bg-muted/20 text-muted-foreground' : ''} ${selected ? 'bg-primary/10 ring-2 ring-inset ring-primary' : ''}`}>
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${date === today ? 'bg-primary text-primary-foreground font-semibold' : ''}`}>{day.getDate()}</span>
                  {count > 0 && <span className="mt-1 block truncate text-[10px] font-medium text-primary sm:text-xs">{count} {count === 1 ? 'evento' : 'eventos'}</span>}
                </button>;
              })}
            </div>
          </section>

          <section className="min-w-0 space-y-3" aria-labelledby="agenda-selected-day">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              <h2 id="agenda-selected-day" className="font-semibold capitalize">{formatDate(selectedDate)}</h2>
              <span className="text-sm text-muted-foreground">{selectedItems.length}</span>
            </div>
            {selectedItems.length === 0 ? (
              <Card><CardContent className="py-6 text-center text-sm text-muted-foreground">Não existem registos com datas para este dia.</CardContent></Card>
            ) : selectedItems.map(item => (
              <Card key={item.id}><CardContent className="flex items-center gap-3 p-3">
                <AreaIcon area={item.area} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{item.area} · {item.kind} · {item.source ?? (statusLabels[item.status] ?? item.status)}{item.event_time ? ' · ' + item.event_time : ''}</p>
                  {item.area === 'Tarefa' && <p className="text-xs text-muted-foreground">Responsável: {item.assignee_name ?? 'Sem responsável'}</p>}
                </div>
                {item.href && <Link className="text-sm font-medium text-primary hover:underline" to={item.href}>Abrir</Link>}
              </CardContent></Card>
            ))}
          </section>
            </div>
            <div className="min-w-0 space-y-5">
              <CountdownWidgetsBoard />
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
                        {item.href && <Link className="text-sm font-medium text-primary hover:underline" to={item.href}>Abrir</Link>}
                      </CardContent>
                    </Card>
                  ))}
                </section>
              )}
              <CorePlanner />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
