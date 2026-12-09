import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users } from 'lucide-react';

type Props = {
  usersTotal: number | undefined;
  workspacesTotal: number | undefined;
  isLoading: boolean;
  isError: boolean;
};

export function GlobalAdminOverview({ usersTotal, workspacesTotal, isLoading, isError }: Props) {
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
      </CardContent>
    </Card>
  );
}
