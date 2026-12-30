import { useModuloActivo } from '@/hooks/useModuloActivo';
import { CoreAttentionBoard } from '@/components/dashboard/CoreAttentionBoard';
import { AppLayout } from '@/components/layout/AppLayout';
import { CountdownWidgetsBoard } from '@/components/dashboard/CountdownWidgetsBoard';
import { GlobalAdminSupportToday } from '@/components/dashboard/GlobalAdminSupportToday';
import { CoreFinanceSummary } from '@/components/dashboard/CoreFinanceSummary';
import { CoreProjectsSubjectsSummary } from '@/components/dashboard/CoreProjectsSubjectsSummary';
import { ActiveModuleDashboardCards } from '@/components/dashboard/ActiveModuleDashboardCards';
import { DashboardPageContainer } from '@/modules/experience/components/DashboardPageContainer';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { DashboardSectionTitle } from '@/modules/experience/components/DashboardSectionTitle';

export default function CoreDashboard() {
  const { isLoading, isError, isModulesError } = useModuloActivo();

  return (
    <AppLayout>
      <DashboardPageContainer>
      <PageHeader
        title="Painel de gestão"
        description="Visão transversal da actividade, tesouraria e operações do workspace."
      />
      <CountdownWidgetsBoard />
      <CoreFinanceSummary />
      <ActiveModuleDashboardCards />
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
        {isError && !isModulesError ? (
          <section role="alert" className="col-span-full rounded-lg border border-destructive/40 bg-destructive/5 p-4">
            <h2 className="font-medium">Não foi possível carregar o espaço de trabalho</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              O dashboard não consegue confirmar os módulos e os dados deste workspace. Verifique a ligação e tente novamente.
            </p>
          </section>
        ) : isLoading ? (
          <div className="col-span-full space-y-3" role="status" aria-label="A carregar o espaço de trabalho" aria-live="polite" aria-busy="true">
            <div aria-hidden="true" className="h-28 animate-pulse rounded-lg bg-muted" />
            <div aria-hidden="true" className="h-40 animate-pulse rounded-lg bg-muted" />
          </div>
        ) : (
          <>
            <section className="min-w-0 space-y-3" aria-label="O que exige a minha atenção">
              <DashboardSectionTitle>O que exige a minha atenção</DashboardSectionTitle>
              <CoreAttentionBoard />
            </section>
            <section className="min-w-0 space-y-3" aria-label="Apoio administrativo">
              <DashboardSectionTitle>Apoio administrativo</DashboardSectionTitle>
              <GlobalAdminSupportToday />
            </section>
          </>
        )}
      </div>
      <section className="space-y-3" aria-label="Projectos e assuntos">
        <DashboardSectionTitle>Projectos e assuntos</DashboardSectionTitle>
        <CoreProjectsSubjectsSummary />
      </section>
      </DashboardPageContainer>
    </AppLayout>
  );
}
