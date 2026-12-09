import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { History } from 'lucide-react';

type AuditEntry = {
  id: string;
  actor_email: string;
  action: string;
  target_email: string;
  note: string | null;
  created_at: string;
};

type Props = {
  entries: AuditEntry[] | undefined;
  isLoading: boolean;
  isError: boolean;
};

export function GlobalAdminAccountAudit({ entries, isLoading, isError }: Props) {
  return (
    <Card id="audit" className="scroll-mt-24">
      <CardHeader><CardTitle className="flex items-center gap-2"><History className="h-5 w-5" />Histórico administrativo</CardTitle></CardHeader>
      <CardContent>
        {isLoading ? <p className="text-sm text-muted-foreground">A carregar histórico…</p> : isError ? <p className="text-sm text-destructive">Não foi possível carregar o histórico.</p> : (entries ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Ainda não existem operações registadas.</p> : (
          <div className="space-y-3">{entries?.map(entry => <div key={entry.id} className="border-b pb-3 text-sm last:border-0"><p className="font-medium">{entry.action === 'admin_added' ? 'Administrador adicionado' : 'Administrador removido'}: {entry.target_email}</p><p className="text-muted-foreground">Por {entry.actor_email} · {new Date(entry.created_at).toLocaleString('pt-PT')}</p>{entry.note && <p className="text-muted-foreground">{entry.note}</p>}</div>)}</div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">São apresentadas as 100 operações mais recentes de gestão de administradores. O histórico é append-only para os papéis da aplicação.</p>
      </CardContent>
    </Card>
  );
}
