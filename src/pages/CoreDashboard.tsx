import { useModuloActivo } from '@/hooks/useModuloActivo';
import { CoreAttentionBoard } from '@/components/dashboard/CoreAttentionBoard';
import { CorePlanner } from '@/components/dashboard/CorePlanner';
import { CountdownWidgetsBoard } from '@/components/dashboard/CountdownWidgetsBoard';
import { AppLayout } from '@/components/layout/AppLayout';

export default function CoreDashboard() {
  const { workspace, moduloActivo } = useModuloActivo();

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
              {workspace.name}{moduloActivo?.nome ? ` · ${moduloActivo.nome}` : ''}
            </p>
          )}
        </header>

        <CountdownWidgetsBoard />
        <CoreAttentionBoard />
        <CorePlanner />
      </div>
    </AppLayout>
  );
}
