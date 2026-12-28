import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Link } from 'react-router-dom';
import { Archive, ArrowUpRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { CoreAttentionBoard } from '@/components/dashboard/CoreAttentionBoard';
import { AppLayout } from '@/components/layout/AppLayout';
import { CountdownWidgetsBoard } from '@/components/dashboard/CountdownWidgetsBoard';
import { GlobalAdminSupportToday } from '@/components/dashboard/GlobalAdminSupportToday';
import { DashboardWidgetHeader } from '@/components/dashboard/DashboardWidgetHeader';
import { CoreFinanceSummary } from '@/components/dashboard/CoreFinanceSummary';
import { CoreProjectsSubjectsSummary } from '@/components/dashboard/CoreProjectsSubjectsSummary';

export default function CoreDashboard() {
  const { isLoading, isError, isModulesError } = useModuloActivo();

  return (
    <AppLayout>
      <CoreFinanceSummary />
      <CoreProjectsSubjectsSummary />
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
            <Card>
              <CardContent className="space-y-2 p-4">
                <DashboardWidgetHeader
                  title="FKT Cofre"
                  icon={<Archive className="h-4 w-4" />}
                  trailing={
                    <Link to="/cofre" className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      Abrir Cofre <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  }
                />
                <p className="pl-10 text-sm text-muted-foreground">Arquivo documental transversal do espaço de trabalho.</p>
              </CardContent>
            </Card>
            <GlobalAdminSupportToday />
          </>
        )}
      </div>
    </AppLayout>
  );
}
