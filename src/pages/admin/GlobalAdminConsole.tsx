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
import { GlobalAdminAccountDecisionHistory } from '@/components/admin/GlobalAdminAccountDecisionHistory';
import { GlobalAdminAccountPanel } from '@/components/admin/GlobalAdminAccountPanel';
import { GlobalAdminModuleActivation, type AdminModuleSlug } from '@/components/admin/GlobalAdminModuleActivation';
import { useGlobalAdminConsoleData } from '@/hooks/useGlobalAdminConsoleData';
import { Loader2 } from 'lucide-react';
import { GlobalAdminCoreTrialManagement } from '@/components/admin/GlobalAdminCoreTrialManagement';
import { GlobalAdminModuleActivationRequests } from '@/components/admin/GlobalAdminModuleActivationRequests';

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

  const { admins, audit, vatAudit, overview, moduleWorkspaces } = useGlobalAdminConsoleData({
    isGlobalAdmin: access.data === true,
    adminModule,
    usersPage,
    usersSearch,
    workspacesPage,
    workspacesSearch,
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

  const supportTickets = useQuery({
    queryKey: ['global-admin-support-pending'],
    enabled: access.data === true,
    queryFn: async () => {
      const { count, error } = await supabase
        .from('fkt_support_tickets')
        .select('id', { count: 'exact', head: true })
        .neq('status', 'resolved');
      if (error) throw error;
      return count ?? 0;
    },
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const currentAdmin = admins.data?.find(a => a.user_id === user?.id) ?? null;

  if (authLoading || (user && access.isLoading)) {
    return <main className="min-h-screen flex items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></main>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (access.isError || access.data !== true) return <Navigate to="/" replace />;

  return (
    <AdminShell>
      <div className="space-y-8">
        <div id="overview" className="scroll-mt-24">
          <GlobalAdminOverview
          usersTotal={overview.data?.users_total}
          workspacesTotal={overview.data?.workspaces_total}
          isLoading={overview.isLoading}
          isError={overview.isError}
          supportPending={supportTickets.data}
          onOpenSupport={() => navigate("/ajuda-suporte?tab=manage#support")}
          />
        </div>

        <section aria-labelledby="admin-management-heading" className="space-y-4">
          <header className="border-b pb-3">
            <h2 id="admin-management-heading" className="text-lg font-semibold tracking-tight">Gestão operacional</h2>
            <p className="mt-1 text-sm text-muted-foreground">Contas, workspaces, suporte, demonstrações e disponibilização de módulos.</p>
          </header>

          <div id="users-workspaces" className="scroll-mt-24">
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
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card id="support" className="scroll-mt-24">
              <CardHeader><CardTitle>Pedidos de suporte</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-baseline gap-2">
                  {supportTickets.isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : supportTickets.isError ? <span className="text-sm text-destructive">Não foi possível consultar os pedidos.</span> : <span className="text-3xl font-semibold tabular-nums">{supportTickets.data}</span>}
                  <span className="text-sm text-muted-foreground">por tratar</span>
                </div>
                <p className="text-sm text-muted-foreground">Pedidos recebidos que ainda não estão resolvidos. A contagem actualiza automaticamente.</p>
                <Button type="button" variant="outline" onClick={() => navigate("/ajuda-suporte?tab=manage#support")}>Abrir gestão de suporte</Button>
              </CardContent>
            </Card>

            <Card id="demo" className="scroll-mt-24">
              <CardHeader><CardTitle>Contas de demonstração FKT</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">O painel principal não cria contas nem altera palavras-passe. A preparação e verificação das contas Demo só pode ser iniciada na área operacional própria.</p>
                <Button type="button" variant="outline" onClick={() => navigate("/gestao/utilizadores-demo")}>Gerir contas Demo</Button>
              </CardContent>
            </Card>
          </div>

          <div id="module-activation-requests" className="scroll-mt-24">
            <GlobalAdminModuleActivationRequests />
          </div>

          <div id="modules" className="scroll-mt-24">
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
          </div>
        </section>

        <section aria-labelledby="admin-core-trial-heading" className="space-y-4">
          <header className="border-b pb-3">
            <h2 id="admin-core-trial-heading" className="text-lg font-semibold tracking-tight">Gestão do FKT Core</h2>
            <p className="mt-1 text-sm text-muted-foreground">Validade do período gratuito e prorrogações administrativas.</p>
          </header>
          <GlobalAdminCoreTrialManagement />
        </section>

        <section aria-labelledby="admin-governance-heading" className="space-y-4">
          <header className="border-b pb-3">
            <h2 id="admin-governance-heading" className="text-lg font-semibold tracking-tight">Governação e controlo</h2>
            <p className="mt-1 text-sm text-muted-foreground">Titularidade administrativa, configuração fiscal e registos de auditoria.</p>
          </header>

          <div id="account" className="scroll-mt-24">
            <GlobalAdminAccountPanel
              currentAdmin={currentAdmin}
              adminCount={admins.data?.length ?? 0}
              isLoading={admins.isLoading}
              isError={admins.isError}
            />
          </div>

          <section aria-labelledby="admin-vat-heading" className="space-y-3">
            <h3 id="admin-vat-heading" className="text-base font-semibold">Configuração fiscal</h3>
            <GlobalAdminVatRates isGlobalAdmin={access.data === true} />
            <GlobalAdminVatAudit entries={vatAudit.data} isLoading={vatAudit.isLoading} isError={vatAudit.isError} />
          </section>

          <div id="audit" className="scroll-mt-24 space-y-4">
            <GlobalAdminAccountAudit entries={audit.data} isLoading={audit.isLoading} isError={audit.isError} />
            <GlobalAdminAccountDecisionHistory />
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
