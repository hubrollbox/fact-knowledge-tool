import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  user: { id: 'user-1' as string | null },
  workspace: { id: 'workspace-1', user_id: 'owner-1' as string | null },
  globalAdmin: { isGlobalAdmin: false, isLoading: false, isError: false },
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.user.id ? { id: mocks.user.id } : null }) }));
vi.mock('@/hooks/useModuloActivo', () => ({ useModuloActivo: () => ({ workspace: mocks.workspace }) }));
vi.mock('@/hooks/useFktGlobalAdmin', () => ({ useFktGlobalAdmin: () => mocks.globalAdmin }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mocks.from },
}));

import { useWorkspaceRole } from './useWorkspaceRole';

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useWorkspaceRole(), { wrapper });
}

function mockMembership(role: string | null) {
  mocks.from.mockReturnValue({
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: role ? { role } : null, error: null }),
  });
}

describe('useWorkspaceRole — workspace authority boundaries', () => {
  beforeEach(() => {
    mocks.user.id = 'user-1';
    mocks.workspace = { id: 'workspace-1', user_id: 'owner-1' };
    mocks.globalAdmin = { isGlobalAdmin: false, isLoading: false, isError: false };
    mocks.from.mockReset();
  });

  afterEach(() => vi.clearAllMocks());

  it('resolves the workspace owner from workspaces.user_id without querying memberships', async () => {
    mocks.workspace.user_id = 'user-1';
    const { result } = setup();

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.role).toBe('owner');
    expect(result.current.isOwner).toBe(true);
    expect(result.current.hasOwnerAccess).toBe(true);
    expect(result.current.canWrite).toBe(true);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('allows an Editor to write but does not grant owner-level management', async () => {
    mockMembership('editor');
    const { result } = setup();

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.role).toBe('editor');
    expect(result.current.canWrite).toBe(true);
    expect(result.current.isOwner).toBe(false);
    expect(result.current.hasOwnerAccess).toBe(false);
  });

  it('keeps a Viewer strictly read-only in the client role model', async () => {
    mockMembership('viewer');
    const { result } = setup();

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.role).toBe('viewer');
    expect(result.current.canWrite).toBe(false);
    expect(result.current.hasOwnerAccess).toBe(false);
  });

  it('does not promote a legacy workspace admin to owner or editor', async () => {
    mockMembership('admin');
    const { result } = setup();

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.role).toBeNull();
    expect(result.current.isLegacyAdmin).toBe(true);
    expect(result.current.canWrite).toBe(false);
    expect(result.current.hasOwnerAccess).toBe(false);
  });

  it('exposes membership lookup failures instead of silently treating them as no role', async () => {
    mocks.from.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: new Error('membership lookup failed') }),
    });
    const { result } = setup();

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.role).toBeNull();
    expect(result.current.canWrite).toBe(false);
    expect(result.current.error).toEqual(new Error('membership lookup failed'));
  });

  it('does not grant a workspace role to the Global Admin identity', async () => {
    mocks.globalAdmin = { isGlobalAdmin: true, isLoading: false, isError: false };
    const { result } = setup();

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.role).toBeNull();
    expect(result.current.isOwner).toBe(false);
    expect(result.current.hasOwnerAccess).toBe(true);
    expect(result.current.canWrite).toBe(true);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('fails closed when the Global Admin identity cannot be verified', async () => {
    mocks.globalAdmin = { isGlobalAdmin: false, isLoading: false, isError: true };
    const { result } = setup();

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.role).toBeNull();
    expect(result.current.isOwner).toBe(false);
    expect(result.current.hasOwnerAccess).toBe(false);
    expect(result.current.canWrite).toBe(false);
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
