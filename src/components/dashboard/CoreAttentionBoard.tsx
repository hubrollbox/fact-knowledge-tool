import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertCircle, CalendarClock, CheckCircle2, CircleHelp } from 'lucide-react';

type AttentionItem = {
  id: string;
  module: 'obras' | 'juridico' | 'inspect';
  title: string;
  context: string;
  status: string;
  dueDate: string | null;
  href: string;
  severity?: string | null;
  responsible?: string | null;
};

const db = supabase;
const PAGE_SIZE = 50;

function localDateKey() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function dateLabel(value: string) {
  return new Date(value + 'T12:00:00').toLocaleDateString('pt-PT');
}

function urgency(value: string | null, today: string, status?: string) {
  if (status === 'missed') return 'Atrasado';
  if (!value) return 'Sem prazo';
  if (value < today) return 'Atrasado';
  if (value === today) return 'Hoje';
  return 'Próximo';
}

function ModuleState({ title, loading, error, empty, children }: {
  title: string; loading: boolean; error: boolean; empty: boolean; children: ReactNode;
}) {
  if (loading) return <p className="text-sm text-muted-foreground">A carregar {title.toLowerCase()}…</p>;
  if (error) return <p className="text-sm text-destructive">Não foi possível consultar {title.toLowerCase()}. Os dados não foram contabilizados como zero.</p>;
  if (empty) return <p className="text-sm text-muted-foreground">Sem pendências acessíveis nesta área.</p>;
  return <div className="space-y-2">{children}</div>;
}

export function CoreAttentionBoard() {
  const { workspace, activeModules, isLoading: workspaceLoading } = useModuloActivo();
  const { user } = useAuth();
  const today = localDateKey();
  const [worksPage, setWorksPage] = useState(1);
  const [lexPage, setLexPage] = useState(1);
  const [inspectPage, setInspectPage] = useState(1);

  const works = useQuery({
    queryKey: ['core-attention-works', workspace?.id, activeModules.includes('obras'), worksPage],
    enabled: !!workspace?.id && activeModules.includes('obras'),
    queryFn: async () => {
      const { data, error } = await db.from('obras_acoes')
        .select('id,obra_id,descricao,prazo,estado,prioridade,responsavel,workspace_id,obras(nome)')
        .eq('workspace_id', workspace!.id)
        .not('estado', 'in', '("concluida","cancelada")')
        .order('prazo', { ascending: true, nullsFirst: false }).order('id', { ascending: true })
        .range(0, worksPage * PAGE_SIZE);
      if (error) throw error;
      return (data ?? []);
    },
  });

  const lex = useQuery({
    queryKey: ['core-attention-lex', workspace?.id, activeModules.includes('juridico'), lexPage],
    enabled: !!workspace?.id && activeModules.includes('juridico'),
    queryFn: async () => {
      const { data, error } = await db.from('juridico_prazos')
        .select('id,processo_id,descricao,data_limite,estado,responsavel_id,workspace_id,juridico_processos!inner(titulo)')
        .eq('workspace_id', workspace!.id)
        .eq('estado', 'pendente')
        .order('data_limite', { ascending: true }).order('id', { ascending: true })
        .range(0, lexPage * PAGE_SIZE);
      if (error) throw error;
      return (data ?? []);
    },
  });

  const inspect = useQuery({
    queryKey: ['core-attention-inspect', workspace?.id, user?.id, activeModules.includes('inspect'), inspectPage],
    enabled: !!workspace?.id && !!user?.id && activeModules.includes('inspect'),
    queryFn: async () => {
      const { data: organisation, error: organisationError } = await db.from('inspect_organisations')
        .select('id').eq('workspace_id', workspace!.id).maybeSingle();
      if (organisationError) throw organisationError;
      if (!organisation) return {
        tasks: [],
        nonconformities: [],
        sourceErrors: { establishments: false, tasks: false, nonconformities: false },
        hasMore: { tasks: false, nonconformities: false },
      };

      // Query each source directly. RLS decides which task/NC rows the current
      // role may read; the dashboard must not infer staff access by selecting
      // membership rows, which are intentionally not visible to staff roles.
      const [
        { data: establishments, error: establishmentsError },
        { data: tasks, error: tasksError },
        { data: nonconformities, error: nonconformitiesError },
      ] = await Promise.all([
        db.from('inspect_establishments').select('id,display_name')
          .eq('inspect_organisation_id', organisation.id),
        db.from('inspect_monitoring_tasks').select('id,establishment_id,scheduled_for,status')
          .eq('inspect_organisation_id', organisation.id)
          .in('status', ['pending', 'missed'])
          .order('scheduled_for', { ascending: true }).order('id', { ascending: true })
          .range(0, inspectPage * PAGE_SIZE),
        db.from('inspect_nonconformities')
          .select('id,establishment_id,title,severity_code,status,due_at,inspect_establishments(display_name)')
          .eq('inspect_organisation_id', organisation.id)
          .not('status', 'in', '("closed","cancelled")')
          .order('due_at', { ascending: true, nullsFirst: false }).order('id', { ascending: true })
          .range(0, inspectPage * PAGE_SIZE),
      ]);

      // These sources have different RLS visibility: staff may read assigned
      // monitoring tasks without being allowed to read nonconformities.
      // Keep successful sources visible when another source is denied/fails.
      const establishmentNames = new Map((establishments ?? []).map((row) => [row.id, row.display_name]));
      return {
        tasks: (tasks ?? []).map((row) => ({
          ...row,
          establishmentName: establishmentNames.get(row.establishment_id) ?? 'Estabelecimento',
        })),
        nonconformities: nonconformities ?? [],
        sourceErrors: {
          establishments: !!establishmentsError,
          tasks: !!tasksError,
          nonconformities: !!nonconformitiesError,
        },
        hasMore: {
          tasks: (tasks ?? []).length > inspectPage * PAGE_SIZE,
          nonconformities: (nonconformities ?? []).length > inspectPage * PAGE_SIZE,
        },
      };
    },
  });

  const worksItems: AttentionItem[] = (works.data ?? []).slice(0, worksPage * PAGE_SIZE).map((row) => ({
    id: row.id, module: 'obras', title: row.descricao,
    context: row.obras?.nome ?? 'Obra',
    status: row.estado, dueDate: row.prazo ?? null,
    href: `/obras/${row.obra_id}`,
    severity: row.prioridade ?? null,
    responsible: row.responsavel ?? null,
  }));
  const lexItems: AttentionItem[] = (lex.data ?? []).slice(0, lexPage * PAGE_SIZE).map((row) => ({
    id: row.id, module: 'juridico', title: row.descricao,
    context: row.juridico_processos?.titulo ?? 'Processo',
    status: row.estado, dueDate: row.data_limite ?? null,
    href: `/juridico/${row.processo_id}`,
    responsible: row.responsavel_id ? 'Responsável atribuído' : null,
  }));
  const inspectItems: AttentionItem[] = [
    ...(inspect.data?.tasks ?? []).slice(0, inspectPage * PAGE_SIZE).map((row) => ({
      id: row.id, module: 'inspect' as const, title: 'Tarefa de monitorização',
      context: row.establishmentName, status: row.status,
      dueDate: row.scheduled_for?.slice(0, 10) ?? null,
      href: `/inspect/estabelecimento/${row.establishment_id}/controlos`,
    })),
    ...(inspect.data?.nonconformities ?? []).slice(0, inspectPage * PAGE_SIZE).map((row) => ({
      id: row.id, module: 'inspect' as const, title: row.title,
      context: row.inspect_establishments?.display_name ?? 'Estabelecimento',
      status: row.status, dueDate: row.due_at?.slice(0, 10) ?? null,
      href: '/inspect/nao-conformidades', severity: row.severity_code,
    })),
  ];

  const sortedItems = [...worksItems, ...lexItems, ...inspectItems].sort((a, b) => {
    if (!a.dueDate && !b.dueDate) return 0;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  });

  const inspectSourcesFailed = !!(inspect.data?.sourceErrors.tasks || inspect.data?.sourceErrors.nonconformities);
  const inspectSourcesAllFailed = !!(inspect.data?.sourceErrors.tasks && inspect.data?.sourceErrors.nonconformities);
  const hasMore = {
    obras: (works.data ?? []).length > worksPage * PAGE_SIZE,
    juridico: (lex.data ?? []).length > lexPage * PAGE_SIZE,
    inspect: !!(inspect.data?.hasMore.tasks || inspect.data?.hasMore.nonconformities),
  };
  const modules = [
    { slug: 'obras', title: 'Works', query: works, items: worksItems, partialError: false },
    { slug: 'juridico', title: 'Lex', query: lex, items: lexItems, partialError: false },
    { slug: 'inspect', title: 'Inspect', query: inspect, items: inspectItems, partialError: inspectSourcesFailed },
  ].filter((entry) => activeModules.includes(entry.slug as 'obras' | 'juridico' | 'inspect'));

  const loading = workspaceLoading || modules.some((entry) => entry.query.isLoading);
  const errors = modules.filter((entry) => entry.query.isError || entry.partialError);

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">O que exige a minha atenção</h2>
          <p className="text-sm text-muted-foreground">Pendências dos módulos activos a que tem acesso. Os registos permanecem nos módulos de origem.</p>
        </div>
        <Badge variant="outline">{loading ? 'A carregar' : errors.length > 0 ? 'Resultados parciais' : sortedItems.length + ' itens carregados'}</Badge>
      </div>

      {!workspaceLoading && modules.length === 0 && (
        <Card><CardContent className="py-6 text-sm text-muted-foreground">Não existem módulos operacionais activos neste workspace.</CardContent></Card>
      )}

      {modules.map((entry) => (
        <Card key={entry.slug}>
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-medium">{entry.title}</h3>
              <Badge variant="secondary">{entry.query.isLoading ? '…' : entry.query.isError ? 'Erro' : entry.partialError ? 'Parcial' : entry.items.length}</Badge>
            </div>
            {entry.slug === 'inspect' && inspect.data?.sourceErrors.establishments && (
              <p className="text-xs text-muted-foreground">Não foi possível obter os nomes dos estabelecimentos; os registos acessíveis continuam disponíveis.</p>
            )}
            {entry.slug === 'inspect' && inspectSourcesFailed && (
              <p className="text-xs text-muted-foreground">
                {inspectSourcesAllFailed
                  ? 'Não foi possível consultar as fontes de pendências Inspect.'
                  : 'Algumas fontes Inspect não puderam ser consultadas; os resultados acessíveis são parciais.'}
              </p>
            )}
            {entry.slug === 'inspect' && inspectSourcesAllFailed ? null : (
            <ModuleState title={entry.title} loading={entry.query.isLoading} error={entry.query.isError}
              empty={entry.items.length === 0}>
              {entry.items.length === 0 ? (
                <p className="text-sm text-muted-foreground">{entry.slug === 'inspect' ? 'Sem pendências acessíveis com as permissões actuais.' : 'Sem pendências acessíveis nesta área.'}</p>
              ) : entry.items.map((item) => {
                const state = urgency(item.dueDate, today, item.status);
                return (
                  <Link key={item.id} to={item.href} className="block rounded-md border p-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <div className="flex items-start gap-3">
                      {state === 'Atrasado' ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" /> :
                        state === 'Hoje' ? <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" /> :
                          <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{item.title}</p>
                        <p className="text-xs text-muted-foreground">{item.context}</p>
                        <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                          <span>Estado: {item.status}</span>
                          {item.severity && <span>Prioridade/severidade: {item.severity}</span>}
                          {item.responsible && <span>{item.responsible}</span>}
                          <span>{item.dueDate ? `Prazo: ${dateLabel(item.dueDate)} · ${state}` : state}</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </ModuleState>
            )}
            {hasMore[entry.slug as keyof typeof hasMore] && !entry.query.isError && (
              <Button variant="outline" size="sm" onClick={() => {
                if (entry.slug === 'obras') setWorksPage((page) => page + 1);
                if (entry.slug === 'juridico') setLexPage((page) => page + 1);
                if (entry.slug === 'inspect') setInspectPage((page) => page + 1);
              }} disabled={entry.query.isFetching}>
                {entry.query.isFetching ? 'A carregar…' : 'Carregar mais'}
              </Button>
            )}
          </CardContent>
        </Card>
      ))}

      {modules.some((entry) => hasMore[entry.slug as keyof typeof hasMore]) && (
        <p className="text-xs text-muted-foreground">A lista apresenta os primeiros resultados por módulo. Use «Carregar mais» para consultar os restantes; a contagem corresponde apenas aos itens já carregados.</p>
      )}

      {errors.length > 0 && <p className="text-xs text-muted-foreground">Uma ou mais fontes não puderam ser consultadas. Os resultados parciais não representam o total de pendências.</p>}
      {!loading && modules.length > 0 && errors.length === 0 && sortedItems.length === 0 && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="h-4 w-4" />Não há pendências acessíveis neste momento.</div>
      )}
    </section>
  );
}
