import { useModuloActivo } from '@/hooks/useModuloActivo';
import { CountdownWidgetsBoard } from '@/components/dashboard/CountdownWidgetsBoard';
import { CorePlanner } from '@/components/dashboard/CorePlanner';
import { AppLayout } from '@/components/layout/AppLayout';

export default function CoreDashboard() {
  const { workspace, moduloActivo } = useModuloActivo();

  return (
    <AppLayout>
      <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
        <header className="space-y-1">
          <p className="text-sm text-muted-foreground">FKT Core</p>
          <h1 className="text-2xl font-semibold tracking-tight">O seu espaço de trabalho</h1>
          <p className="text-sm text-muted-foreground">
            Ferramentas comuns ao workspace, independentemente do módulo activo.
          </p>
          {workspace?.name && (
            <p className="pt-2 text-sm font-medium">
              {workspace.name}{moduloActivo?.nome ? ` · ${moduloActivo.nome}` : ''}
            </p>
          )}
        </header>

        <CountdownWidgetsBoard />
        <CorePlanner />
      </div>
    </AppLayout>
  );
}
