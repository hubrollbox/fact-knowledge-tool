import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

const state = vi.hoisted(() => ({
  workspace: null as null | { id: string; user_id: string },
  activeModules: [] as string[],
  isLoading: false,
  isError: false,
  navigate: vi.fn(),
}));

vi.mock('@/hooks/useModuloActivo', () => ({
  useModuloActivo: () => state,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'owner-1' } }),
}));

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => state.navigate };
});

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: [], isLoading: false, isError: false }),
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

import OnboardingModulos from '@/pages/OnboardingModulos';

function renderPage() {
  return render(
    <MemoryRouter>
      <OnboardingModulos />
    </MemoryRouter>,
  );
}

describe('Onboarding module workspace states', () => {
  beforeEach(() => {
    state.workspace = { id: 'workspace-1', user_id: 'owner-1' };
    state.activeModules = [];
    state.isLoading = false;
    state.isError = false;
    state.navigate.mockReset();
  });

  it('shows an explicit error and fails closed when workspace access cannot be confirmed', () => {
    state.isError = true;
    renderPage();

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Não foi possível confirmar o workspace e as permissões.',
    );
    expect(screen.queryByRole('button', { name: 'Pedir acesso ao piloto' })).not.toBeInTheDocument();
  });

  it('guides the account to Core setup when no workspace exists', () => {
    state.workspace = null;
    renderPage();

    expect(screen.getByText('Não existe um workspace associado a esta conta. Conclua primeiro a configuração do FKT Core.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Configurar FKT Core' }));
    expect(state.navigate).toHaveBeenCalledWith('/configuracao-inicial');
  });

  it('keeps the loading indicator while workspace access is loading', () => {
    state.isLoading = true;
    const { container } = renderPage();

    expect(container.querySelector('.animate-spin')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
