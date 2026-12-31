import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { CampoHeader } from '@/core/campo/CampoHeader';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ClipboardCheck, Loader2, RefreshCw } from 'lucide-react';

type Task = {
  id: string;
  establishment_id: string;
  scheduled_for: string;
  due_until: string | null;
  status: string;
  instruction_snapshot: Record<string, unknown> | null;
};

type AuthorisedPlan = {
  id: string;
  establishment_id: string;
  plan_code: string;
  title: string;
  status: string;
};

export default function InspectCampo() {
  const { user } = useAuth();
  const { workspace, activeModules, isLoading: contextLoading, isError: contextError, isModulesError, error: contextErrorDetails, refetchModules } = useModuloActivo();
  const tasksQuery = useQuery({
    queryKey: ['inspect-campo-monitoring-tasks', workspace?.id, user?.id],
    enabled: !!user?.id && activeModules.includes('inspect'),
    queryFn: async () => {
      // RLS on inspect_monitoring_tasks limits this result to tasks the
      // authenticated user is authorised to read (including active assignment).
      const { data, error } = await supabase.from('inspect_monitoring_tasks')
        .select('id,establishment_id,scheduled_for,due_until,status,instruction_snapshot')
        .in('status', ['pending', 'missed'])
        .gte('scheduled_for', new Date(Date.now() - 14 * 86400000).toISOString())
        .lte('scheduled_for', new Date(Date.now() + 14 * 86400000).toISOString())
        .order('scheduled_for', { ascending: true });
      if (error) throw error;
      return (data ?? []) as Task[];
    },
    refetchInterval: 60000,
  });
  const tasks = tasksQuery.data ?? [];
  const cleaningQuery = useQuery({
    queryKey: ['inspect-campo-cleaning-tasks', workspace?.id, user?.id],
    enabled: !!user?.id && activeModules.includes('inspect'),
    queryFn: async () => {
      // RLS restricts cleaning tasks to active managers/responsibles or users
      // with an active assignment to the corresponding cleaning plan.
      const { data, error } = await supabase.from('inspect_cleaning_tasks')
        .select('id,establishment_id,scheduled_for,due_until,status,instruction_snapshot')
        .in('status', ['pending', 'missed'])
        .gte('scheduled_for', new Date(Date.now() - 14 * 86400000).toISOString())
        .lte('scheduled_for', new Date(Date.now() + 14 * 86400000).toISOString())
        .order('scheduled_for', { ascending: true });
      if (error) throw error;
      return (data ?? []) as Task[];
    },
    refetchInterval: 60000,
  });
  const cleaningTasks = cleaningQuery.data ?? [];
  const allTasks = [
    ...tasks.map(task => ({ ...task, taskKind: 'monitoring' as const })),
    ...cleaningTasks.map(task => ({ ...task, taskKind: 'cleaning' as const })),
  ].sort((a, b) => new Date(a.scheduled_for).getTime() - new Date(b.scheduled_for).getTime());
  const establishmentIds = [...new Set(allTasks.map(task => task.establishment_id))];
  const establishmentsQuery = useQuery({
    queryKey: ['inspect-campo-establishments', workspace?.id, establishmentIds.join(',')],
    enabled: establishmentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('inspect_establishments')
        .select('id,display_name').in('id', establishmentIds);
      if (error) throw error;
      return data as { id: string; display_name: string }[];
    },
  });
  const names = new Map((establishmentsQuery.data ?? []).map(item => [item.id, item.display_name]));
  // Scope plan lookup to establishments surfaced by authorised tasks; RLS on
  // the plan tables remains the final authority for each returned plan.
  const plansQuery = useQuery({
    queryKey: ['inspect-campo-authorised-plans', workspace?.id, user?.id, establishmentIds.join(',')],
    enabled: establishmentIds.length > 0 && !establishmentsQuery.isLoading && !establishmentsQuery.isError,
    queryFn: async () => {
      const { data, error } = await supabase.from('inspect_food_safety_plans')
        .select('id,establishment_id,plan_code,title,status')
        .in('establishment_id', establishmentIds)
        .order('title');
      if (error) throw error;
      return (data ?? []) as AuthorisedPlan[];
    },
  });
  const plansByEstablishment = new Map<string, AuthorisedPlan[]>();
  for (const plan of plansQuery.data ?? []) {
    const existing = plansByEstablishment.get(plan.establishment_id) ?? [];
    existing.push(plan);
    plansByEstablishment.set(plan.establishment_id, existing);
  }

  if (contextLoading || tasksQuery.isLoading || cleaningQuery.isLoading || establishmentsQuery.isLoading || plansQuery.isLoading) {
    return <main className="flex min-h-screen items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></main>;
  }
  if (contextError) {
    return (
      <main role="alert" className="mx-auto max-w-xl p-6">
        <Card>
          <CardHeader><CardTitle>Não foi possível confirmar o acesso ao Inspect Campo</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">{contextErrorDetails instanceof Error ? contextErrorDetails.message : 'Confirme a ligação e tente novamente.'}</p>
            <Button type="button" variant="outline" onClick={() => { if (isModulesError) void refetchModules(); else window.location.reload(); }}>
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }
  if (!activeModules.includes('inspect')) {
    return <main className="mx-auto max-w-xl p-6"><Card><CardHeader><CardTitle>Inspect Campo indisponível</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">O módulo Inspect não está activo nesta sessão.</p></CardContent></Card></main>;
  }
  if (tasksQuery.isError || cleaningQuery.isError || establishmentsQuery.isError || plansQuery.isError) {
    return <main className="mx-auto max-w-xl p-6"><Card><CardHeader><CardTitle>Não foi possível carregar as tarefas</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">A consulta foi recusada ou ocorreu um erro. Confirme a ligação e as atribuições activas no estabelecimento.</p><Button variant="outline" className="mt-3" disabled={tasksQuery.isFetching || cleaningQuery.isFetching || establishmentsQuery.isFetching || plansQuery.isFetching} onClick={() => { void Promise.all([tasksQuery.refetch(), cleaningQuery.refetch(), establishmentsQuery.refetch(), plansQuery.refetch()]); }}>{tasksQuery.isFetching || cleaningQuery.isFetching || establishmentsQuery.isFetching || plansQuery.isFetching ? "A tentar novamente…" : "Tentar novamente"}</Button></CardContent></Card></main>;
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl space-y-5 px-4 py-6">
      <CampoHeader
        moduleName="FKT Inspecção"
        title="Tarefas atribuídas"
        description="Monitorizações e tarefas de higienização pendentes ou atrasadas. A lista depende das permissões e atribuições validadas pelo servidor."
      />
      <div className="flex justify-end">
        <Button type="button" variant="outline" size="sm" onClick={() => { void Promise.all([tasksQuery.refetch(), cleaningQuery.refetch(), establishmentsQuery.refetch(), plansQuery.refetch()]); }} disabled={tasksQuery.isFetching || cleaningQuery.isFetching || establishmentsQuery.isFetching || plansQuery.isFetching}>
          <RefreshCw className={`mr-2 h-4 w-4 ${tasksQuery.isFetching || cleaningQuery.isFetching || establishmentsQuery.isFetching ? 'animate-spin' : ''}`} />
          Actualizar tarefas
        </Button>
      </div>
      <Card>
        <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="font-semibold">Recepção alimentar</p><p className="text-sm text-muted-foreground">Registar entregas, avaliar artigos e anexar evidências.</p></div>
          <Button asChild variant="outline" className="min-h-11 w-full sm:w-auto"><Link to="/inspect/recepcao?campo=1">Abrir recepção</Link></Button>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="font-semibold">Não conformidades e desvios</p><p className="text-sm text-muted-foreground">Consultar desvios registados e acompanhar as acções correctivas autorizadas.</p></div>
          <Button asChild variant="outline" className="min-h-11 w-full sm:w-auto"><Link to="/inspect/nao-conformidades?campo=1">Abrir não conformidades</Link></Button>
        </CardContent>
      </Card>
      {establishmentIds.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Estabelecimentos e planos autorizados</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {(establishmentsQuery.data ?? []).map(establishment => {
              const plans = plansByEstablishment.get(establishment.id) ?? [];
              return (
                <div key={establishment.id} className="space-y-1 border-b pb-3 last:border-0 last:pb-0">
                  <p className="font-medium">{establishment.display_name}</p>
                  {plans.length === 0
                    ? <p className="text-sm text-muted-foreground">Não existem planos HACCP acessíveis para este estabelecimento.</p>
                    : plans.map(plan => (
                      <div key={plan.id} className="flex flex-wrap items-center gap-2 text-sm">
                        <span>{plan.plan_code} · {plan.title}</span>
                        <Badge variant={plan.status === 'active' ? 'secondary' : 'outline'}>{plan.status === 'active' ? 'Activo' : plan.status === 'suspended' ? 'Suspenso' : plan.status === 'archived' ? 'Arquivado' : 'Rascunho'}</Badge>
                      </div>
                    ))}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
      {allTasks.length === 0 ? (
        <Card><CardContent className="py-8 text-center"><ClipboardCheck className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-medium">Sem tarefas atribuídas neste período</p><p className="mt-1 text-sm text-muted-foreground">As tarefas de monitorização e higienização aparecem aqui quando forem atribuídas e geradas no estabelecimento.</p></CardContent></Card>
      ) : allTasks.map(task => {
        const snapshot = task.instruction_snapshot ?? {};
        const title = task.taskKind === 'cleaning'
          ? (typeof snapshot.name === 'string' ? snapshot.name : 'Higienização')
          : (typeof snapshot.title === 'string' ? snapshot.title : 'Monitorização HACCP');
        const code = task.taskKind === 'cleaning'
          ? (typeof snapshot.code === 'string' ? snapshot.code : null)
          : (typeof snapshot.control_code === 'string' ? snapshot.control_code : null);
        const establishment = names.get(task.establishment_id) ?? 'Estabelecimento';
        const overdue = task.status === 'missed' || new Date(task.due_until ?? task.scheduled_for).getTime() < Date.now();
        return (
          <Card key={task.id}>
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2"><Badge variant={overdue ? 'destructive' : 'secondary'}>{overdue ? 'Atrasada' : 'Pendente'}</Badge><Badge variant="outline">{task.taskKind === 'cleaning' ? 'Higienização' : 'Monitorização'}</Badge>{code ? <span className="text-xs text-muted-foreground">{code}</span> : null}</div>
                <p className="font-semibold">{title}</p>
                <p className="text-sm text-muted-foreground">{establishment}</p>
                <p className="text-xs text-muted-foreground">Prevista: {new Date(task.scheduled_for).toLocaleString('pt-PT')}</p>
              </div>
              <Button asChild className="min-h-11 w-full shrink-0 sm:w-auto"><Link to={`/inspect/estabelecimento/${task.establishment_id}/${task.taskKind === 'cleaning' ? 'higienizacao' : 'controlos'}?campo=1&taskId=${encodeURIComponent(task.id)}`}>Abrir tarefa</Link></Button>
            </CardContent>
          </Card>
        );
      })}
    </main>
  );
}
