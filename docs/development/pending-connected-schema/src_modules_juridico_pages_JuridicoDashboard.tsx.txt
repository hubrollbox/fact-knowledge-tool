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
    const tiposDossierLabels: Record<string, string> = {
      processo_judicial_administrativo: 'processo judicial administrativo',
      contrato: 'contrato',
      parecer_consulta: 'parecer consulta jurídica',
      investigacao_averiguacao: 'investigação averiguação',
      due_diligence: 'due diligence',
      conformidade_regulatoria: 'conformidade regulatória',
      outro: 'outro assunto jurídico',
    };
    return (processos ?? []).filter((processo) =>
      [
        processo.titulo,
        tiposDossierLabels[processo.tipo_dossier] ?? processo.tipo_dossier,
        processo.tipo,
        processo.tribunal,
        processo.numero_processo,
        processo.referencia,
      ].some((value) => value?.toLocaleLowerCase('pt-PT').includes(term))
    );
  }, [processos, search]);

  return (
    <DashboardPageContainer>
      <PageHeader
        title="FKT Jurídico"
        description="Gestão de dossiers jurídicos, intervenientes, factos e evidências."
      />

      <DashboardMetricGrid ariaLabel="Indicadores Jurídico" columns={3}>

        <DashboardMetricCard title="Dossiers" value={processosError ? '—' : (processos?.length ?? 0)} description={processosError ? 'Não foi possível carregar' : 'Dossiers no workspace'} icon={<Briefcase className="h-5 w-5" />} loading={isLoading} />
        <DashboardMetricCard title="Prazos urgentes" value={prazosError ? '—' : (prazosUrgentes?.length ?? 0)} description={prazosError ? 'Não foi possível carregar' : 'Nos próximos 7 dias'} icon={<CalendarClock className="h-5 w-5" />} loading={prazosLoading} />
        <DashboardMetricCard title="Resultados da pesquisa" value={processosError ? '—' : processosFiltrados.length} description="Dossiers correspondentes ao filtro" icon={<FileText className="h-5 w-5" />} loading={isLoading} />
      </DashboardMetricGrid>

      <section aria-label="Prazos urgentes" className="space-y-3">
        <DashboardSectionTitle>Prazos urgentes</DashboardSectionTitle>
        <QueryState
          loading={prazosLoading}
          error={prazosError ? 'Não foi possível carregar os prazos urgentes. A lista pode estar incompleta.' : null}
          empty={!prazosLoading && !prazosError && !prazosUrgentes?.length}
          emptyMessage="Não existem prazos urgentes nos próximos 7 dias."
          onRetry={() => void refetchPrazos()}
          skeletonRows={1}
        >
          <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4">
            <div className="flex items-center gap-3">
              <PrazosBadge prazos={prazosUrgentes ?? []} />
              <span className="text-sm text-muted-foreground">nos próximos 7 dias</span>
            </div>
          </div>
        </QueryState>
      </section>

      <section aria-label="Consulta de dossiers" className="space-y-3">
        <DashboardSectionTitle>Consulta de dossiers</DashboardSectionTitle>
        <QueryState
          loading={isLoading}
          error={processosError ? 'Não foi possível carregar os dossiers. Não é possível confirmar se existem dossiers neste workspace.' : null}
          empty={!isLoading && !processosError && !processos?.length}
          emptyMessage="Nenhum dossier criado."
          emptyAction={canWrite ? <Button variant="outline" onClick={() => setNovoOpen(true)}><Plus className="mr-1.5 h-4 w-4" />Criar primeiro dossier</Button> : null}
          onRetry={() => { void refetchProcessos(); }}
          skeletonRows={3}
        >
          {!!processos?.length && <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar título, tipo, referência, número ou tribunal" aria-label="Pesquisar dossiers" className="pl-9" />
            </div>
            <QueryState
              empty={processosFiltrados.length === 0}
              emptyMessage="Não foram encontrados dossiers para esta pesquisa."
            >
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
            </QueryState>
          </>}
        </QueryState>
      </section>

      <ClientesConflitosCard />

      <ProcessoNovoDialog open={novoOpen} onOpenChange={setNovoOpen} />
    </DashboardPageContainer>
  );
}
