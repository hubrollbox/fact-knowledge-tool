import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useOfflineQueue, type OfflineQueueStore, type OfflineQueueDomainAdapter } from './useOfflineQueue';
import type { OfflineScopedOperation } from './offlineSyncRuntime';

type Operation = OfflineScopedOperation & { payload: string };
const pending: Operation = {
  id: 'op-authorization',
  userId: 'user-1',
  workspaceId: 'workspace-1',
  attempts: 0,
  payload: 'pending',
};

describe('useOfflineQueue authorization failure', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps pending operations and reports an authorization failure without syncing', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const store: OfflineQueueStore<Operation> = {
      list: vi.fn(async () => [pending]),
      remove: vi.fn(async () => undefined),
      discard: vi.fn(async () => undefined),
    };
    const adapter: OfflineQueueDomainAdapter<Operation> = {
      authorize: vi.fn(async () => { throw new Error('membership revoked'); }),
      synchronize: vi.fn(async () => undefined),
      markFailed: vi.fn(async () => undefined),
    };
    const { result } = renderHook(() => useOfflineQueue({
      userId: 'user-1',
      workspaceId: 'workspace-1',
      store,
      adapter,
    }));

    await waitFor(() => expect(result.current.queueLoaded).toBe(true));
    vi.stubGlobal('navigator', { onLine: true });
    await act(async () => { await result.current.sync(); });

    expect(adapter.authorize).toHaveBeenCalledWith({
      userId: 'user-1',
      workspaceId: 'workspace-1',
    });
    expect(adapter.synchronize).not.toHaveBeenCalled();
    expect(adapter.markFailed).not.toHaveBeenCalled();
    expect(store.remove).not.toHaveBeenCalled();
    expect(result.current.pendingCount).toBe(1);
    expect(result.current.syncError).toBe('membership revoked');
  });
});
