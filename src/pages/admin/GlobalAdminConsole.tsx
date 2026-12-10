import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { AdminShell } from '@/components/admin/AdminShell';
import { GlobalAdminOverview } from '@/components/admin/GlobalAdminOverview';
import { GlobalAdminDirectory } from '@/components/admin/GlobalAdminDirectory';
import { GlobalAdminVatAudit } from '@/components/admin/GlobalAdminVatAudit';
import { GlobalAdminVatRates } from '@/components/admin/GlobalAdminVatRates';
import { GlobalAdminAccountAudit } from '@/components/admin/GlobalAdminAccountAudit';
import { GlobalAdminModuleActivation, type AdminModuleSlug, type AdminModuleWorkspace } from '@/components/admin/GlobalAdminModuleActivation';
import { Loader2, Users } from 'lucide-react';

type GlobalAdmin = { user_id: string; email: string; created_at: string; created_by: string | null; note: string | null };
type AuditEntry = { id: string; actor_email: string; action: string; target_email: string; note: string | null; created_at: string };
type VatRateAudit = { id: string; taxa_id: string; actor_user_id: string | null; actor_email: string; action: 'created' | 'activated' | 'deactivated'; previous_data: unknown; new_data: unknown; created_at: string };

export default function GlobalAdminConsole() {
  const { user, loading: authLoading, signOut } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [adminModule, setAdminModule] = useState<AdminModuleSlug>('obras');
  const [usersPage, setUsersPage] = useState(0);
  const [workspacesPage, setWorkspacesPage] = useState(0);
  const [usersSearch, setUsersSearch] = useState('');
  const [workspacesSearch, setWorkspacesSearch] = useState('');
  const [activationNote, setActivationNote] = useState('');
  const access = useQuery({
    queryKey: ['global-admin-access', user?.id],
    enabled: !!user,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('is_fkt_global_admin');
      if (error) throw error;
      return data === true;
    },
  });

  const admins = useQuery({
    queryKey: ['global-admin-list'],
    enabled: access.data === true,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_list');
      if (error) throw error;
      return (data ?? []) as GlobalAdmin[];
    },
  });

  const audit = useQuery({
    queryKey: ['global-admin-audit'],
    enabled: access.data === true,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_audit_list');
      if (error) throw error;
      return (data ?? []) as AuditEntry[];
    },
  });

  const vatAudit = useQuery({
    queryKey: ['global-admin-vat-audit'],
    enabled: access.data === true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('obras_taxas_iva_audit')
        .select('id, taxa_id, actor_user_id, actor_email, action, previous_data, new_data, created_at')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as VatRateAudit[];
    },
  });

  const overview = useQuery({
    queryKey: ['global-admin-directory', usersPage, usersSearch, workspacesPage, workspacesSearch],
    enabled: access.data === true,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_directory', {
        _users_limit: 25,
        _users_offset: usersPage * 25,
        _users_search: usersSearch.trim() || null,
        _workspaces_limit: 25,
        _workspaces_offset: workspacesPage * 25,
        _workspaces_search: workspacesSearch.trim() || null,
      });
      if (error) throw error;
      return data as unknown as {
        users: { user_id: string; email: string | null; created_at: string; last_sign_in_at: string | null; is_global_admin: boolean; workspace_count: number }[];
        users_total: number;
        workspaces: { workspace_id: string; name: string | null; module: string; owner_user_id: string; owner_email: string | null; created_at: string; member_count: number }[];
        workspaces_total: number;
      };
    },
  });

  const moduleWorkspaces = useQuery({
    queryKey: ['global-admin-module-workspaces', adminModule],
    enabled: access.data === true,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_module_workspaces', {
        _module_slug: adminModule,
      });
      if (error) throw error;
      return (data ?? []) as AdminModuleWorkspace[];
    },
  });

  const activateModule = useMutation({
    mutationFn: async ({ workspaceId, note }: { workspaceId: string; note: string | null }) => {
      const { error } = await supabase.rpc('fkt_global_admin_activate_module', {
        _workspace_id: workspaceId,
        _module_slug: adminModule,
        _note: note,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success('Módulo activado no workspace.');
      setActivationNote('');
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['global-admin-module-workspaces'] }),
        qc.invalidateQueries({ queryKey: ['global-admin-directory'] }),
        qc.invalidateQueries({ queryKey: ['workspace-modules'] }),
      ]);
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível activar o módulo.'),
  });

  const currentAdmin = admins.data?.find(a => a.user_id === user?.id) ?? null;

  if (authLoading || (user && access.isLoading)) {
    return <main className="min-h-screen flex items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></main>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (access.isError || access.data !== true) return <Navigate to="/" replace />;

  return (
    <AdminShell onSignOut={async () => { await signOut(); }}>
        <div className="space-y-6">
        <GlobalAdminOverview usersTotal={overview.data?.users_total} workspacesTotal={overview.data?.workspaces_total} isLoading={overview.isLoading} isError={overview.isError} />
        <GlobalAdminDirectory
          data={overview.data}
          isLoading={overview.isLoading}
          isError={overview.isError}
          usersSearch={usersSearch}
          onUsersSearchChange={(value) => { setUsersSearch(value); setUsersPage(0); }}
          usersPage={usersPage}
          onUsersPageChange={setUsersPage}
          workspacesSearch={workspacesSearch}
          onWorkspacesSearchChange={(value) => { setWorkspacesSearch(value); setWorkspacesPage(0); }}
          workspacesPage={workspacesPage}
          onWorkspacesPageChange={setWorkspacesPage}
        />

        <Card id="demo" className="scroll-mt-24">
          <CardHeader><CardTitle>Contas de demonstração FKT</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">O painel principal não cria contas nem altera palavras-passe. A preparação e verificação das contas Demo só pode ser iniciada na área operacional própria.</p>
            <Button type="button" variant="outline" onClick={() => navigate("/gestao/utilizadores-demo")}>Gerir contas Demo</Button>
          </CardContent>
        </Card>
        <GlobalAdminModuleActivation
          moduleSlug={adminModule}
          onModuleChange={setAdminModule}
          activationNote={activationNote}
          onActivationNoteChange={setActivationNote}
          workspaces={moduleWorkspaces.data}
          isLoading={moduleWorkspaces.isLoading}
          isError={moduleWorkspaces.isError}
          isActivating={activateModule.isPending}
          onActivate={(workspace) => {
            if (window.confirm(`Activar FKT ${adminModule} no workspace "${workspace.workspace_name || workspace.workspace_id}"? A operação ficará registada.`)) {
              activateModule.mutate({ workspaceId: workspace.workspace_id, note: activationNote.trim() || null });
            }
          }}
        />
        <Card id="account" className="scroll-mt-24">
          <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" />Conta de Administração Global</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">A plataforma tem um único Administrador Global. A titularidade não pode ser atribuída, transferida ou removida através da aplicação.</p>
            {admins.isLoading ? <p className="text-sm text-muted-foreground">A confirmar a conta global…</p> : admins.error ? <p className="text-sm text-destructive">Não foi possível confirmar a conta global.</p> : (
              <>
                {(admins.data?.length ?? 0) !== 1 && <p role="alert" className="text-sm text-destructive">Inconsistência: foram encontrados {admins.data?.length ?? 0} registos de Administração Global. É necessária reconciliação técnica controlada.</p>}
                {currentAdmin ? (
                  <div className="rounded-md border p-3">
                    <p className="font-medium">{currentAdmin.email} (conta actual)</p>
                    <p className="text-xs text-muted-foreground">Administrador Global único · desde {new Date(currentAdmin.created_at).toLocaleString('pt-PT')}</p>
                  </div>
                ) : (
                  <p className="text-sm text-destructive">A sessão autenticada não corresponde à conta global registada.</p>
                )}
              </>
            )}
          </CardContent>
        </Card>
        <GlobalAdminVatRates isGlobalAdmin={access.data === true} />
        <GlobalAdminVatAudit entries={vatAudit.data} isLoading={vatAudit.isLoading} isError={vatAudit.isError} />
        <GlobalAdminAccountAudit entries={audit.data} isLoading={audit.isLoading} isError={audit.isError} />
      </div>
    </AdminShell>
  );
}
