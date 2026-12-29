import { useModuloActivo } from '@/hooks/useModuloActivo';
import { CoreAttentionBoard } from '@/components/dashboard/CoreAttentionBoard';
import { AppLayout } from '@/components/layout/AppLayout';
import { CountdownWidgetsBoard } from '@/components/dashboard/CountdownWidgetsBoard';
import { GlobalAdminSupportToday } from '@/components/dashboard/GlobalAdminSupportToday';
import { CoreFinanceSummary } from '@/components/dashboard/CoreFinanceSummary';
import { CoreProjectsSubjectsSummary } from '@/components/dashboard/CoreProjectsSubjectsSummary';
import { ActiveModuleDashboardCards } from '@/components/dashboard/ActiveModuleDashboardCards';
import { DashboardPageContainer } from '@/modules/experience/components/DashboardPageContainer';

export default function CoreDashboard() {
  const { isLoading, isError, isModulesError } = useModuloActivo();

  return (
    <AppLayout>
      <DashboardPageContainer>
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
          <div className="col-span-full space-y-3" aria-label="A carregar o espaço de trabalho">
            <div className="h-28 animate-pulse rounded-lg bg-muted" />
            <div className="h-40 animate-pulse rounded-lg bg-muted" />
          </div>
        ) : (
          <>
            <section className="min-w-0" aria-label="Próximos marcos">
              <CountdownWidgetsBoard />
            </section>
            <section className="min-w-0" aria-label="O que exige a minha atenção">
              <CoreAttentionBoard />
            </section>
            <GlobalAdminSupportToday />
          </>
        )}
      </div>
      <CoreProjectsSubjectsSummary />
      </DashboardPageContainer>
    </AppLayout>
  );
}
