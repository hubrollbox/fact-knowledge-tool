import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const state = vi.hoisted(() => ({
  user: { id: 'global-admin' } as { id: string } | null,
  authLoading: false,
  isGlobalAdmin: true,
  adminLoading: false,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: state.user, loading: state.authLoading }),
}));

vi.mock('@/hooks/useFktGlobalAdmin', () => ({
  useFktGlobalAdmin: () => ({
    isGlobalAdmin: state.isGlobalAdmin,
    isLoading: state.adminLoading,
  }),
}));

import { AdminRoute } from '@/components/layout/AdminRoute';

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
}

function renderRoute() {
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <Routes>
        <Route path="/admin" element={<AdminRoute><div>Global administration</div></AdminRoute>} />
        <Route path="/dashboard" element={<div>Dashboard</div>} />
        <Route path="/" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('AdminRoute', () => {
  beforeEach(() => {
    state.user = { id: 'global-admin' };
    state.authLoading = false;
    state.isGlobalAdmin = true;
    state.adminLoading = false;
  });

  it('renders the protected content for the Global Administrator', () => {
    renderRoute();
    expect(screen.getByText('Global administration')).toBeInTheDocument();
  });

  it('redirects an authenticated workspace user away from global administration', () => {
    state.isGlobalAdmin = false;
    renderRoute();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Global administration')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users to the public entry route', () => {
    state.user = null;
    renderRoute();
    expect(screen.getByTestId('location')).toHaveTextContent('/');
    expect(screen.queryByText('Global administration')).not.toBeInTheDocument();
  });

  it('waits for Global Administrator verification before rendering', () => {
    state.adminLoading = true;
    renderRoute();
    expect(screen.queryByText('Global administration')).not.toBeInTheDocument();
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
  });
});
