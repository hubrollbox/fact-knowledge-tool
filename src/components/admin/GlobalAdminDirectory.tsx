import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Users } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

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
type DirectoryData = {
  users: UserRow[];
  users_total: number;
  workspaces: WorkspaceRow[];
  workspaces_total: number;
};
type Props = {
  data: DirectoryData | undefined;
  isLoading: boolean;
  isError: boolean;
  usersSearch: string;
  onUsersSearchChange: (value: string) => void;
  usersPage: number;
  onUsersPageChange: (page: number) => void;
  workspacesSearch: string;
  onWorkspacesSearchChange: (value: string) => void;
  workspacesPage: number;
  onWorkspacesPageChange: (page: number) => void;
};

type EntityDetail = { type: 'user' | 'workspace'; user?: { user_id: string; email: string | null; created_at: string; last_sign_in_at: string | null; is_global_admin: boolean }; workspaces?: { workspace_id: string; name: string | null; module: string; role: string; created_at: string }[]; workspace?: { workspace_id: string; name: string | null; module: string; owner_user_id: string; owner_email: string | null; created_at: string; updated_at: string }; members?: { user_id: string; email: string | null; role: string; created_at: string }[]; member_count?: number; active_modules?: { module_slug: string; activated_at: string | null; activated_by_email: string | null }[]; core_trial?: { status: 'legacy' | 'module_active' | 'trial_active' | 'expired'; started_at?: string; expires_at?: string } };

const PAGE_SIZE = 25;

const MODULE_LABELS: Record<string, string> = {
  core: 'FKT Core',
  obras: 'FKT Obras',
  inspect: 'FKT Inspecção',
  perito: 'FKT Vistoria',
  juridico: 'FKT Jurídico',
  canil: 'FKT Veterinária',
  compliance: 'FKT Conformidade',
};

function Pagination({ page, total, onPageChange }: { page: number; total: number; onPageChange: (page: number) => void }) {
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p className="text-muted-foreground">Página {page + 1} de {pageCount} · {total} registos</p>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" disabled={page === 0} onClick={() => onPageChange(page - 1)}>Anterior</Button>
        <Button type="button" size="sm" variant="outline" disabled={(page + 1) * PAGE_SIZE >= total} onClick={() => onPageChange(page + 1)}>Seguinte</Button>
      </div>
    </div>
  );
}

export function GlobalAdminDirectory({
  data, isLoading, isError,
  usersSearch, onUsersSearchChange, usersPage, onUsersPageChange,
  workspacesSearch, onWorkspacesSearchChange, workspacesPage, onWorkspacesPageChange,
}: Props) {
  const [selectedEntity, setSelectedEntity] = useState<{ type: 'user' | 'workspace'; id: string } | null>(null);
  const detail = useQuery({
    queryKey: ['global-admin-entity-detail', selectedEntity],
    enabled: selectedEntity !== null,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_entity_detail', {
        _user_id: selectedEntity?.type === 'user' ? selectedEntity.id : null,
        _workspace_id: selectedEntity?.type === 'workspace' ? selectedEntity.id : null,
      });
      if (error) throw error;
      return data as unknown as EntityDetail;
    },
  });
  return (
    <>
    <Card id="users-workspaces" className="scroll-mt-24">
      <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" />Utilizadores e workspaces</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        {isLoading ? <p className="text-sm text-muted-foreground">A carregar dados…</p> : isError ? <p className="text-sm text-destructive">Não foi possível carregar os dados.</p> : (
          <>
            <section className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="font-medium">Utilizadores</h3>
                <Input aria-label="Pesquisar utilizadores por email ou identificador" placeholder="Pesquisar utilizadores…" value={usersSearch} onChange={event => onUsersSearchChange(event.target.value)} className="sm:max-w-xs" />
              </div>
              <div className="hidden overflow-x-auto rounded-md border md:block">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left"><tr><th className="p-3">Conta</th><th className="p-3">Registo</th><th className="p-3">Último acesso</th><th className="p-3">Workspaces</th><th className="p-3">Papel global</th><th className="p-3">Detalhe</th></tr></thead>
                  <tbody className="divide-y">
                    {data?.users.map(u => <tr key={u.user_id}><td className="p-3">{u.email ?? 'Email indisponível'}</td><td className="p-3 whitespace-nowrap">{new Date(u.created_at).toLocaleDateString('pt-PT')}</td><td className="p-3 whitespace-nowrap">{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString('pt-PT') : 'Nunca'}</td><td className="p-3">{u.workspace_count}</td><td className="p-3">{u.is_global_admin ? 'Administrador Global' : 'Utilizador'}</td><td className="p-3"><Button type="button" size="sm" variant="outline" onClick={() => setSelectedEntity({ type: 'user', id: u.user_id })}>Ver detalhe</Button></td></tr>)}
                    {data?.users.length === 0 && <tr><td className="p-4 text-center text-muted-foreground" colSpan={6}>Não foram encontrados utilizadores.</td></tr>}
                  </tbody>
                </table>
              </div>
              <div className="space-y-2 md:hidden">
                {data?.users.map(u => (
                  <article key={u.user_id} className="space-y-2 rounded-md border p-3 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 break-all font-medium">{u.email ?? 'Email indisponível'}</p>
                      <span className="shrink-0 text-xs text-muted-foreground">{u.is_global_admin ? 'Administrador Global' : 'Utilizador'}</span>
                    </div>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
                      <div><dt className="text-xs text-muted-foreground">Registo</dt><dd>{new Date(u.created_at).toLocaleDateString('pt-PT')}</dd></div>
                      <div><dt className="text-xs text-muted-foreground">Workspaces</dt><dd>{u.workspace_count}</dd></div>
                      <div className="col-span-2"><dt className="text-xs text-muted-foreground">Último acesso</dt><dd>{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString('pt-PT') : 'Nunca'}</dd></div>
                    </dl>
                    <Button type="button" size="sm" variant="outline" className="min-h-11 w-full" onClick={() => setSelectedEntity({ type: 'user', id: u.user_id })}>Ver detalhe</Button>
                  </article>
                ))}
                {data?.users.length === 0 && <p className="rounded-md border p-4 text-center text-sm text-muted-foreground">Não foram encontrados utilizadores.</p>}
              </div>
              <Pagination page={usersPage} total={data?.users_total ?? 0} onPageChange={onUsersPageChange} />
            </section>
            <section className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="font-medium">Workspaces</h3>
                <Input aria-label="Pesquisar workspaces por nome, responsável ou identificador" placeholder="Pesquisar workspaces…" value={workspacesSearch} onChange={event => onWorkspacesSearchChange(event.target.value)} className="sm:max-w-xs" />
              </div>
              <div className="hidden overflow-x-auto rounded-md border md:block">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left"><tr><th className="p-3">Workspace</th><th className="p-3">Módulo</th><th className="p-3">Responsável</th><th className="p-3">Membros associados</th><th className="p-3">Criado</th><th className="p-3">Detalhe</th></tr></thead>
                  <tbody className="divide-y">
                    {data?.workspaces.map(w => <tr key={w.workspace_id}><td className="p-3">{w.name || 'Sem nome'}</td><td className="p-3">{w.module}</td><td className="p-3">{w.owner_email ?? 'Conta indisponível'}</td><td className="p-3">{w.member_count}</td><td className="p-3 whitespace-nowrap">{new Date(w.created_at).toLocaleDateString('pt-PT')}</td><td className="p-3"><Button type="button" size="sm" variant="outline" onClick={() => setSelectedEntity({ type: 'workspace', id: w.workspace_id })}>Ver detalhe</Button></td></tr>)}
                    {data?.workspaces.length === 0 && <tr><td className="p-4 text-center text-muted-foreground" colSpan={6}>Não foram encontrados workspaces.</td></tr>}
                  </tbody>
                </table>
              </div>
              <div className="space-y-2 md:hidden">
                {data?.workspaces.map(w => (
                  <article key={w.workspace_id} className="space-y-2 rounded-md border p-3 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 font-medium">{w.name || 'Sem nome'}</p>
                      <span className="shrink-0 rounded bg-muted px-2 py-1 text-xs">{w.module}</span>
                    </div>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
                      <div className="col-span-2"><dt className="text-xs text-muted-foreground">Responsável</dt><dd className="break-all">{w.owner_email ?? 'Conta indisponível'}</dd></div>
                      <div><dt className="text-xs text-muted-foreground">Membros associados</dt><dd>{w.member_count}</dd></div>
                      <div><dt className="text-xs text-muted-foreground">Criado</dt><dd>{new Date(w.created_at).toLocaleDateString('pt-PT')}</dd></div>
                    </dl>
                    <Button type="button" size="sm" variant="outline" className="min-h-11 w-full" onClick={() => setSelectedEntity({ type: 'workspace', id: w.workspace_id })}>Ver detalhe</Button>
                  </article>
                ))}
                {data?.workspaces.length === 0 && <p className="rounded-md border p-4 text-center text-sm text-muted-foreground">Não foram encontrados workspaces.</p>}
              </div>
              <Pagination page={workspacesPage} total={data?.workspaces_total ?? 0} onPageChange={onWorkspacesPageChange} />
            </section>
            <p className="text-xs text-muted-foreground">Consulta apenas metadados de contas e workspaces. Os resultados são pesquisados e paginados no servidor; não são descarregadas listas completas para o browser.</p>
          </>
        )}
      </CardContent>
    </Card>
    <Dialog open={selectedEntity !== null} onOpenChange={open => { if (!open) setSelectedEntity(null); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{selectedEntity?.type === 'user' ? 'Detalhe do utilizador' : 'Detalhe do workspace'}</DialogTitle>
          <DialogDescription>Metadados operacionais. Não são apresentados tokens ou credenciais.</DialogDescription>
        </DialogHeader>
        {detail.isLoading ? <p className="text-sm text-muted-foreground">A carregar detalhe…</p> : detail.isError ? <p role="alert" className="text-sm text-destructive">Não foi possível carregar o detalhe.</p> : detail.data?.type === 'user' && detail.data.user ? (
          <div className="space-y-4 text-sm">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div><dt className="text-muted-foreground">Email</dt><dd className="font-medium">{detail.data.user.email ?? 'Indisponível'}</dd></div>
              <div><dt className="text-muted-foreground">Papel global</dt><dd>{detail.data.user.is_global_admin ? 'Administrador Global' : 'Utilizador'}</dd></div>
              <div><dt className="text-muted-foreground">Criado</dt><dd>{new Date(detail.data.user.created_at).toLocaleString('pt-PT')}</dd></div>
              <div><dt className="text-muted-foreground">Último acesso</dt><dd>{detail.data.user.last_sign_in_at ? new Date(detail.data.user.last_sign_in_at).toLocaleString('pt-PT') : 'Nunca'}</dd></div>
            </dl>
            <section className="space-y-2"><h4 className="font-semibold">Workspaces associados</h4>
              {(detail.data.workspaces ?? []).length === 0 ? <p className="text-muted-foreground">Sem workspaces associados.</p> : <div className="divide-y rounded-md border">{detail.data.workspaces?.map(w => <div key={w.workspace_id} className="flex flex-wrap justify-between gap-2 p-3"><span>{w.name || 'Sem nome'} · {w.module}</span><span className="text-muted-foreground">{w.role}</span></div>)}</div>}
            </section>
          </div>
        ) : detail.data?.type === 'workspace' && detail.data.workspace ? (
          <div className="space-y-4 text-sm">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div><dt className="text-muted-foreground">Workspace</dt><dd className="font-medium">{detail.data.workspace.name || 'Sem nome'}</dd></div>
              <div><dt className="text-muted-foreground">Módulo</dt><dd>{detail.data.workspace.module}</dd></div>
              <div><dt className="text-muted-foreground">Responsável</dt><dd>{detail.data.workspace.owner_email ?? 'Conta indisponível'}</dd></div>
              <div><dt className="text-muted-foreground">Membros</dt><dd>{detail.data.member_count ?? 0}</dd></div>
              <div><dt className="text-muted-foreground">Criado</dt><dd>{new Date(detail.data.workspace.created_at).toLocaleString('pt-PT')}</dd></div>
              <div><dt className="text-muted-foreground">Actualizado</dt><dd>{new Date(detail.data.workspace.updated_at).toLocaleString('pt-PT')}</dd></div>
            </dl>
            <section className="space-y-2"><h4 className="font-semibold">Módulos activos</h4>
              {(detail.data.active_modules ?? []).length === 0 ? <p className="text-muted-foreground">Não existem módulos activos registados.</p> : <div className="divide-y rounded-md border">{detail.data.active_modules?.map(module => <div key={module.module_slug} className="flex flex-wrap justify-between gap-2 p-3"><span className="font-medium">{MODULE_LABELS[module.module_slug] ?? module.module_slug}</span><span className="text-muted-foreground">{module.activated_at ? new Date(module.activated_at).toLocaleDateString('pt-PT') : 'Data indisponível'} · {module.activated_by_email ?? 'Actor indisponível'}</span></div>)}</div>}
            </section>
            <section className="space-y-2"><h4 className="font-semibold">Período gratuito do Core</h4>
              {detail.data.core_trial?.status === 'legacy' || !detail.data.core_trial ? <p className="text-muted-foreground">Workspace legado — sem período gratuito registado.</p> : <>
                <p className="font-medium">{detail.data.core_trial.status === 'module_active' ? 'Módulo operacional activo — Core desbloqueado' : detail.data.core_trial.status === 'trial_active' ? 'Período gratuito válido' : 'Período gratuito terminado'}</p>
                {detail.data.core_trial.started_at && <p className="text-muted-foreground">Início: {new Date(detail.data.core_trial.started_at).toLocaleString('pt-PT')}</p>}
                {detail.data.core_trial.expires_at && <p className="text-muted-foreground">Validade: {new Date(detail.data.core_trial.expires_at).toLocaleString('pt-PT')}</p>}
              </>}
            </section>
            <section className="space-y-2"><h4 className="font-semibold">Membros e papéis</h4>
              {(detail.data.members ?? []).length === 0 ? <p className="text-muted-foreground">Sem membros associados.</p> : <div className="divide-y rounded-md border">{detail.data.members?.map(m => <div key={m.user_id} className="flex flex-wrap justify-between gap-2 p-3"><span>{m.email ?? m.user_id}</span><span className="text-muted-foreground">{m.role}</span></div>)}</div>}
            </section>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
    </>
  );
}
