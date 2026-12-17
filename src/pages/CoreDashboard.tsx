import { useModuloActivo } from '@/hooks/useModuloActivo';
import { CoreAttentionBoard } from '@/components/dashboard/CoreAttentionBoard';
import { AppLayout } from '@/components/layout/AppLayout';
import { CountdownWidgetsBoard } from '@/components/dashboard/CountdownWidgetsBoard';

export default function CoreDashboard() {
  const { workspace, isLoading, isError } = useModuloActivo();

  return (
    <AppLayout>
      <div className="space-y-6">
        <header className="space-y-1">
          <p className="text-sm text-muted-foreground">FKT Core</p>
          <h1 className="text-2xl font-semibold tracking-tight">Hoje · {new Date().toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })}</h1>
          <p className="text-sm text-muted-foreground">
            O que exige a sua atenção no espaço de trabalho.
          </p>
        </header>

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
