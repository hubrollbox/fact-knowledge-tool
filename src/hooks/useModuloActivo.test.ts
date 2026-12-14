import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mocks.from },
}));

import { fetchWorkspaceContext } from './useModuloActivo';

describe('fetchWorkspaceContext — Global Admin', () => {
  const workspaces = [
    { id: 'workspace-a', user_id: 'customer-a', name: 'Cliente A' },
    { id: 'workspace-b', user_id: 'customer-b', name: 'Cliente B' },
  ];

  beforeEach(() => {
    mocks.from.mockReset();
  });

  it('lists workspaces through the authenticated RLS client without requiring membership', async () => {
    const select = vi.fn().mockResolvedValue({ data: workspaces, error: null });
    mocks.from.mockReturnValue({ select });

    const result = await fetchWorkspaceContext('global-admin', null, true);

    expect(mocks.from).toHaveBeenCalledTimes(1);
    expect(mocks.from).toHaveBeenCalledWith('workspaces');
    expect(select).toHaveBeenCalledWith('*');
    expect(result.choices).toEqual(workspaces);
    // Multiple customer workspaces require an explicit selection; never guess.
    expect(result.workspace).toBeNull();
  });

  it('resolves only the workspace explicitly selected by the Global Admin', async () => {
    const select = vi.fn().mockResolvedValue({ data: workspaces, error: null });
    mocks.from.mockReturnValue({ select });

    const result = await fetchWorkspaceContext('global-admin', 'workspace-b', true);

    expect(result.workspace).toEqual(workspaces[1]);
    expect(result.choices).toEqual(workspaces);
  });

  it('propagates RLS/query errors instead of presenting an empty workspace list', async () => {
    const error = new Error('RLS query failed');
    const select = vi.fn().mockResolvedValue({ data: null, error });
    mocks.from.mockReturnValue({ select });

    await expect(fetchWorkspaceContext('global-admin', null, true)).rejects.toBe(error);
  });
});
