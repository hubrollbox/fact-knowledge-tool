import { useModuloActivo } from '@/hooks/useModuloActivo';
import { CoreAttentionBoard } from '@/components/dashboard/CoreAttentionBoard';
import { AppLayout } from '@/components/layout/AppLayout';
import { CountdownWidgetsBoard } from '@/components/dashboard/CountdownWidgetsBoard';
import { PageHeader } from '@/modules/experience/components/PageHeader';

export default function CoreDashboard() {
  const { isLoading, isError } = useModuloActivo();

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title={`Hoje · ${new Date().toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })}`}
          description="FKT Core · O que exige a sua atenção no espaço de trabalho."
        />

        {isError ? (
          <section role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-4">
            <h2 className="font-medium">Não foi possível carregar o espaço de trabalho</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              O dashboard não consegue confirmar os módulos e os dados deste workspace. Verifique a ligação e tente novamente.
            </p>
          </section>
        ) : isLoading ? (
          <div className="space-y-3" aria-label="A carregar o espaço de trabalho">
            <div className="h-28 animate-pulse rounded-lg bg-muted" />
            <div className="h-40 animate-pulse rounded-lg bg-muted" />
          </div>
        ) : (
          <>
            <CoreAttentionBoard />
            <CountdownWidgetsBoard />
          </>
        )}
      </div>
    </AppLayout>
  );
}
