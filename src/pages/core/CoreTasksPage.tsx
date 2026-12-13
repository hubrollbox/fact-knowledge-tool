import { CorePlanner } from '@/components/dashboard/CorePlanner';

export default function CoreTasksPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground">FKT Core</p>
        <h1 className="text-2xl font-semibold tracking-tight">Tarefas</h1>
        <p className="text-sm text-muted-foreground">Organização das tarefas partilhadas no espaço de trabalho.</p>
      </header>
      <CorePlanner />
    </div>
  );
}
