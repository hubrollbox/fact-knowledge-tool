import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'external-driver', email: 'driver@example.test' } }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: mocks.rpc },
}));

import PortalAcceptInvitation from './PortalAcceptInvitation';

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

function renderAcceptance(token: string | null) {
  const query = token === null ? '' : `?token=${encodeURIComponent(token)}`;
  return render(
    <MemoryRouter initialEntries={[`/portal/convite/aceitar${query}`]}>
      <Routes>
        <Route path="/portal/convite/aceitar" element={<PortalAcceptInvitation />} />
        <Route path="/portal" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('aceitação de convite FKT Portal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rpc.mockResolvedValue({ data: { accepted: true }, error: null });
  });

  it('rejeita uma ligação sem token válido sem chamar a RPC', () => {
    renderAcceptance('token-invalido');

    expect(screen.getByText('Ligação inválida')).toBeInTheDocument();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('associa o convite à conta autenticada e encaminha para o portal após aceitação', async () => {
    vi.useFakeTimers();
    try {
      renderAcceptance('A'.repeat(48));

      expect(screen.getByText('driver@example.test')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Aceitar convite' }));

      await waitFor(() => {
        expect(mocks.rpc).toHaveBeenCalledWith('accept_fkt_portal_invitation', {
          _token: 'A'.repeat(48),
        });
      });
      expect(await screen.findByText('Convite aceite')).toBeInTheDocument();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(900);
      });
      expect(screen.getByTestId('location')).toHaveTextContent('/portal');
    } finally {
      vi.useRealTimers();
    }
  });

  it('apresenta a falha devolvida pela RPC sem activar o acesso na interface', async () => {
    mocks.rpc.mockResolvedValue({
      data: { accepted: false, expired: true },
      error: null,
    });
    renderAcceptance('B'.repeat(48));

    fireEvent.click(screen.getByRole('button', { name: 'Aceitar convite' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Este convite expirou.');
    expect(screen.queryByText('Convite aceite')).not.toBeInTheDocument();
  });

  it('apresenta erros da RPC e permite nova tentativa', async () => {
    mocks.rpc
      .mockResolvedValueOnce({ data: null, error: new Error('falha de rede') })
      .mockResolvedValueOnce({ data: { accepted: true }, error: null });
    renderAcceptance('C'.repeat(48));

    fireEvent.click(screen.getByRole('button', { name: 'Aceitar convite' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('falha de rede');

    fireEvent.click(screen.getByRole('button', { name: 'Aceitar convite' }));
    expect(await screen.findByText('Convite aceite')).toBeInTheDocument();
  });
});
