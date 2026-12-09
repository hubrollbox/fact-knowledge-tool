/**
 * Module-agnostic offline synchronization runtime.
 *
 * The Core owns ordering, scope isolation, authorization timing and failure
 * persistence. Domain adapters own the meaning and remote effects of an
 * operation; this file must never import module tables, RPCs or Storage names.
 */

export interface OfflineScopedOperation {
  id: string;
  userId: string;
  workspaceId: string;
  attempts: number;
}

export interface OfflineSyncAdapter<TOperation extends OfflineScopedOperation> {
  /** Revalidate the live authenticated session and workspace membership. */
  authorize(context: { userId: string; workspaceId: string }): Promise<void>;
  /** Execute one domain operation using its own RLS/RPC/Storage contract. */
  synchronize(operation: TOperation): Promise<void>;
  /** Remove only after the adapter has confirmed the remote operation. */
  markSynchronized(operation: TOperation): Promise<void>;
  /** Preserve the operation and its diagnostic state after a failed attempt. */
  markFailed(operation: TOperation, error: unknown): Promise<void>;
}

export interface OfflineSyncRunOptions<TOperation extends OfflineScopedOperation> {
  userId: string;
  workspaceId: string;
  operations: TOperation[];
  isContextCurrent: () => boolean;
  adapter: OfflineSyncAdapter<TOperation>;
}

export interface OfflineSyncRunResult {
  synchronized: number;
  failedOperationId: string | null;
  stoppedForContextChange: boolean;
}

const activeScopes = new Set<string>();

function scopeKey(userId: string, workspaceId: string): string {
  return JSON.stringify([userId, workspaceId]);
}

/**
 * Runs one scoped queue serially. A failure stops the run so later operations
 * cannot overtake a dependency that remains pending.
 */
export async function runOfflineSync<TOperation extends OfflineScopedOperation>(
  options: OfflineSyncRunOptions<TOperation>,
): Promise<OfflineSyncRunResult> {
  const { userId, workspaceId, operations, isContextCurrent, adapter } = options;
  if (!userId.trim() || !workspaceId.trim()) {
    throw new Error('É necessário identificar a sessão e o workspace para sincronizar.');
  }

  const key = scopeKey(userId, workspaceId);
  if (activeScopes.has(key)) {
    return { synchronized: 0, failedOperationId: null, stoppedForContextChange: false };
  }

  activeScopes.add(key);
  let synchronized = 0;
  let failedOperationId: string | null = null;
  let stoppedForContextChange = false;

  try {
    // Do not even revalidate an obsolete account/workspace context.
    if (!isContextCurrent()) {
      stoppedForContextChange = true;
      return { synchronized, failedOperationId, stoppedForContextChange };
    }

    await adapter.authorize({ userId, workspaceId });

    // Authorization may have taken long enough for logout or workspace switch.
    // Re-check before allowing the adapter to perform any remote side effect.
    if (!isContextCurrent()) {
      stoppedForContextChange = true;
      return { synchronized, failedOperationId, stoppedForContextChange };
    }

    for (const operation of operations) {
      if (!isContextCurrent()) {
        stoppedForContextChange = true;
        break;
      }
      if (operation.userId !== userId || operation.workspaceId !== workspaceId) continue;

      try {
        await adapter.synchronize(operation);
        if (!isContextCurrent()) {
          // The remote effect may have completed. Persist its confirmation
          // before stopping; never replay a completed non-idempotent action.
          await adapter.markSynchronized(operation);
          synchronized += 1;
          stoppedForContextChange = true;
          break;
        }
        await adapter.markSynchronized(operation);
        synchronized += 1;
      } catch (error) {
        await adapter.markFailed(operation, error);
        failedOperationId = operation.id;
        break;
      }
    }
  } finally {
    activeScopes.delete(key);
  }

  return { synchronized, failedOperationId, stoppedForContextChange };
}
