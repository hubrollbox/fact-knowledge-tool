import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const state = vi.hoisted(() => ({
  user: { id: 'external-driver' } as { id: string } | null,
  authLoading: false,
  hasAccess: true,
  accessLoading: false,
  accessError: false,
  refetch: vi.fn(),
  termsAccepted: true,
  termsError: false,
  rpc: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: state.user, loading: state.authLoading }),
}));

vi.mock('@/hooks/useFktAccountAccess', () => ({
  useFktAccountAccess: () => ({
    hasAccess: state.hasAccess,
    isLoading: state.accessLoading,
    isError: state.accessError,
    refetch: state.refetch,
  }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: state.rpc },
}));

import { PortalAuthRoute } from './PortalAuthRoute';

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}{location.hash}</output>;
}

function renderPortal(initialEntry = '/portal?section=tasks#today') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/portal" element={<PortalAuthRoute><div>Portal protegido</div></PortalAuthRoute>} />
          <Route path="/login" element={<LocationProbe />} />
          <Route path="/aceitar-termos" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('PortalAuthRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = { id: 'external-driver' };
    state.authLoading = false;
    state.hasAccess = true;
    state.accessLoading = false;
    state.accessError = false;
    state.termsAccepted = true;
    state.termsError = false;
    state.rpc.mockImplementation(async () => ({
      data: state.termsAccepted,
      error: state.termsError ? new Error('terms lookup failed') : null,
    }));
  });

  it('redirects unauthenticated users to login and preserves path, query and hash', () => {
    state.user = null;
    renderPortal();
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/login?next=%2Fportal%3Fsection%3Dtasks%23today',
    );
    expect(screen.queryByText('Portal protegido')).not.toBeInTheDocument();
  });

  it('waits for authentication and account access resolution', () => {
    state.authLoading = true;
    renderPortal();
    expect(screen.queryByText('Portal protegido')).not.toBeInTheDocument();
    expect(screen.queryByTestId('location')).not.toBeInTheDocument();
  });

  it('fails closed and offers a retry when account access cannot be confirmed', () => {
    state.accessError = true;
    renderPortal();
    expect(screen.getByText('Acesso à conta não confirmado')).toBeInTheDocument();
    expect(screen.queryByText('Portal protegido')).not.toBeInTheDocument();
  });

  it('blocks accounts without valid access before checking terms', () => {
    state.hasAccess = false;
    renderPortal();
    expect(screen.getByText('Acesso à conta não confirmado')).toBeInTheDocument();
    expect(state.rpc).not.toHaveBeenCalled();
    expect(screen.queryByText('Portal protegido')).not.toBeInTheDocument();
  });

  it('redirects users who have not accepted the current terms', async () => {
    state.termsAccepted = false;
    renderPortal();
    expect(await screen.findByTestId('location')).toHaveTextContent(
      '/aceitar-termos?next=%2Fportal%3Fsection%3Dtasks%23today',
    );
    expect(screen.queryByText('Portal protegido')).not.toBeInTheDocument();
  });

  it('fails closed when current terms acceptance cannot be verified', async () => {
    state.termsError = true;
    renderPortal();
    expect(await screen.findByTestId('location', {}, { timeout: 4500 })).toHaveTextContent('/aceitar-termos?next=');
    expect(screen.queryByText('Portal protegido')).not.toBeInTheDocument();
  });

  it('renders the portal only after authentication, account access and terms are confirmed', async () => {
    renderPortal();
    expect(await screen.findByText('Portal protegido')).toBeInTheDocument();
    expect(state.rpc).toHaveBeenCalledWith('fkt_has_accepted_current_terms', {
      _terms_version: expect.any(String),
    });
  });
});
