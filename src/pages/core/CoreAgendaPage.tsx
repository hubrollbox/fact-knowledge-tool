import { CountdownWidgetsBoard } from '@/components/dashboard/CountdownWidgetsBoard';

export default function CoreAgendaPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground">FKT Core</p>
        <h1 className="text-2xl font-semibold tracking-tight">Agenda</h1>
        <p className="text-sm text-muted-foreground">Marcos e datas importantes do espaço de trabalho.</p>
      </header>
      <CountdownWidgetsBoard />
    </div>
  );
}
