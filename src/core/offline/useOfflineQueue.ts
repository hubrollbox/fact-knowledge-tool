import { useCallback, useEffect, useRef, useState } from 'react';
import {
  runOfflineSync,
  type OfflineScopedOperation,
  type OfflineSyncAdapter,
} from './offlineSyncRuntime';

export interface OfflineQueueStore<TOperation extends OfflineScopedOperation> {
  list(userId: string, workspaceId: string): Promise<TOperation[]>;
  remove(operation: TOperation): Promise<void>;
  discard(userId: string, workspaceId: string, operationIds: string[]): Promise<void>;
}

export interface OfflineQueueDomainAdapter<TOperation extends OfflineScopedOperation> {
  authorize(context: { userId: string; workspaceId: string }): Promise<void>;
  synchronize(operation: TOperation): Promise<void>;
  markFailed(operation: TOperation, error: unknown): Promise<void>;
  afterSync?(operations: TOperation[]): Promise<void>;
}

export interface UseOfflineQueueOptions<TOperation extends OfflineScopedOperation> {
  userId: string | null;
  workspaceId: string | null;
  store: OfflineQueueStore<TOperation>;
  adapter: OfflineQueueDomainAdapter<TOperation>;
}

export interface UseOfflineQueueResult<TOperation extends OfflineScopedOperation> {
  operations: TOperation[];
  pendingCount: number;
  syncing: boolean;
  queueBusy: boolean;
  queueLoaded: boolean;
  storageError: string | null;
  syncError: string | null;
  refresh(): Promise<void>;
  sync(): Promise<void>;
  discard(confirm: (pending: TOperation[]) => boolean): Promise<boolean>;
}

/**
 * Core orchestration for user/workspace-scoped offline queues.
 * Domain adapters own authorization, remote effects and failure diagnostics;
 * Core owns queue ordering, context changes, lifecycle triggers and status.
 */
export function useOfflineQueue<TOperation extends OfflineScopedOperation>({
  userId,
  workspaceId,
  store,
  adapter,
}: UseOfflineQueueOptions<TOperation>): UseOfflineQueueResult<TOperation> {
  const [operations, setOperations] = useState<TOperation[]>([]);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [queueLoaded, setQueueLoaded] = useState(false);
  const [loadedScope, setLoadedScope] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [queueBusy, setQueueBusy] = useState(false);
  const running = useRef(false);
  const activeWorkspaceId = useRef(workspaceId);
  const activeUserId = useRef(userId);
  activeWorkspaceId.current = workspaceId;
  activeUserId.current = userId;
  const currentScope = userId && workspaceId ? JSON.stringify([userId, workspaceId]) : null;
  const isScopeCurrent = () =>
    activeUserId.current === userId && activeWorkspaceId.current === workspaceId;

  // Sync diagnostics belong to one account/workspace only; never carry them
  // into a different authenticated context.
  const previousScope = useRef(currentScope);
  useEffect(() => {
    if (previousScope.current !== currentScope) {
      previousScope.current = currentScope;
      setSyncError(null);
    }
  }, [currentScope]);

  const refresh = useCallback(async () => {
    const requestedUserId = userId;
    const requestedWorkspaceId = workspaceId;
    const isRequestedScopeCurrent = () =>
      activeUserId.current === requestedUserId &&
      activeWorkspaceId.current === requestedWorkspaceId;

    // A callback retained by a previous render must not change the loading
    // state or clear data after the authenticated scope has switched.
    if (!isRequestedScopeCurrent()) return;

    if (!requestedUserId || !requestedWorkspaceId) {
      setOperations([]);
      setLoadedScope(null);
      setQueueLoaded(false);
      setStorageError(null);
      return;
    }

    const requestedScope = JSON.stringify([requestedUserId, requestedWorkspaceId]);
    setQueueLoaded(false);
    try {
      const nextOperations = await store.list(requestedUserId, requestedWorkspaceId);
      if (!isRequestedScopeCurrent()) return;
      setOperations(nextOperations);
      setLoadedScope(requestedScope);
      setStorageError(null);
    } catch (error) {
      if (!isRequestedScopeCurrent()) return;
      setOperations([]);
      setLoadedScope(requestedScope);
      setStorageError(error instanceof Error ? error.message : 'Não foi possível consultar a fila offline.');
    } finally {
      if (isRequestedScopeCurrent()) setQueueLoaded(true);
    }
  }, [userId, workspaceId, store]);

  const sync = useCallback(async () => {
    if (!userId || !workspaceId || !navigator.onLine || running.current) return;
    running.current = true;
    setSyncing(true);
    setQueueBusy(true);
    const synchronizedOperations: TOperation[] = [];
    let failureMessage: string | null = null;
    try {
      const pending = await store.list(userId, workspaceId);
      const runtimeAdapter: OfflineSyncAdapter<TOperation> = {
        authorize: async (context) => {
          await adapter.authorize(context);
          if (isScopeCurrent()) setSyncError(null);
        },
        synchronize: adapter.synchronize,
        markSynchronized: async (operation) => {
          await store.remove(operation);
          synchronizedOperations.push(operation);
        },
        markFailed: async (operation, error) => {
          failureMessage = error instanceof Error ? error.message : 'Falha de sincronização.';
          await adapter.markFailed(operation, error);
        },
      };
      const result = await runOfflineSync({
        userId,
        workspaceId,
        operations: pending,
        isContextCurrent: () =>
          activeWorkspaceId.current === workspaceId &&
          activeUserId.current === userId,
        adapter: runtimeAdapter,
      });
      if (result.failedOperationId) {
        if (isScopeCurrent()) setSyncError(failureMessage ?? 'Uma operação ficou pendente e requer nova tentativa ou intervenção.');
      }
      if (synchronizedOperations.length > 0) {
        try {
          await adapter.afterSync?.(synchronizedOperations);
        } catch (error) {
          if (isScopeCurrent()) setSyncError(error instanceof Error ? error.message : 'Os dados foram sincronizados, mas a actualização da vista falhou.');
        }
      }
    } catch (error) {
      if (isScopeCurrent()) setSyncError(error instanceof Error ? error.message : 'Não foi possível validar o acesso antes da sincronização.');
    } finally {
      running.current = false;
      setSyncing(false);
      setQueueBusy(false);
      await refresh();
    }
  }, [userId, workspaceId, store, adapter, refresh]);

  const discard = useCallback(async (
    confirm: (pending: TOperation[]) => boolean,
  ): Promise<boolean> => {
    if (!userId || !workspaceId || running.current) return false;

    running.current = true;
    setQueueBusy(true);
    try {
      const isRequestedScopeCurrent = () =>
        activeUserId.current === userId &&
        activeWorkspaceId.current === workspaceId;
      const pending = await store.list(userId, workspaceId);
      // A context switch while IndexedDB is being read must not trigger a
      // stale confirmation dialog or discard the previous account's queue.
      if (!isRequestedScopeCurrent() || pending.length === 0) return false;
      if (!confirm(pending) || !isRequestedScopeCurrent()) return false;
      await store.discard(userId, workspaceId, pending.map((operation) => operation.id));
      return true;
    } finally {
      running.current = false;
      setQueueBusy(false);
      await refresh();
    }
  }, [userId, workspaceId, store, refresh]);

  useEffect(() => {
    void refresh();
    if (navigator.onLine) void sync();
  }, [refresh, sync]);

  useEffect(() => {
    const onOnline = () => { void sync(); };
    const onVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) void sync();
    };
    const onQueueChanged = () => { void refresh(); };
    window.addEventListener('online', onOnline);
    window.addEventListener('focus', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('fkt:offline-queue-changed', onQueueChanged);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('fkt:offline-queue-changed', onQueueChanged);
    };
  }, [sync, refresh]);

  const scopeIsLoaded = currentScope !== null && loadedScope === currentScope;
  const visibleOperations = scopeIsLoaded ? operations : [];

  return {
    operations: visibleOperations,
    pendingCount: visibleOperations.length,
    syncing,
    queueBusy,
    queueLoaded: scopeIsLoaded && queueLoaded,
    storageError: scopeIsLoaded ? storageError : null,
    syncError,
    refresh,
    sync,
    discard,
  };
}
