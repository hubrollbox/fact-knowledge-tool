import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'external-driver', email: 'driver@example.test' } }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: mocks.rpc,
    auth: { signOut: mocks.signOut },
  },
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

import PortalHome from './PortalHome';

const emptyData: Record<string, unknown[]> = {
  list_fkt_portal_organizations: [],
  fleet_portal_my_contexts: [],
  fleet_portal_my_incidents: [],
  fleet_portal_my_tasks: [],
  fleet_portal_my_checklists: [],
  fleet_portal_my_instructions: [],
  fleet_portal_my_notifications: [],
};

function renderPortal() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PortalHome />
    </QueryClientProvider>,
  );
}

describe('FKT Portal motorista', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rpc.mockImplementation(async (name: string) => ({
      data: emptyData[name] ?? [],
      error: null,
    }));
  });

  it('shows an explicit empty state when no external organization is assigned', async () => {
    renderPortal();

    expect(await screen.findByText('Sem acessos externos activos')).toBeInTheDocument();
    expect(screen.getByText('Acesso externo autorizado')).toBeInTheDocument();
  });

  it('shows only the organizations and vehicle contexts returned for the signed-in external user', async () => {
    mocks.rpc.mockImplementation(async (name: string) => ({
      data: name === 'list_fkt_portal_organizations'
        ? [{ workspace_id: 'workspace-a', workspace_name: 'Organização A' }]
        : name === 'fleet_portal_my_contexts'
          ? [{
              workspace_id: 'workspace-a',
              assignment_id: 'assignment-a',
              vehicle_name: 'Carrinha de serviço',
              registration_number: 'AA-00-AA',
              make: 'Marca',
              model: 'Modelo',
            }]
          : name === 'fleet_portal_my_notifications'
            ? [{
                notification_id: 'notification-a',
                title: 'Nova instrução',
                body: 'Consultar procedimento.',
                workspace_name: 'Organização A',
                vehicle_name: 'Carrinha de serviço',
                read_at: null,
                created_at: '2026-12-30T10:00:00Z',
              }]
            : [],
      error: null,
    }));

    renderPortal();

    expect(await screen.findByText('Organização A')).toBeInTheDocument();
    expect(screen.getByText('Carrinha de serviço')).toBeInTheDocument();
    expect(screen.getByText('AA-00-AA · Marca · Modelo')).toBeInTheDocument();
    expect(screen.getByText('Nova instrução')).toBeInTheDocument();
    expect(screen.getByText('1 por ler')).toBeInTheDocument();
    await waitFor(() => {
      expect(mocks.rpc).toHaveBeenCalledWith('fleet_portal_my_contexts');
    });
  });
});
