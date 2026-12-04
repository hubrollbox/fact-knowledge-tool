import { describe, expect, it } from 'vitest';
import { pertenceAoUtilizadorOffline } from './offlineLifecycle';

describe('offlineLifecycle ownership filter', () => {
  it('identifies records belonging to the account being closed', () => {
    expect(pertenceAoUtilizadorOffline({ userId: 'user-a', workspaceId: 'workspace-1' }, 'user-a')).toBe(true);
  });

  it('preserves records belonging to another account', () => {
    expect(pertenceAoUtilizadorOffline({ userId: 'user-b', workspaceId: 'workspace-1' }, 'user-a')).toBe(false);
  });

  it('does not delete malformed or unscoped records', () => {
    expect(pertenceAoUtilizadorOffline(null, 'user-a')).toBe(false);
    expect(pertenceAoUtilizadorOffline({ workspaceId: 'workspace-1' }, 'user-a')).toBe(false);
  });
});
