import { QueryState } from '@/components/common/QueryState';
import { useLocation, useNavigate } from 'react-router-dom';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { DashboardMetricCard } from '@/modules/experience/components/DashboardMetricCard';
import { DashboardMetricGrid } from '@/modules/experience/components/DashboardMetricGrid';
import { DashboardPageContainer } from '@/modules/experience/components/DashboardPageContainer';
import { DashboardSectionTitle } from '@/modules/experience/components/DashboardSectionTitle';
import { useProcessos } from '../hooks/useProcessos';
import { usePrazosUrgentes } from '../hooks/usePrazos';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { ProcessoCard } from '../components/ProcessoCard';
import { PrazosBadge } from '../components/PrazosBadge';
import { Button } from '@/components/ui/button';
import { Plus, Briefcase, CalendarClock, FileText } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Search } from 'lucide-react';
import { ProcessoNovoDialog } from '../components/ProcessoNovoDialog';
import { ClientesConflitosCard } from '../components/ClientesConflitosCard';

export function JuridicoDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const { canWrite } = useWorkspaceRole();
  const {
    data: processos,
    isLoading,
    isError: processosError,
    refetch: refetchProcessos,
  } = useProcessos();
  const {
    data: prazosUrgentes,
    isLoading: prazosLoading,
    isError: prazosError,
    refetch: refetchPrazos,
  } = usePrazosUrgentes();
  const [novoOpen, setNovoOpen] = useState(false);
  useEffect(() => {
    if (location.hash === '#novo-processo' && canWrite) {
      setNovoOpen(true);
      navigate(location.pathname, { replace: true });
    }
  }, [location.hash, location.pathname, navigate, canWrite]);
  const [search, setSearch] = useState('');
  const processosFiltrados = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-PT');
    return (processos ?? []).filter((processo) =>
      [processo.titulo, processo.tipo, processo.tribunal]
        .some((value) => value?.toLocaleLowerCase('pt-PT').includes(term))
    );
  }, [processos, search]);

  return (
    <DashboardPageContainer>
      <PageHeader
        title="FKT Jurídico"
        description="Gestão de processos jurídicos."
      />

      <DashboardMetricGrid ariaLabel="Indicadores Jurídico" columns={3}>

        <DashboardMetricCard title="Processos" value={processosError ? '—' : (processos?.length ?? 0)} description={processosError ? 'Não foi possível carregar' : 'Processos no workspace'} icon={<Briefcase className="h-5 w-5" />} loading={isLoading} />
        <DashboardMetricCard title="Prazos urgentes" value={prazosError ? '—' : (prazosUrgentes?.length ?? 0)} description={prazosError ? 'Não foi possível carregar' : 'Nos próximos 7 dias'} icon={<CalendarClock className="h-5 w-5" />} loading={prazosLoading} />
        <DashboardMetricCard title="Resultados da pesquisa" value={processosError ? '—' : processosFiltrados.length} description="Processos correspondentes ao filtro" icon={<FileText className="h-5 w-5" />} loading={isLoading} />
      </DashboardMetricGrid>

      {prazosError ? (
        <section role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <p className="text-sm text-destructive">Não foi possível carregar os prazos urgentes. A lista de prazos pode estar incompleta.</p>
          <Button variant="outline" size="sm" onClick={() => void refetchPrazos()}>Tentar novamente</Button>
        </section>
      ) : prazosUrgentes && prazosUrgentes.length > 0 ? (
        <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4">
          <div className="flex items-center gap-3">
            <PrazosBadge prazos={prazosUrgentes} />
            <span className="text-sm text-muted-foreground">nos próximos 7 dias</span>
          </div>
        </div>
      ) : null}

      <section aria-label="Consulta de processos" className="space-y-3">
        <DashboardSectionTitle>Consulta de processos</DashboardSectionTitle>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <QueryState loading skeletonRows={3}>{null}</QueryState>
          </div>
        ) : processosError ? (
          <section role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
            <p className="text-sm text-destructive">Não foi possível carregar os processos. Não é possível confirmar se existem processos neste workspace.</p>
            <Button variant="outline" size="sm" onClick={() => void refetchProcessos()}>Tentar novamente</Button>
          </section>
        ) : !processos?.length ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Briefcase className="mb-4 h-12 w-12 text-muted-foreground/40" />
            <p className="text-muted-foreground">Nenhum processo criado</p>
            {canWrite && <Button variant="outline" className="mt-4" onClick={() => setNovoOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Criar primeiro processo
            </Button>}
          </div>
        ) : (
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar título, tipo ou tribunal" aria-label="Pesquisar processos" className="pl-9" />
            </div>
            {processosFiltrados.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Não foram encontrados processos para esta pesquisa.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {processosFiltrados.map((processo) => {
                  const prazo = prazosUrgentes?.find((item) => item.processo_id === processo.id);
                  return (
                    <ProcessoCard
                      key={processo.id}
                      processo={processo}
                      proximoPrazo={prazo ?? null}
                    />
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>

      <ClientesConflitosCard />

      <ProcessoNovoDialog open={novoOpen} onOpenChange={setNovoOpen} />
    </DashboardPageContainer>
  );
}
