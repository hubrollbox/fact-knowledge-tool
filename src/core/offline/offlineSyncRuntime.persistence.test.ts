import { describe, expect, it, vi } from 'vitest';
import { runOfflineSync, type OfflineSyncAdapter } from './offlineSyncRuntime';

type Operation = {
  id: string;
  userId: string;
  workspaceId: string;
  attempts: number;
};

const operation = (id: string): Operation => ({
  id,
  userId: 'user-1',
  workspaceId: 'workspace-1',
  attempts: 0,
});

describe('Core offline sync confirmation persistence', () => {
  it('preserves the operation and stops the queue when local confirmation fails', async () => {
    const failure = new Error('local confirmation failed');
    const adapter = {
      authorize: vi.fn().mockResolvedValue(undefined),
      synchronize: vi.fn().mockResolvedValue(undefined),
      markSynchronized: vi.fn().mockRejectedValueOnce(failure),
      markFailed: vi.fn().mockResolvedValue(undefined),
    } satisfies OfflineSyncAdapter<Operation>;

    const result = await runOfflineSync({
      userId: 'user-1',
      workspaceId: 'workspace-1',
      operations: [operation('first'), operation('second')],
      isContextCurrent: () => true,
      adapter,
    });

    expect(adapter.synchronize).toHaveBeenCalledOnce();
    expect(adapter.synchronize).toHaveBeenCalledWith(expect.objectContaining({ id: 'first' }));
    expect(adapter.markSynchronized).toHaveBeenCalledOnce();
    expect(adapter.markFailed).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'first' }),
      failure,
    );
    expect(result).toEqual({
      synchronized: 0,
      failedOperationId: 'first',
      stoppedForContextChange: false,
    });
  });
});
