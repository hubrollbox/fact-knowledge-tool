import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users } from 'lucide-react';

type UserRow = {
  user_id: string;
  email: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  is_global_admin: boolean;
  workspace_count: number;
};
type WorkspaceRow = {
  workspace_id: string;
  name: string | null;
  module: string;
  owner_user_id: string;
  owner_email: string | null;
  created_at: string;
  member_count: number;
};
type Props = {
  data: { users: UserRow[]; workspaces: WorkspaceRow[] } | undefined;
  isLoading: boolean;
  isError: boolean;
};

export function GlobalAdminDirectory({ data, isLoading, isError }: Props) {
  return (
    <Card id="users-workspaces" className="scroll-mt-24">
      <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" />Utilizadores e workspaces</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        {isLoading ? <p className="text-sm text-muted-foreground">A carregar dados…</p> : isError ? <p className="text-sm text-destructive">Não foi possível carregar os dados.</p> : (
          <>
            <section className="space-y-2">
              <h3 className="font-medium">Utilizadores</h3>
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left"><tr><th className="p-3">Conta</th><th className="p-3">Registo</th><th className="p-3">Último acesso</th><th className="p-3">Workspaces</th><th className="p-3">Papel global</th></tr></thead>
                  <tbody className="divide-y">{data?.users.map(u => <tr key={u.user_id}><td className="p-3">{u.email ?? 'Email indisponível'}</td><td className="p-3 whitespace-nowrap">{new Date(u.created_at).toLocaleDateString('pt-PT')}</td><td className="p-3 whitespace-nowrap">{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString('pt-PT') : 'Nunca'}</td><td className="p-3">{u.workspace_count}</td><td className="p-3">{u.is_global_admin ? 'Administrador Global' : 'Utilizador'}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
            <section className="space-y-2">
              <h3 className="font-medium">Workspaces</h3>
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left"><tr><th className="p-3">Workspace</th><th className="p-3">Módulo</th><th className="p-3">Responsável</th><th className="p-3">Membros associados</th><th className="p-3">Criado</th></tr></thead>
                  <tbody className="divide-y">{data?.workspaces.map(w => <tr key={w.workspace_id}><td className="p-3">{w.name || 'Sem nome'}</td><td className="p-3">{w.module}</td><td className="p-3">{w.owner_email ?? 'Conta indisponível'}</td><td className="p-3">{w.member_count}</td><td className="p-3 whitespace-nowrap">{new Date(w.created_at).toLocaleDateString('pt-PT')}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
            <p className="text-xs text-muted-foreground">Consulta apenas metadados de contas e workspaces. Não apresenta documentos, processos, ocorrências ou outros dados operacionais dos módulos.</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
