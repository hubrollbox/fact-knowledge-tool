import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertCircle, CalendarClock, CheckCircle2, CircleHelp, ClipboardList } from 'lucide-react';
import { DashboardWidgetHeader } from '@/components/dashboard/DashboardWidgetHeader';
import { sortAttentionItems } from '@/components/dashboard/coreAttentionUtils';

type AttentionItem = {
  id: string;
  module: 'obras' | 'juridico' | 'inspect' | 'perito' | 'canil';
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

export function CoreAttentionBoard() {
  const { workspace, activeModules, isLoading: workspaceLoading } = useModuloActivo();
  const { user } = useAuth();
  const today = localDateKey();
  const [worksPage, setWorksPage] = useState(1);
  const [lexPage, setLexPage] = useState(1);
  const [inspectPage, setInspectPage] = useState(1);
  const [peritoPage, setPeritoPage] = useState(1);
  const [vetPage, setVetPage] = useState(1);
  const activeModulesKey = [...activeModules].sort().join('|');

  // Pagination belongs to the current workspace/module scope. Reset it when
  // that scope changes so a new workspace never starts with an old deep page.
  useEffect(() => {
    setWorksPage(1);
    setLexPage(1);
    setInspectPage(1);
    setPeritoPage(1);
    setVetPage(1);
  }, [workspace?.id, activeModulesKey]);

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
      if (!organisation) {
        // An active Inspect module without a visible organisation is not an
        // empty workload: it is an incomplete/inaccessible source. Surface it
        // as a query error so Core cannot report a misleading zero state.
        throw new Error('Não foi possível confirmar a organização Inspect deste workspace.');
      }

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

  const perito = useQuery({
    queryKey: ['core-attention-perito', workspace?.id, activeModules.includes('perito'), peritoPage],
    enabled: !!workspace?.id && activeModules.includes('perito'),
    queryFn: async () => {
      const { data, error } = await db.from('perito_cases')
        .select('id,reference,title,status,due_at,workspace_id')
        .eq('workspace_id', workspace!.id)
        .in('status', ['open', 'in_progress', 'under_review'])
        .order('due_at', { ascending: true, nullsFirst: false }).order('id', { ascending: true })
        .range(0, peritoPage * PAGE_SIZE);
      if (error) throw error;
      return data ?? [];
    },
  });

  const vet = useQuery({
    queryKey: ['core-attention-vet', workspace?.id, activeModules.includes('canil'), vetPage],
    enabled: !!workspace?.id && activeModules.includes('canil'),
    queryFn: async () => {
      const { data, error } = await db.from('canil_registos_clinicos')
        .select('id,animal_id,tipo,produto,data_proxima,estado_acompanhamento,animal:canil_animais(id,nome)')
        .eq('workspace_id', workspace!.id)
        .eq('estado_acompanhamento', 'pending')
        .not('data_proxima', 'is', null)
        .order('data_proxima', { ascending: true }).order('id', { ascending: true })
        .range(0, vetPage * PAGE_SIZE);
      if (error) throw error;
      return data ?? [];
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

  const peritoItems: AttentionItem[] = (perito.data ?? []).slice(0, peritoPage * PAGE_SIZE).map((row) => ({
    id: row.id, module: 'perito', title: row.title || row.reference,
    context: `Processo ${row.reference}`, status: row.status,
    dueDate: row.due_at?.slice(0, 10) ?? null,
    href: `/perito/processo/${row.id}`,
  }));
  const vetItems: AttentionItem[] = (vet.data ?? []).slice(0, vetPage * PAGE_SIZE).map((row) => ({
    id: row.id, module: 'canil', title: [row.tipo, row.produto].filter(Boolean).join(' · ') || 'Cuidado clínico',
    context: row.animal?.nome ?? 'Animal',
    status: row.estado_acompanhamento,
    dueDate: row.data_proxima ?? null,
    href: `/canil/animal/${row.animal_id}`,
  }));

  const sortedItems = sortAttentionItems([...worksItems, ...lexItems, ...inspectItems, ...peritoItems, ...vetItems])
    .filter((item) => activeModules.includes(item.module));

  const attentionGroups = [
    { key: 'Atrasado', title: 'Atrasadas', description: 'Exigem intervenção prioritária.' },
    { key: 'Hoje', title: 'Para hoje', description: 'Têm prazo durante o dia de hoje.' },
    { key: 'Próximo', title: 'Próximas', description: 'Têm prazo futuro.' },
    { key: 'Sem prazo', title: 'Sem prazo definido', description: 'Pendências sem data limite.' },
  ].map((group) => ({
    ...group,
    items: sortedItems.filter((item) => urgency(item.dueDate, today, item.status) === group.key),
  })).filter((group) => group.items.length > 0);

  const inspectSourcesFailed = !!(
    inspect.data?.sourceErrors.establishments ||
    inspect.data?.sourceErrors.tasks ||
    inspect.data?.sourceErrors.nonconformities
  );
  const hasMore = {
    obras: (works.data ?? []).length > worksPage * PAGE_SIZE,
    juridico: (lex.data ?? []).length > lexPage * PAGE_SIZE,
    inspect: !!(inspect.data?.hasMore.tasks || inspect.data?.hasMore.nonconformities),
    perito: (perito.data ?? []).length > peritoPage * PAGE_SIZE,
    canil: (vet.data ?? []).length > vetPage * PAGE_SIZE,
  };
  const modules = [
    { slug: 'obras', title: 'FKT Obras', query: works, items: worksItems, partialError: false },
    { slug: 'juridico', title: 'FKT Jurídico', query: lex, items: lexItems, partialError: false },
    { slug: 'inspect', title: 'FKT Inspecção', query: inspect, items: inspectItems, partialError: inspectSourcesFailed },
    { slug: 'perito', title: 'FKT Vistoria', query: perito, items: peritoItems, partialError: false },
    { slug: 'canil', title: 'FKT Veterinária', query: vet, items: vetItems, partialError: false },
  ].filter((entry) => activeModules.includes(entry.slug as typeof activeModules[number]));

  const loading = workspaceLoading || modules.some((entry) => entry.query.isLoading);
  const errors = modules.filter((entry) => entry.query.isError || entry.partialError);

  return (
    <section className="space-y-4">
      <DashboardWidgetHeader
        title="O que exige a minha atenção"
        icon={<ClipboardList className="h-4 w-4" />}
        trailing={<Badge variant="outline">{loading ? 'A carregar' : errors.length > 0 ? 'Resultados parciais' : sortedItems.length + ' itens carregados'}</Badge>}
      />

      {!workspaceLoading && activeModules.length === 0 && (
        <Card><CardContent className="py-6 text-sm text-muted-foreground">Não existem módulos operacionais activos neste workspace.</CardContent></Card>
      )}

      {modules.length > 0 && (
        <Card>
          <CardContent className="space-y-3 p-4">
            {loading ? (
              <p className="text-sm text-muted-foreground" role="status" aria-live="polite" aria-busy="true">A carregar pendências dos módulos activos…</p>
            ) : sortedItems.length === 0 && errors.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />Não há pendências acessíveis neste momento.
              </div>
            ) : attentionGroups.length === 0 && errors.length > 0 ? (
              <p className="text-sm text-destructive" role="alert" aria-live="assertive">Não foi possível obter pendências suficientes para apresentar resultados.</p>
            ) : attentionGroups.map((group) => (
              <section key={group.key} className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">{group.title}</h3>
                    <p className="text-xs text-muted-foreground">{group.description}</p>
                  </div>
                  <Badge variant={group.key === 'Atrasado' ? 'destructive' : 'secondary'}>{group.items.length}</Badge>
                </div>
                <div className="space-y-2">
                  {group.items.map((item) => {
                    const moduleTitle = modules.find((entry) => entry.slug === item.module)?.title ?? item.module;
                    const state = urgency(item.dueDate, today, item.status);
                    return (
                      <Link key={item.module + ':' + item.id} to={item.href} className="block rounded-md border p-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <div className="flex items-start gap-3">
                          {state === 'Atrasado' ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" /> :
                            state === 'Hoje' ? <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" /> :
                              <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium">{item.title}</p>
                              <Badge variant="outline">{moduleTitle}</Badge>
                            </div>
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
                </div>
              </section>
            ))}
            {modules.filter((entry) => hasMore[entry.slug as keyof typeof hasMore]).map((entry) => (
              <Button key={entry.slug} variant="outline" size="sm" onClick={() => {
                if (entry.slug === 'obras') setWorksPage((page) => page + 1);
                if (entry.slug === 'juridico') setLexPage((page) => page + 1);
                if (entry.slug === 'inspect') setInspectPage((page) => page + 1);
                if (entry.slug === 'perito') setPeritoPage((page) => page + 1);
                if (entry.slug === 'canil') setVetPage((page) => page + 1);
              }} disabled={entry.query.isFetching}>
                {entry.query.isFetching ? 'A carregar…' : `Carregar mais · ${entry.title}`}
              </Button>
            ))}
          </CardContent>
        </Card>
      )}

      {activeModules.includes('compliance') && (
        <Card>
          <CardContent className="p-4 text-sm text-muted-foreground">
            FKT Conformidade está activo, mas ainda não disponibiliza uma fonte de pendências integrada no painel «Hoje».
            A informação e os registos continuam disponíveis no FKT Conformidade.
          </CardContent>
        </Card>
      )}

      {activeModules.includes('fleet') && (
        <Card>
          <CardContent className="p-4 text-sm text-muted-foreground">
            FKT Frotas está activo, mas ainda não disponibiliza uma fonte de pendências integrada no painel «Hoje».
            Os contratos, compromissos e recebimentos continuam disponíveis nas áreas próprias de Frotas e Tesouraria.
          </CardContent>
        </Card>
      )}

      {errors.length > 0 && (
        <Card role="alert">
          <CardContent className="space-y-3 p-4">
            <p className="text-sm text-muted-foreground">
              Não foi possível consultar integralmente: {errors.map((entry) => entry.title).join(', ')}.
              Os resultados parciais não representam o total de pendências.
            </p>
            <div className="flex flex-wrap gap-2">
              {errors.map((entry) => (
                <Button
                  key={entry.slug}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void entry.query.refetch()}
                  disabled={entry.query.isFetching}
                >
                  {entry.query.isFetching ? 'A tentar…' : `Tentar novamente · ${entry.title}`}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      {modules.some((entry) => hasMore[entry.slug as keyof typeof hasMore]) && (
        <p className="text-xs text-muted-foreground">A lista apresenta os primeiros resultados por módulo. Use «Carregar mais» para consultar os restantes; a contagem corresponde apenas aos itens já carregados.</p>
      )}

    </section>
  );
}
