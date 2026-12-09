import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const authState = vi.hoisted(() => ({
  signOut: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
}));
const clearPersistedAuthSession = vi.hoisted(() => vi.fn());
const contarOperacoesPendentesDoUtilizador = vi.hoisted(() => vi.fn());
const limparCacheOfflineDoUtilizador = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => vi.fn());
const clearServerQueryCache = vi.hoisted(() => vi.fn());
const queryClientMock = vi.hoisted(() => ({ clear: clearServerQueryCache }));
const authListener = vi.hoisted(() => ({ current: null as null | ((event: AuthChangeEvent, session: Session | null) => void) }));

vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => queryClientMock }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: authState },
  clearPersistedAuthSession,
}));

vi.mock('@/core/offline/offlineLifecycleRegistry', () => ({
  countPendingOfflineOperationsForUser: contarOperacoesPendentesDoUtilizador,
  clearOfflineReadCachesForUser: limparCacheOfflineDoUtilizador,
}));
vi.mock('@/hooks/use-toast', () => ({ toast }));

import { AuthProvider, useAuth } from '@/contexts/AuthContext';

function AuthProbe() {
  const { user, loading, signOut, requestPasswordReset, updatePassword } = useAuth();
  return (
    <div>
      <span data-testid="status">{loading ? 'loading' : user?.email ?? 'anonymous'}</span>
      <button onClick={signOut}>logout</button>
      <button onClick={() => requestPasswordReset(' person@example.test ')}>recover</button>
      <button onClick={() => updatePassword('New-password-123')}>update-password</button>
    </div>
  );
}

const session = {
  user: { id: 'admin-id', email: 'brandadministration@gmail.com' },
} as never;

describe('AuthContext logout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    contarOperacoesPendentesDoUtilizador.mockResolvedValue(0);
    limparCacheOfflineDoUtilizador.mockResolvedValue(undefined);
    authState.getSession.mockResolvedValue({ data: { session }, error: null });
    authListener.current = null;
    authState.onAuthStateChange.mockImplementation((callback: (event: AuthChangeEvent, session: Session | null) => void) => {
      authListener.current = callback;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
  });

  it('uses local scope and clears the UI session', async () => {
    authState.signOut.mockResolvedValue({ error: null });

    render(<AuthProvider><AuthProbe /></AuthProvider>);
    expect(await screen.findByTestId('status')).toHaveTextContent('brandadministration@gmail.com');

    fireEvent.click(screen.getByRole('button', { name: 'logout' }));

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
    expect(authState.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(clearServerQueryCache).toHaveBeenCalledOnce();
    expect(limparCacheOfflineDoUtilizador).toHaveBeenCalledWith('admin-id');
    expect(clearPersistedAuthSession).not.toHaveBeenCalled();
  });

  it('requests a password reset with a same-origin callback', async () => {
    authState.resetPasswordForEmail.mockResolvedValue({ error: null });
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'recover' }));
    await waitFor(() => expect(authState.resetPasswordForEmail).toHaveBeenCalledOnce());
    expect(authState.resetPasswordForEmail).toHaveBeenCalledWith(
      'person@example.test',
      { redirectTo: 'http://localhost:3000/redefinir-palavra-passe' },
    );
  });

  it('updates the password through Supabase Auth', async () => {
    authState.updateUser.mockResolvedValue({ error: null });
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'update-password' }));
    await waitFor(() => expect(authState.updateUser).toHaveBeenCalledWith({ password: 'New-password-123' }));
  });

  it('blocks explicit logout while unsynchronized offline operations exist', async () => {
    contarOperacoesPendentesDoUtilizador.mockResolvedValue(2);

    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await screen.findByText('brandadministration@gmail.com');
    fireEvent.click(screen.getByRole('button', { name: 'logout' }));

    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Existem alterações por sincronizar',
    })));
    expect(authState.signOut).not.toHaveBeenCalled();
    expect(limparCacheOfflineDoUtilizador).not.toHaveBeenCalled();
    expect(screen.getByTestId('status')).toHaveTextContent('brandadministration@gmail.com');
  });

  it('blocks logout when the offline queue cannot be checked', async () => {
    contarOperacoesPendentesDoUtilizador.mockRejectedValue(new Error('IndexedDB unavailable'));

    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await screen.findByText('brandadministration@gmail.com');
    fireEvent.click(screen.getByRole('button', { name: 'logout' }));

    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Logout bloqueado por segurança',
    })));
    expect(authState.signOut).not.toHaveBeenCalled();
    expect(limparCacheOfflineDoUtilizador).not.toHaveBeenCalled();
    expect(screen.getByTestId('status')).toHaveTextContent('brandadministration@gmail.com');
  });

  it('clears persisted storage when the auth API returns an error', async () => {
    authState.signOut.mockResolvedValue({ error: new Error('network') });

    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await screen.findByText('brandadministration@gmail.com');
    fireEvent.click(screen.getByRole('button', { name: 'logout' }));

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
    expect(clearPersistedAuthSession).toHaveBeenCalledOnce();
    expect(limparCacheOfflineDoUtilizador).toHaveBeenCalledWith('admin-id');
  });

  it('clears the previous account offline data when the active account changes', async () => {
    authState.signOut.mockResolvedValue({ error: null });
    contarOperacoesPendentesDoUtilizador.mockResolvedValue(2);
    limparCacheOfflineDoUtilizador.mockResolvedValue(undefined);

    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await screen.findByText('brandadministration@gmail.com');

    act(() => {
      authListener.current?.('SIGNED_IN', {
        user: { id: 'second-user-id', email: 'second@example.test' },
      } as never);
    });

    await waitFor(() => {
      expect(clearServerQueryCache).toHaveBeenCalledOnce();
      expect(contarOperacoesPendentesDoUtilizador).toHaveBeenCalledWith('admin-id');
      expect(limparCacheOfflineDoUtilizador).toHaveBeenCalledWith('admin-id');
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({
        title: 'Alterações offline preservadas',
      }));
      expect(screen.getByTestId('status')).toHaveTextContent('second@example.test');
    });
  });

  it('does not clear offline data on a token refresh for the same account', async () => {
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await screen.findByText('brandadministration@gmail.com');

    act(() => {
      authListener.current?.('TOKEN_REFRESHED', session);
    });

    expect(clearServerQueryCache).not.toHaveBeenCalled();
    expect(contarOperacoesPendentesDoUtilizador).not.toHaveBeenCalled();
    expect(limparCacheOfflineDoUtilizador).not.toHaveBeenCalled();
  });
});
