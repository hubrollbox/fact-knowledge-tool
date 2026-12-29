import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const state = vi.hoisted(() => ({
  activeModules: [] as string[],
  moduloSlug: null as string | null,
  workMode: 'field' as 'field' | 'office',
  isLoading: false,
  assignedPeritoIsError: false,
  assignedPeritoIsFetching: false,
  assignedPeritoRefetch: vi.fn(),
}));

vi.mock('@/hooks/useModuloActivo', () => ({
  useModuloActivo: () => state,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: [], isLoading: false, isError: state.assignedPeritoIsError, isFetching: state.assignedPeritoIsFetching, refetch: state.assignedPeritoRefetch }),
}));

import CampoEntry from '@/pages/CampoEntry';

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/campo']}>
      <Routes>
        <Route path="/campo" element={<CampoEntry />} />
        <Route path="/campo/hoje" element={<LocationProbe />} />
        <Route path="/obras/campo" element={<LocationProbe />} />
        <Route path="/campo/perito" element={<LocationProbe />} />
        <Route path="/dashboard" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Campo PWA entry', () => {
  beforeEach(() => {
    state.activeModules = [];
    state.moduloSlug = null;
    state.workMode = 'field';
    state.isLoading = false;
    state.assignedPeritoIsError = false;
    state.assignedPeritoIsFetching = false;
    state.assignedPeritoRefetch.mockReset();
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  });

  it('routes a Field user with Works active to the shared Today experience', async () => {
    state.activeModules = ['obras'];
    state.moduloSlug = 'obras';
    renderPage();
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/campo/hoje'));
  });


  it('routes a Field user to Today when Core is preferred but Works is also active', async () => {
    state.activeModules = ['core', 'obras'];
    state.moduloSlug = 'core';
    renderPage();
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/campo/hoje'));
  });

  it('routes a Perito Field user to the shared Today experience', async () => {
    state.activeModules = ['perito'];
    state.moduloSlug = 'perito';
    renderPage();
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/campo/hoje'));
  });

  it('routes an Office user to the existing Core dashboard', async () => {
    state.workMode = 'office';
    renderPage();
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/dashboard'));
  });


  it('does not redirect when the Perito assignment lookup fails and offers a retry', async () => {
    state.assignedPeritoIsError = true;
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Não foi possível confirmar as atribuições de Campo' })).toBeInTheDocument();
    expect(screen.queryByTestId('location')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(state.assignedPeritoRefetch).toHaveBeenCalledTimes(1);
  });

  it('does not grant module access to a Core-only Field user', () => {
    renderPage();
    expect(screen.getByText('Ainda sem módulo operacional activo')).toBeInTheDocument();
    expect(screen.getByText(/A instalação não concede permissões/i)).toBeInTheDocument();
  });
});
