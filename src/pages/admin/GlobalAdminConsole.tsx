import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { GlobalAdminCoreActivityManagement } from '@/components/admin/GlobalAdminCoreActivityManagement';
import { GlobalAdminModuleActivationRequests } from '@/components/admin/GlobalAdminModuleActivationRequests';

const adminTabs = ['operacao', 'disponibilizacao', 'governacao'] as const;
type AdminTab = (typeof adminTabs)[number];

function isAdminTab(value: string | null): value is AdminTab {
  return adminTabs.includes(value as AdminTab);
}

export default function GlobalAdminConsole() {
  const { user, loading: authLoading } = useAuth();
  const { workspace, workspaceChoices, setWorkspace, isChangingWorkspace } = useModuloActivo();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab: AdminTab = isAdminTab(requestedTab) ? requestedTab : 'operacao';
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

  const { admins, audit, vatAudit, overview, moduleWorkspaces, moduleActivity } = useGlobalAdminConsoleData({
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
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">Workspace em contexto</p>
          <p className="text-xs text-muted-foreground">Seleccione o espaço de trabalho a consultar na plataforma.</p>
        </div>
        <Select
          value={workspace?.id ?? ''}
          onValueChange={(value) => { void setWorkspace(value).catch(() => undefined); }}
          disabled={isChangingWorkspace || workspaceChoices.length === 0}
        >
          <SelectTrigger className="w-full max-w-xs" aria-label="Seleccionar workspace na Administração Global">
            <SelectValue placeholder="Seleccionar workspace" />
          </SelectTrigger>
          <SelectContent align="end">
            {workspaceChoices.map((choice) => (
              <SelectItem key={choice.id} value={choice.id}>{choice.name || 'Workspace sem nome'}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (!isAdminTab(value)) return;
          const next = new URLSearchParams(searchParams);
          next.set('tab', value);
          setSearchParams(next, { replace: true });
        }}
        className="min-w-0"
      >
        <TabsList aria-label="Áreas da Administração FKT" className="grid h-auto w-full grid-cols-3">
          <TabsTrigger value="operacao" className="min-h-10 whitespace-normal px-2 text-xs sm:text-sm">Operação</TabsTrigger>
          <TabsTrigger value="disponibilizacao" className="min-h-10 whitespace-normal px-2 text-xs sm:text-sm">Disponibilização</TabsTrigger>
          <TabsTrigger value="governacao" className="min-h-10 whitespace-normal px-2 text-xs sm:text-sm">Governação</TabsTrigger>
        </TabsList>

        <TabsContent value="operacao" className="mt-6 space-y-6">
          <header>
            <h2 className="text-lg font-semibold">Operação diária</h2>
            <p className="mt-1 text-sm text-muted-foreground">Acompanhe as pendências e trate primeiro os pedidos que aguardam decisão.</p>
          </header>

          <GlobalAdminOverview
            usersTotal={overview.data?.users_total}
            workspacesTotal={overview.data?.workspaces_total}
            isLoading={overview.isLoading}
            isError={overview.isError}
            supportPending={supportTickets.data}
            activeModuleAssignments={moduleActivity.data?.activeAssignments}
            activeModuleTypes={moduleActivity.data?.activeModuleTypes}
            modulesLoading={moduleActivity.isLoading}
            modulesError={moduleActivity.isError}
            onOpenSupport={() => navigate('/ajuda-suporte?tab=manage#support')}
          />

          <section aria-labelledby="admin-activation-queue-heading" className="space-y-3">
            <div>
              <h3 id="admin-activation-queue-heading" className="font-semibold">Fila de pedidos de activação</h3>
              <p className="text-sm text-muted-foreground">Analise e decida os pedidos submetidos pelos workspaces. O histórico fica recolhido junto da fila.</p>
            </div>
            <GlobalAdminModuleActivationRequests />
          </section>

          <details className="rounded-lg border p-4">
            <summary className="cursor-pointer font-medium">Pesquisar utilizadores e workspaces</summary>
            <p className="mb-4 mt-2 text-sm text-muted-foreground">Pesquisa e consulta detalhada de contas e espaços de trabalho. Esta área não interrompe a fila de pedidos.</p>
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
          </details>
        </TabsContent>

        <TabsContent value="disponibilizacao" className="mt-6 space-y-6">
          <header>
            <h2 className="text-lg font-semibold">Disponibilização</h2>
            <p className="mt-1 text-sm text-muted-foreground">Disponibilize módulos e trate a elegibilidade do Core por actividade.</p>
          </header>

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

          <GlobalAdminCoreActivityManagement />

          <Card>
            <CardHeader><CardTitle>Contas de demonstração</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-2xl text-sm text-muted-foreground">A preparação e verificação das contas Demo são efectuadas na área operacional própria.</p>
              <Button type="button" variant="outline" onClick={() => navigate('/gestao/utilizadores-demo')}>Gerir contas Demo</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="governacao" className="mt-6 space-y-6">
          <header>
            <h2 className="text-lg font-semibold">Governação</h2>
            <p className="mt-1 text-sm text-muted-foreground">Consulte e mantenha os dados institucionais, fiscais e os registos de auditoria.</p>
          </header>

          <GlobalAdminAccountPanel
            currentAdmin={currentAdmin}
            adminCount={admins.data?.length ?? 0}
            isLoading={admins.isLoading}
            isError={admins.isError}
          />

          <section aria-labelledby="admin-vat-heading" className="space-y-3">
            <h3 id="admin-vat-heading" className="text-base font-semibold">Configuração fiscal</h3>
            <GlobalAdminVatRates isGlobalAdmin={access.data === true} />
            <GlobalAdminVatAudit entries={vatAudit.data} isLoading={vatAudit.isLoading} isError={vatAudit.isError} />
          </section>

          <section aria-labelledby="admin-audit-heading" className="space-y-3">
            <h3 id="admin-audit-heading" className="text-base font-semibold">Auditoria administrativa</h3>
            <GlobalAdminAccountAudit entries={audit.data} isLoading={audit.isLoading} isError={audit.isError} />
            <GlobalAdminAccountDecisionHistory />
          </section>
        </TabsContent>
      </Tabs>
    </AdminShell>
  );
}
