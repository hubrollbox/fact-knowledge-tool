import { useModuloActivo } from '@/hooks/useModuloActivo';
import { CoreAttentionBoard } from '@/components/dashboard/CoreAttentionBoard';
import { CorePlanner } from '@/components/dashboard/CorePlanner';
import { CountdownWidgetsBoard } from '@/components/dashboard/CountdownWidgetsBoard';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { ArrowRight, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function CoreDashboard() {
  const { workspace, isLoading, isError } = useModuloActivo();

  return (
    <AppLayout>
      <div className="space-y-6">
        <header className="space-y-1">
          <p className="text-sm text-muted-foreground">FKT Core</p>
          <h1 className="text-2xl font-semibold tracking-tight">O seu espaço de trabalho</h1>
          <p className="text-sm text-muted-foreground">
            Um único ambiente de trabalho, com as tarefas e pendências de todos os módulos activos.
          </p>
          {workspace?.name && (
            <p className="pt-2 text-sm font-medium">
              {workspace.name}
            </p>
          )}
        </header>

        <section className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-md bg-primary/10 p-2 text-primary">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-semibold">Módulos e activações</h2>
              <p className="text-sm text-muted-foreground">
                Consulte os módulos disponíveis, acompanhe os pedidos e solicite novas activaçōes.
              </p>
            </div>
          </div>
          <Button asChild className="shrink-0">
            <Link to="/onboarding/modulos">
              Consultar módulos <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </section>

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
            <CountdownWidgetsBoard />
            <CoreAttentionBoard />
            <CorePlanner />
          </>
        )}
      </div>
    </AppLayout>
  );
}
