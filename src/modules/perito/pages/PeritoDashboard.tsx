import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BriefcaseBusiness, Plus, Search, CalendarClock, ArrowUpRight, ClipboardCheck, Clock3 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { DashboardPageContainer } from '@/modules/experience/components/DashboardPageContainer';
import { DashboardSectionTitle } from '@/modules/experience/components/DashboardSectionTitle';
import { DashboardMetricCard } from '@/modules/experience/components/DashboardMetricCard';
import { DashboardMetricGrid } from '@/modules/experience/components/DashboardMetricGrid';
import { QueryState } from '@/components/common/QueryState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';

type PeritoCase = {
  id: string;
  reference: string;
  title: string;
  status: string;
  scope: string | null;
  received_at: string | null;
  due_at: string | null;
  created_at: string;
};

type PeritoQueryResult<T> = PromiseLike<{
  data: T | null;
  error: { message: string } | null;
}>;

type PeritoDataClient = {
  from: (table: 'perito_cases') => {
    select: (columns: string) => {
      eq: (column: 'workspace_id', value: string) => {
        order: (column: 'created_at', options: { ascending: boolean }) => PeritoQueryResult<PeritoCase[]>;
      };
    };
  };
  rpc: (fn: 'perito_create_case', args: {
    _workspace_id: string;
    _reference: string;
    _title: string;
    _scope: string | null;
    _received_at: null;
    _due_at: null;
  }) => PeritoQueryResult<string>;
};

const peritoDb = supabase as unknown as PeritoDataClient;

const statusLabels: Record<string, string> = {
  draft: 'Rascunho',
  open: 'Aberto',
  in_progress: 'Em curso',
  under_review: 'Em revisão',
  closed: 'Concluído',
  archived: 'Arquivado',
};

export function PeritoDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const { workspace } = useModuloActivo();
  const { canWrite } = useWorkspaceRole();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  useEffect(() => {
    if (location.hash === '#novo-processo') {
      if (canWrite) setDialogOpen(true);
      navigate(location.pathname, { replace: true });
    }
  }, [canWrite, location.hash, location.pathname, navigate]);
  const [reference, setReference] = useState('');
  const [title, setTitle] = useState('');
  const [scope, setScope] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const casesQuery = useQuery({
    queryKey: ['perito-cases', workspace?.id],
    enabled: !!workspace?.id,
    queryFn: async () => {
      const { data, error } = await peritoDb
        .from('perito_cases')
        .select('id, reference, title, status, scope, received_at, due_at, created_at')
        .eq('workspace_id', workspace!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as PeritoCase[];
    },
  });

  const createCase = useMutation({
    mutationFn: async () => {
      if (!canWrite) throw new Error('Sem permissão para criar processos neste workspace.');
      if (!workspace?.id) throw new Error('Workspace não seleccionado.');
      const { data, error } = await peritoDb.rpc('perito_create_case', {
        _workspace_id: workspace.id,
        _reference: reference.trim(),
        _title: title.trim(),
        _scope: scope.trim() || null,
        _received_at: null,
        _due_at: null,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['perito-cases', workspace?.id] });
      toast.success('Processo criado.');
      setDialogOpen(false);
      setReference('');
      setTitle('');
      setScope('');
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível criar o processo.'),
  });

  const allCases = casesQuery.data ?? [];
  const activeCases = allCases.filter(item => ['open', 'in_progress'].includes(item.status));
  const reviewCases = allCases.filter(item => item.status === 'under_review');

  const cases = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-PT');
    return (casesQuery.data ?? []).filter((item) =>
      (statusFilter === 'all' || item.status === statusFilter) &&
      (!term || item.reference.toLocaleLowerCase('pt-PT').includes(term) ||
      item.title.toLocaleLowerCase('pt-PT').includes(term) ||
      (item.scope ?? '').toLocaleLowerCase('pt-PT').includes(term))
    );
  }, [casesQuery.data, search, statusFilter]);

  return (
    <DashboardPageContainer>
      <PageHeader
        title="FKT Vistoria"
        description="Processos de peritagem, imóveis e vistorias."
      />
      <div className="flex justify-end"><Button asChild variant="outline"><Link to="/perito/imoveis">Consultar imóveis e histórico</Link></Button></div>

      

      <DashboardMetricGrid ariaLabel="Indicadores Perito" columns={3}>

        <DashboardMetricCard title="Processos" value={casesQuery.isError ? '—' : allCases.length} description={casesQuery.isError ? 'Não foi possível carregar' : 'Processos no workspace'} icon={<BriefcaseBusiness className="h-5 w-5" />} loading={casesQuery.isLoading} />
        <DashboardMetricCard title="Em curso" value={casesQuery.isError ? '—' : activeCases.length} description={casesQuery.isError ? 'Não foi possível carregar' : 'Processos abertos ou em execução'} icon={<Clock3 className="h-5 w-5" />} loading={casesQuery.isLoading} />
        <DashboardMetricCard title="Em revisão" value={casesQuery.isError ? '—' : reviewCases.length} description={casesQuery.isError ? 'Não foi possível carregar' : 'Processos à espera de revisão'} icon={<ClipboardCheck className="h-5 w-5" />} loading={casesQuery.isLoading} />
      </DashboardMetricGrid>

      <section aria-label="Consulta de processos" className="space-y-3">
        <DashboardSectionTitle>Consulta de processos</DashboardSectionTitle>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar referência, processo ou âmbito…" className="pl-9" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger aria-label="Filtrar processos por estado" className="w-full sm:w-[190px]">
              <SelectValue placeholder="Todos os estados" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os estados</SelectItem>
              {Object.entries(statusLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Badge variant="outline">{cases.length} {cases.length === 1 ? 'processo' : 'processos'}</Badge>
        </div>

      {casesQuery.isLoading ? <QueryState loading skeletonRows={4}>{null}</QueryState> :
        casesQuery.isError ? <QueryState error="Não foi possível carregar os processos. Verifique o acesso ao workspace." onRetry={() => void casesQuery.refetch()}>{null}</QueryState> :
        cases.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center py-12 text-center">
            <BriefcaseBusiness className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="font-medium">{search || statusFilter !== 'all' ? 'Não foram encontrados processos' : 'Ainda não existem processos'}</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">{search || statusFilter !== 'all' ? 'Altere a pesquisa ou o estado seleccionado.' : 'Crie o primeiro processo para iniciar o registo de uma peritagem.'}</p>
            {!search && statusFilter === 'all' && canWrite && <Button className="mt-4" onClick={() => setDialogOpen(true)}><Plus className="mr-2 h-4 w-4" />Criar primeiro processo</Button>}
          </CardContent></Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {cases.map((item) => (
              <Link key={item.id} to={`/perito/processo/${item.id}`} className="block">
                <Card className="h-full transition-colors hover:border-primary/50">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-muted-foreground">{item.reference}</p>
                        <CardTitle className="mt-1 line-clamp-2 text-base">{item.title}</CardTitle>
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm text-muted-foreground">
                    <Badge variant="outline">{statusLabels[item.status] ?? item.status}</Badge>
                    {item.scope && <p className="line-clamp-2">{item.scope}</p>}
                    {item.due_at && <p className="flex items-center gap-2"><CalendarClock className="h-4 w-4" />Prazo: {new Date(item.due_at).toLocaleDateString('pt-PT')}</p>}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )
      }
      </section>

      <Dialog open={dialogOpen && canWrite} onOpenChange={(open) => setDialogOpen(open && canWrite)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo processo de peritagem</DialogTitle>
            <DialogDescription>Registe a referência interna e o objecto do trabalho. Os dados podem ser complementados no detalhe do processo.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><label className="text-sm font-medium" htmlFor="perito-reference">Referência</label><Input id="perito-reference" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={64} placeholder="Ex.: PER-2026-001" /></div>
            <div className="space-y-2"><label className="text-sm font-medium" htmlFor="perito-title">Título do processo</label><Input id="perito-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={240} placeholder="Ex.: Vistoria a imóvel habitacional" /></div>
            <div className="space-y-2"><label className="text-sm font-medium" htmlFor="perito-scope">Âmbito (opcional)</label><Textarea id="perito-scope" value={scope} onChange={(event) => setScope(event.target.value)} maxLength={5000} placeholder="Descreva brevemente o objecto da peritagem." /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={() => createCase.mutate()} disabled={!canWrite || createCase.isPending || reference.trim().length < 1 || title.trim().length < 2}>{createCase.isPending ? 'A criar…' : 'Criar processo'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardPageContainer>
  );
}
