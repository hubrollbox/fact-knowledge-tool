import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useOfflineQueue, type OfflineQueueStore, type OfflineQueueDomainAdapter } from './useOfflineQueue';
import type { OfflineScopedOperation } from './offlineSyncRuntime';

type Operation = OfflineScopedOperation & { createdAt: string; payload: string };

const operation: Operation = {
  id: 'op-1',
  userId: 'user-1',
  workspaceId: 'workspace-1',
  attempts: 0,
  createdAt: '2026-12-09T10:00:00Z',
  payload: 'pending',
};

function setup(options?: { failSync?: boolean }) {
  let pending = [operation];
  const store: OfflineQueueStore<Operation> = {
    list: vi.fn(async () => pending),
    remove: vi.fn(async (item) => { pending = pending.filter((entry) => entry.id !== item.id); }),
    discard: vi.fn(async (_userId, _workspaceId, ids) => {
      pending = pending.filter((entry) => !ids.includes(entry.id));
    }),
  };
  const adapter: OfflineQueueDomainAdapter<Operation> = {
    authorize: vi.fn(async () => undefined),
    synchronize: vi.fn(async () => {
      if (options?.failSync) throw new Error('Falha remota de teste.');
    }),
    markFailed: vi.fn(async () => undefined),
    afterSync: vi.fn(async () => undefined),
  };
  const hook = renderHook(() => useOfflineQueue({
    userId: 'user-1',
    workspaceId: 'workspace-1',
    store,
    adapter,
  }));
  return { ...hook, store, adapter, getPending: () => pending };
}

describe('useOfflineQueue', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads the scoped queue and synchronizes through the domain adapter', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const { result, store, adapter, getPending } = setup();

    await waitFor(() => expect(result.current.queueLoaded).toBe(true));
    expect(result.current.pendingCount).toBe(1);

    vi.stubGlobal('navigator', { onLine: true });
    await act(async () => { await result.current.sync(); });

    expect(adapter.authorize).toHaveBeenCalledWith({ userId: 'user-1', workspaceId: 'workspace-1' });
    expect(adapter.synchronize).toHaveBeenCalledWith(operation);
    expect(store.remove).toHaveBeenCalledWith(operation);
    expect(adapter.afterSync).toHaveBeenCalledWith([operation]);
    expect(getPending()).toEqual([]);
    expect(result.current.pendingCount).toBe(0);
    expect(result.current.syncError).toBeNull();
  });

  it('preserves a failed operation and delegates diagnostics to its domain adapter', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const { result, adapter, getPending } = setup({ failSync: true });

    await waitFor(() => expect(result.current.queueLoaded).toBe(true));
    vi.stubGlobal('navigator', { onLine: true });
    await act(async () => { await result.current.sync(); });

    expect(adapter.markFailed).toHaveBeenCalledWith(operation, expect.any(Error));
    expect(getPending()).toEqual([operation]);
    expect(result.current.pendingCount).toBe(1);
    expect(result.current.syncError).toBe('Falha remota de teste.');
    expect(adapter.afterSync).not.toHaveBeenCalled();
  });

  it('discards only after explicit confirmation', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const { result, store, getPending } = setup();

    await waitFor(() => expect(result.current.queueLoaded).toBe(true));
    let discarded = false;
    await act(async () => {
      discarded = await result.current.discard(() => true);
    });

    expect(discarded).toBe(true);
    expect(store.discard).toHaveBeenCalledWith('user-1', 'workspace-1', ['op-1']);
    expect(getPending()).toEqual([]);
    expect(result.current.pendingCount).toBe(0);
  });

  it('does not discard when confirmation is declined', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const { result, store, getPending } = setup();

    await waitFor(() => expect(result.current.queueLoaded).toBe(true));
    await act(async () => {
      await result.current.discard(() => false);
    });

    expect(store.discard).not.toHaveBeenCalled();
    expect(getPending()).toEqual([operation]);
  });
  it('does not expose a stale queue when the user or workspace changes during a read', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    let resolveOldRead!: (value: Operation[]) => void;
    const oldRead = new Promise<Operation[]>((resolve) => { resolveOldRead = resolve; });
    const store: OfflineQueueStore<Operation> = {
      list: vi.fn((userId: string, _workspaceId: string) =>
        userId === 'user-1' ? oldRead : Promise.resolve([]),
      ),
      remove: vi.fn(async () => undefined),
      discard: vi.fn(async () => undefined),
    };
    const adapter: OfflineQueueDomainAdapter<Operation> = {
      authorize: vi.fn(async () => undefined),
      synchronize: vi.fn(async () => undefined),
      markFailed: vi.fn(async () => undefined),
    };
    const { result, rerender } = renderHook(
      ({ userId, workspaceId }) => useOfflineQueue({ userId, workspaceId, store, adapter }),
      { initialProps: { userId: 'user-1', workspaceId: 'workspace-1' } },
    );

    await waitFor(() => expect(store.list).toHaveBeenCalledWith('user-1', 'workspace-1'));
    rerender({ userId: 'user-2', workspaceId: 'workspace-2' });
    await waitFor(() => expect(result.current.queueLoaded).toBe(true));
    expect(result.current.operations).toEqual([]);

    await act(async () => { resolveOldRead([operation]); });

    expect(result.current.operations).toEqual([]);
    expect(result.current.pendingCount).toBe(0);
  });

  it('does not discard or request confirmation when the context changes during the queue read', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    let resolveOldRead!: (value: Operation[]) => void;
    const oldRead = new Promise<Operation[]>((resolve) => { resolveOldRead = resolve; });
    const store: OfflineQueueStore<Operation> = {
      list: vi.fn((userId: string) => userId === 'user-1' ? oldRead : Promise.resolve([])),
      remove: vi.fn(async () => undefined),
      discard: vi.fn(async () => undefined),
    };
    const adapter: OfflineQueueDomainAdapter<Operation> = {
      authorize: vi.fn(async () => undefined),
      synchronize: vi.fn(async () => undefined),
      markFailed: vi.fn(async () => undefined),
    };
    const { result, rerender } = renderHook(
      ({ userId, workspaceId }) => useOfflineQueue({ userId, workspaceId, store, adapter }),
      { initialProps: { userId: 'user-1', workspaceId: 'workspace-1' } },
    );
    await waitFor(() => expect(store.list).toHaveBeenCalledWith('user-1', 'workspace-1'));

    let confirmCalled = false;
    let discarded = false;
    let discardPromise!: Promise<boolean>;
    act(() => {
      discardPromise = result.current.discard(() => {
        confirmCalled = true;
        return true;
      });
    });
    act(() => { rerender({ userId: 'user-2', workspaceId: 'workspace-2' }); });
    await act(async () => { resolveOldRead([operation]); });
    discarded = await discardPromise;

    expect(confirmCalled).toBe(false);
    expect(store.discard).not.toHaveBeenCalled();
    expect(discarded).toBe(false);
  });

  it('clears synchronization errors when the authenticated scope changes', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const store: OfflineQueueStore<Operation> = {
      list: vi.fn(async () => [operation]),
      remove: vi.fn(async () => undefined),
      discard: vi.fn(async () => undefined),
    };
    const adapter: OfflineQueueDomainAdapter<Operation> = {
      authorize: vi.fn(async () => { throw new Error('membership revoked'); }),
      synchronize: vi.fn(async () => undefined),
      markFailed: vi.fn(async () => undefined),
    };
    const { result, rerender } = renderHook(
      ({ userId, workspaceId }) => useOfflineQueue({ userId, workspaceId, store, adapter }),
      { initialProps: { userId: 'user-1', workspaceId: 'workspace-1' } },
    );

    await waitFor(() => expect(result.current.queueLoaded).toBe(true));
    vi.stubGlobal('navigator', { onLine: true });
    await act(async () => { await result.current.sync(); });
    expect(result.current.syncError).toBe('membership revoked');

    vi.stubGlobal('navigator', { onLine: false });
    rerender({ userId: 'user-2', workspaceId: 'workspace-2' });
    await waitFor(() => expect(result.current.syncError).toBeNull());
  });

  it('does not publish a synchronization failure after the authenticated scope changes', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    let rejectSynchronization!: (error: Error) => void;
    let synchronizationStarted!: () => void;
    const started = new Promise<void>((resolve) => { synchronizationStarted = resolve; });
    const synchronization = new Promise<void>((_resolve, reject) => { rejectSynchronization = reject; });
    // Keep the deferred rejection observed while the hook's async run handles it.
    void synchronization.catch(() => undefined);
    const store: OfflineQueueStore<Operation> = {
      list: vi.fn(async () => [operation]),
      remove: vi.fn(async () => undefined),
      discard: vi.fn(async () => undefined),
    };
    const adapter: OfflineQueueDomainAdapter<Operation> = {
      authorize: vi.fn(async () => undefined),
      synchronize: vi.fn(async () => {
        synchronizationStarted();
        await synchronization;
      }),
      markFailed: vi.fn(async () => undefined),
    };
    const { result, rerender } = renderHook(
      ({ userId, workspaceId }) => useOfflineQueue({ userId, workspaceId, store, adapter }),
      { initialProps: { userId: 'user-1', workspaceId: 'workspace-1' } },
    );

    await waitFor(() => expect(result.current.queueLoaded).toBe(true));
    vi.stubGlobal('navigator', { onLine: true });
    let syncPromise!: Promise<void>;
    act(() => { syncPromise = result.current.sync(); });
    await synchronizationStarted;

    rerender({ userId: 'user-2', workspaceId: 'workspace-2' });
    await waitFor(() => expect(result.current.syncError).toBeNull());
    await act(async () => {
      rejectSynchronization(new Error('late failure from previous scope'));
      await syncPromise;
    });

    expect(result.current.syncError).toBeNull();
  });

  it('does not let a refresh callback from the previous scope reset the current queue loading state', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const list = vi.fn(async (_userId: string, _workspaceId: string) => []);
    const store: OfflineQueueStore<Operation> = {
      list,
      remove: vi.fn(async () => undefined),
      discard: vi.fn(async () => undefined),
    };
    const adapter: OfflineQueueDomainAdapter<Operation> = {
      authorize: vi.fn(async () => undefined),
      synchronize: vi.fn(async () => undefined),
      markFailed: vi.fn(async () => undefined),
    };
    const { result, rerender } = renderHook(
      ({ userId, workspaceId }) => useOfflineQueue({ userId, workspaceId, store, adapter }),
      { initialProps: { userId: 'user-1', workspaceId: 'workspace-1' } },
    );

    await waitFor(() => expect(result.current.queueLoaded).toBe(true));
    const refreshPreviousScope = result.current.refresh;

    rerender({ userId: 'user-2', workspaceId: 'workspace-2' });
    await waitFor(() => expect(result.current.queueLoaded).toBe(true));
    expect(store.list).toHaveBeenCalledWith('user-2', 'workspace-2');
    const previousScopeReads = list.mock.calls.filter(
      ([requestedUser]) => requestedUser === 'user-1',
    ).length;

    await act(async () => { await refreshPreviousScope(); });

    expect(result.current.queueLoaded).toBe(true);
    expect(list.mock.calls.filter(
      ([requestedUser]) => requestedUser === 'user-1',
    )).toHaveLength(previousScopeReads);
  });

});
