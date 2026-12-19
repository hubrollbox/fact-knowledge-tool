import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, MessageSquare, Blocks } from 'lucide-react';

type Props = {
  usersTotal: number | undefined;
  workspacesTotal: number | undefined;
  isLoading: boolean;
  isError: boolean;
  supportPending: number | undefined;
  activeModuleAssignments: number | undefined;
  activeModuleTypes: number | undefined;
  modulesLoading: boolean;
  modulesError: boolean;
  onOpenSupport: () => void;
};

export function GlobalAdminOverview({ usersTotal, workspacesTotal, isLoading, isError, supportPending, activeModuleAssignments, activeModuleTypes, modulesLoading, modulesError, onOpenSupport }: Props) {
  return (
    <Card id="overview" className="scroll-mt-24">
      <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" />Visão global</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        {isLoading ? <p className="text-sm text-muted-foreground">A carregar visão global…</p> : isError ? <p className="text-sm text-destructive">Não foi possível carregar a visão global.</p> : (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border p-4"><p className="text-sm text-muted-foreground">Contas registadas</p><p className="text-2xl font-semibold">{usersTotal ?? 0}</p></div>
            <div className="rounded-md border p-4"><p className="text-sm text-muted-foreground">Workspaces</p><p className="text-2xl font-semibold">{workspacesTotal ?? 0}</p></div>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-md border p-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Blocks className="h-4 w-4" />Activações de módulos</div>
            {modulesLoading ? <p className="mt-1 text-sm text-muted-foreground">A carregar…</p> : modulesError ? <p className="mt-1 text-sm text-destructive">Não foi possível carregar.</p> : <><p className="mt-1 text-2xl font-semibold tabular-nums">{activeModuleAssignments ?? '—'}</p><p className="text-xs text-muted-foreground">{activeModuleTypes ?? 0} tipos de módulo activos</p></>}
          </div>
        </div>
        <div className="border-t pt-4 space-y-3">
          <div><h3 className="font-semibold">Pendências do dia</h3><p className="text-sm text-muted-foreground">Pedidos de suporte que aguardam tratamento pela administração.</p></div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
            <div className="flex items-center gap-3"><MessageSquare className="h-5 w-5 text-muted-foreground" /><div><p className="font-medium">Pedidos de suporte por tratar</p><p className="text-xs text-muted-foreground">Pedidos ainda não resolvidos</p></div><span className="text-2xl font-semibold tabular-nums">{supportPending ?? '—'}</span></div>
            <button type="button" onClick={onOpenSupport} className="text-sm font-medium text-primary underline underline-offset-4">Abrir pedidos</button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
