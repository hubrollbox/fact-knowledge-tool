import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runOfflineSync, type OfflineSyncAdapter } from './offlineSyncRuntime';

type Operation = {
  id: string;
  userId: string;
  workspaceId: string;
  attempts: number;
};

const operation = (id: string, userId = 'user-1', workspaceId = 'workspace-1'): Operation => ({
  id, userId, workspaceId, attempts: 0,
});

function adapter() {
  return {
    authorize: vi.fn().mockResolvedValue(undefined),
    synchronize: vi.fn().mockResolvedValue(undefined),
    markSynchronized: vi.fn().mockResolvedValue(undefined),
    markFailed: vi.fn().mockResolvedValue(undefined),
  } satisfies OfflineSyncAdapter<Operation>;
}

describe('Core offline sync runtime', () => {
  beforeEach(() => vi.clearAllMocks());

  it('authorizes once and processes scoped operations sequentially', async () => {
    const domain = adapter();
    const result = await runOfflineSync({
      userId: 'user-1',
      workspaceId: 'workspace-1',
      operations: [operation('a'), operation('other-user', 'user-2'), operation('b')],
      isContextCurrent: () => true,
      adapter: domain,
    });

    expect(domain.authorize).toHaveBeenCalledOnce();
    expect(domain.synchronize.mock.calls.map(([item]) => item.id)).toEqual(['a', 'b']);
    expect(domain.markSynchronized.mock.calls.map(([item]) => item.id)).toEqual(['a', 'b']);
    expect(result).toEqual({ synchronized: 2, failedOperationId: null, stoppedForContextChange: false });
  });

  it('stops at the first failure and preserves it', async () => {
    const domain = adapter();
    domain.synchronize.mockRejectedValueOnce(new Error('temporary failure'));

    const result = await runOfflineSync({
      userId: 'user-1',
      workspaceId: 'workspace-1',
      operations: [operation('a'), operation('b')],
      isContextCurrent: () => true,
      adapter: domain,
    });

    expect(domain.markFailed).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'a' }),
      expect.any(Error),
    );
    expect(domain.synchronize).toHaveBeenCalledOnce();
    expect(domain.markSynchronized).not.toHaveBeenCalled();
    expect(result.failedOperationId).toBe('a');
  });

  it('does not execute operations after the active context changes', async () => {
    const domain = adapter();
    let current = true;
    domain.synchronize.mockImplementation(async () => { current = false; });

    const result = await runOfflineSync({
      userId: 'user-1',
      workspaceId: 'workspace-1',
      operations: [operation('a'), operation('b')],
      isContextCurrent: () => current,
      adapter: domain,
    });

    expect(domain.markSynchronized).toHaveBeenCalledOnce();
    expect(domain.synchronize).toHaveBeenCalledOnce();
    expect(result.stoppedForContextChange).toBe(true);
  });

  it('does not start synchronization when authorization fails', async () => {
    const domain = adapter();
    domain.authorize.mockRejectedValue(new Error('revoked'));

    await expect(runOfflineSync({
      userId: 'user-1',
      workspaceId: 'workspace-1',
      operations: [operation('a')],
      isContextCurrent: () => true,
      adapter: domain,
    })).rejects.toThrow('revoked');

    expect(domain.synchronize).not.toHaveBeenCalled();
  });

  it('rejects a missing scope before touching the adapter', async () => {
    const domain = adapter();

    await expect(runOfflineSync({
      userId: '',
      workspaceId: 'workspace-1',
      operations: [],
      isContextCurrent: () => true,
      adapter: domain,
    })).rejects.toThrow('sessão e o workspace');

    expect(domain.authorize).not.toHaveBeenCalled();
  });

  it('does not authorize an account/workspace context that is already stale', async () => {
    const domain = adapter();

    const result = await runOfflineSync({
      userId: 'user-1',
      workspaceId: 'workspace-1',
      operations: [operation('a')],
      isContextCurrent: () => false,
      adapter: domain,
    });

    expect(domain.authorize).not.toHaveBeenCalled();
    expect(domain.synchronize).not.toHaveBeenCalled();
    expect(domain.markSynchronized).not.toHaveBeenCalled();
    expect(result).toEqual({
      synchronized: 0,
      failedOperationId: null,
      stoppedForContextChange: true,
    });
  });

  it('re-checks the context after authorization and before remote effects', async () => {
    const domain = adapter();
    let current = true;
    domain.authorize.mockImplementation(async () => { current = false; });

    const result = await runOfflineSync({
      userId: 'user-1',
      workspaceId: 'workspace-1',
      operations: [operation('a')],
      isContextCurrent: () => current,
      adapter: domain,
    });

    expect(domain.authorize).toHaveBeenCalledOnce();
    expect(domain.synchronize).not.toHaveBeenCalled();
    expect(domain.markSynchronized).not.toHaveBeenCalled();
    expect(result).toEqual({
      synchronized: 0,
      failedOperationId: null,
      stoppedForContextChange: true,
    });
  });

  it('prevents overlapping runs for the same user/workspace scope', async () => {
    const domain = adapter();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    let started!: () => void;
    const synchronizationStarted = new Promise<void>((resolve) => { started = resolve; });
    domain.synchronize.mockImplementation(async () => {
      started();
      await gate;
    });

    const firstRun = runOfflineSync({
      userId: 'user-1',
      workspaceId: 'workspace-1',
      operations: [operation('a')],
      isContextCurrent: () => true,
      adapter: domain,
    });
    await synchronizationStarted;

    const overlappingRun = await runOfflineSync({
      userId: 'user-1',
      workspaceId: 'workspace-1',
      operations: [operation('a')],
      isContextCurrent: () => true,
      adapter: domain,
    });

    expect(overlappingRun).toEqual({
      synchronized: 0,
      failedOperationId: null,
      stoppedForContextChange: false,
    });
    expect(domain.synchronize).toHaveBeenCalledOnce();

    release();
    await expect(firstRun).resolves.toEqual({
      synchronized: 1,
      failedOperationId: null,
      stoppedForContextChange: false,
    });
    expect(domain.markSynchronized).toHaveBeenCalledOnce();
  });

  it('allows independent user/workspace scopes to synchronize concurrently', async () => {
    const firstAdapter = adapter();
    const secondAdapter = adapter();
    let releaseFirst!: () => void;
    let releaseSecond!: () => void;
    const firstGate = new Promise<void>((resolve) => { releaseFirst = resolve; });
    const secondGate = new Promise<void>((resolve) => { releaseSecond = resolve; });
    firstAdapter.synchronize.mockImplementation(async () => firstGate);
    secondAdapter.synchronize.mockImplementation(async () => secondGate);

    const firstRun = runOfflineSync({
      userId: 'user-1',
      workspaceId: 'workspace-1',
      operations: [operation('a')],
      isContextCurrent: () => true,
      adapter: firstAdapter,
    });
    const secondRun = runOfflineSync({
      userId: 'user-2',
      workspaceId: 'workspace-2',
      operations: [operation('b', 'user-2', 'workspace-2')],
      isContextCurrent: () => true,
      adapter: secondAdapter,
    });

    await Promise.resolve();
    expect(firstAdapter.synchronize).toHaveBeenCalledOnce();
    expect(secondAdapter.synchronize).toHaveBeenCalledOnce();

    releaseFirst();
    releaseSecond();
    await expect(Promise.all([firstRun, secondRun])).resolves.toEqual([
      { synchronized: 1, failedOperationId: null, stoppedForContextChange: false },
      { synchronized: 1, failedOperationId: null, stoppedForContextChange: false },
    ]);
  });

  it('never synchronizes operations from another workspace of the same user', async () => {
    const domain = adapter();

    const result = await runOfflineSync({
      userId: 'user-1',
      workspaceId: 'workspace-1',
      operations: [
        operation('current-workspace'),
        operation('other-workspace', 'user-1', 'workspace-2'),
      ],
      isContextCurrent: () => true,
      adapter: domain,
    });

    expect(domain.authorize).toHaveBeenCalledWith({
      userId: 'user-1',
      workspaceId: 'workspace-1',
    });
    expect(domain.synchronize.mock.calls.map(([item]) => item.id)).toEqual(['current-workspace']);
    expect(domain.markSynchronized.mock.calls.map(([item]) => item.id)).toEqual(['current-workspace']);
    expect(domain.markFailed).not.toHaveBeenCalled();
    expect(result).toEqual({
      synchronized: 1,
      failedOperationId: null,
      stoppedForContextChange: false,
    });
  });

});