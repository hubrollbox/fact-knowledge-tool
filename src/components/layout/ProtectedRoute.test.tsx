import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CURRENT_TERMS_VERSION } from '@/constants/terms';

const routeState = vi.hoisted(() => ({
  user: { id: 'demo-user' } as { id: string } | null,
  authLoading: false,
  workspace: { id: 'demo-workspace' } as { id: string } | null,
  moduloSlug: 'inspect' as string | null,
  activeModules: ['inspect'] as string[],
  workMode: 'office' as 'field' | 'office',
  workspaceLoading: false,
  globalAdmin: false,
  adminLoading: false,
  approvalStatus: 'approved' as 'pending' | 'approved' | 'rejected',
  approvalLoading: false,
  approvalError: false,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: routeState.user, loading: routeState.authLoading }),
}));

vi.mock('@/hooks/useFktGlobalAdmin', () => ({
  useFktGlobalAdmin: () => ({ isGlobalAdmin: routeState.globalAdmin, isLoading: routeState.adminLoading, isError: false }),
}));

vi.mock('@/hooks/useFktAccountAccess', () => ({
  useFktAccountAccess: () => ({
    accountStatus: { status: routeState.approvalStatus, review_note: null, requested_at: null, reviewed_at: null },
    hasAccess: routeState.approvalStatus !== 'rejected',
    isLoading: routeState.approvalLoading,
    isError: routeState.approvalError,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/hooks/useModuloActivo', () => ({
  useModuloActivo: () => ({
    workspace: routeState.workspace,
    moduloSlug: routeState.moduloSlug,
    activeModules: routeState.activeModules,
    workMode: routeState.workMode,
    isLoading: routeState.workspaceLoading,
  }),
}));

import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { AdminRoute } from '@/components/layout/AdminRoute';

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}{location.hash}</output>;
}

function renderInspectRoute(initialEntry = '/inspect?tab=haccp#plan') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (routeState.user) {
    queryClient.setQueryData(['terms-acceptance', routeState.user.id, CURRENT_TERMS_VERSION], true);
  }
  if (routeState.user && routeState.workspace) {
    queryClient.setQueryData(['fkt-core-access', routeState.workspace.id], { allowed: true });
  }
  return render(
    <QueryClientProvider client={queryClient}>
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          path="/inspect"
          element={<ProtectedRoute module="inspect"><div>Inspect content</div></ProtectedRoute>}
        />
        <Route
          path="/inspect/campo"
          element={<ProtectedRoute module="inspect"><div>Inspect Campo content</div></ProtectedRoute>}
        />
        <Route path="/admin" element={<ProtectedRoute allowNoWorkspace><AdminRoute><div>Admin console</div></AdminRoute></ProtectedRoute>} />
        <Route path="/gestao/pedidos-piloto" element={<ProtectedRoute allowNoWorkspace><AdminRoute><div>Pilot requests</div></AdminRoute></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><div>Dashboard</div></ProtectedRoute>} />
        <Route path="/campo" element={<div>Campo entry</div>} />
        <Route path="/campo/hoje" element={<div>Campo hoje</div>} />
        <Route path="/obras/campo" element={<div>Works Campo</div>} />
        <Route path="/configuracao-inicial" element={<ProtectedRoute allowNoWorkspace><div>Workspace setup</div></ProtectedRoute>} />
        <Route path="/aceitar-termos" element={<ProtectedRoute allowNoWorkspace><div>Terms page</div></ProtectedRoute>} />
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ProtectedRoute module guard for FKT Inspecção', () => {
  beforeEach(() => {
    routeState.user = { id: 'demo-user' };
    routeState.authLoading = false;
    routeState.workspace = { id: 'demo-workspace' };
    routeState.moduloSlug = 'inspect';
    routeState.activeModules = ['inspect'];
    routeState.workMode = 'office';
    routeState.workspaceLoading = false;
    routeState.globalAdmin = false;
    routeState.adminLoading = false;
    routeState.approvalStatus = 'approved';
    routeState.approvalLoading = false;
    routeState.approvalError = false;
  });

  it('allows the Global Administrator into the admin console without terms acceptance or a workspace', () => {
    routeState.globalAdmin = true;
    routeState.workspace = null;
    routeState.moduloSlug = null;
    renderInspectRoute('/admin');
    expect(screen.getByText('Admin console')).toBeInTheDocument();
    expect(screen.queryByTestId('location')).not.toBeInTheDocument();
  });

  it('allows the Global Administrator to reach pilot requests without a client workspace', () => {
    routeState.globalAdmin = true;
    routeState.workspace = null;
    routeState.moduloSlug = null;
    renderInspectRoute('/gestao/pedidos-piloto');
    expect(screen.getByText('Pilot requests')).toBeInTheDocument();
    expect(screen.queryByTestId('location')).not.toBeInTheDocument();
  });

  it('redirects a Global Administrator without a workspace from the dashboard to the admin console', () => {
    routeState.globalAdmin = true;
    routeState.workspace = null;
    routeState.moduloSlug = null;
    renderInspectRoute('/dashboard');
    expect(screen.getByText('Admin console')).toBeInTheDocument();
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
  });

  it('prevents a Global Administrator from entering workspace setup', () => {
    routeState.globalAdmin = true;
    routeState.workspace = null;
    routeState.moduloSlug = null;
    renderInspectRoute('/configuracao-inicial');
    expect(screen.getByText('Admin console')).toBeInTheDocument();
    expect(screen.queryByText('Workspace setup')).not.toBeInTheDocument();
  });

  it('redirects a Global Administrator away from the terms acceptance page', () => {
    routeState.globalAdmin = true;
    renderInspectRoute('/aceitar-termos');
    expect(screen.getByText('Admin console')).toBeInTheDocument();
    expect(screen.queryByText('Terms page')).not.toBeInTheDocument();
  });

  it('allows a pending account when the target module is active', () => {
    routeState.approvalStatus = 'pending';
    renderInspectRoute('/inspect?tab=haccp#plan');
    expect(screen.getByText('Inspect content')).toBeInTheDocument();
  });

  it('fails closed when the account approval state cannot be confirmed', () => {
    routeState.approvalError = true;
    renderInspectRoute('/inspect');
    expect(screen.getByText('Não foi possível confirmar o estado de acesso da conta')).toBeInTheDocument();
    expect(screen.queryByText('Inspect content')).not.toBeInTheDocument();
  });

  it('blocks a rejected account even when the target module is active', () => {
    routeState.approvalStatus = 'rejected';
    renderInspectRoute();
    expect(screen.getByText('Acesso não autorizado')).toBeInTheDocument();
    expect(screen.queryByText('Inspect content')).not.toBeInTheDocument();
  });

  it('renders Inspect when the authenticated workspace has Inspect active', () => {
    renderInspectRoute();
    expect(screen.getByText('Inspect content')).toBeInTheDocument();
  });

  it('redirects unauthenticated users to login and preserves the requested destination', () => {
    routeState.user = null;
    renderInspectRoute('/inspect?tab=haccp#plan');
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/login?next=%2Finspect%3Ftab%3Dhaccp%23plan',
    );
  });


  it('sends a Field workspace with multiple active modules to the shared Campo entry', () => {
    routeState.workMode = 'field';
    routeState.moduloSlug = 'core';
    routeState.activeModules = ['core', 'inspect', 'obras'];
    renderInspectRoute('/inspect');
    expect(screen.getByText('Campo hoje')).toBeInTheDocument();
    expect(screen.queryByText('Inspect content')).not.toBeInTheDocument();
  });

  it('renders the Inspect Campo adapter for an Inspect user in Field mode', () => {
    routeState.workMode = 'field';
    renderInspectRoute('/inspect');
    expect(screen.getByText('Campo hoje')).toBeInTheDocument();
    expect(screen.queryByText('Inspect content')).not.toBeInTheDocument();
  });

  it('redirects users without a workspace to initial setup', () => {
    routeState.workspace = null;
    routeState.moduloSlug = null;
    renderInspectRoute('/inspect');
    expect(screen.getByText('Workspace setup')).toBeInTheDocument();
    expect(screen.queryByText('Inspect content')).not.toBeInTheDocument();
  });

  it('allows Inspect when it is active even if Core is the preferred module', () => {
    routeState.moduloSlug = 'core';
    routeState.activeModules = ['core', 'inspect'];
    renderInspectRoute('/inspect/campo');
    expect(screen.getByText('Inspect Campo content')).toBeInTheDocument();
  });

  it('redirects pending users whose active modules do not include Inspect', () => {
    routeState.approvalStatus = 'pending';
    routeState.moduloSlug = 'obras';
    routeState.activeModules = ['obras'];
    renderInspectRoute('/inspect');
    expect(screen.getByTestId('location')).toHaveTextContent('/obras');
    expect(screen.queryByText('Inspect content')).not.toBeInTheDocument();
  });

  it('waits for workspace resolution before rendering or redirecting', () => {
    routeState.workspaceLoading = true;
    renderInspectRoute('/inspect');
    expect(screen.queryByTestId('location')).not.toBeInTheDocument();
    expect(screen.queryByText('Inspect content')).not.toBeInTheDocument();
    expect(screen.queryByTestId('location')).not.toBeInTheDocument();
  });
});
