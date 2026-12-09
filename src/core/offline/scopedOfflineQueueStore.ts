import { runIndexedDbStoreRequest } from './indexedDbTransaction';
import { deleteIndexedDbRecordsByIndexRange } from './indexedDbCursor';

/**
 * Minimum metadata required by the Core scoped offline queue.
 * Domain payloads remain opaque to this layer.
 */
export interface ScopedOfflineQueueRecord {
  id: string;
  userId: string;
  workspaceId: string;
  createdAt: string;
}

export interface ScopedOfflineQueueStore<TRecord extends ScopedOfflineQueueRecord> {
  get(id: string): Promise<TRecord | undefined>;
  put(record: TRecord): Promise<void>;
  list(userId: string, workspaceId: string): Promise<TRecord[]>;
  remove(id: string): Promise<void>;
  removeScoped(userId: string, workspaceId: string, ids: string[]): Promise<void>;
}

/**
 * Creates a domain-agnostic queue persistence adapter over a caller-owned
 * IndexedDB schema. The caller retains control of database name/version and
 * upgrade logic, so existing module queues can migrate without data movement.
 */
export function createScopedOfflineQueueStore<TRecord extends ScopedOfflineQueueRecord>(
  openDatabase: () => Promise<IDBDatabase>,
  storeName: string,
): ScopedOfflineQueueStore<TRecord> {
  async function withStore<TResult>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<TResult>,
  ): Promise<TResult> {
    const database = await openDatabase();
    try {
      return await runIndexedDbStoreRequest(database, storeName, mode, action);
    } finally {
      database.close();
    }
  }

  return {
    async get(id) {
      return withStore<TRecord | undefined>('readonly', (store) => store.get(id));
    },

    async put(record) {
      await withStore<IDBValidKey>('readwrite', (store) => store.put(record));
    },

    async list(userId, workspaceId) {
      if (!userId.trim() || !workspaceId.trim()) {
        throw new Error('É necessário identificar o utilizador e o workspace para consultar a fila offline.');
      }
      const records = await withStore<TRecord[]>('readonly', (store) =>
        store.index('scope').getAll(IDBKeyRange.only([userId, workspaceId])),
      );
      return (records ?? []).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },

    async remove(id) {
      await withStore<undefined>('readwrite', (store) => store.delete(id));
    },

    async removeScoped(userId, workspaceId, ids) {
      if (!userId.trim() || !workspaceId.trim()) {
        throw new Error('É necessário identificar o utilizador e o workspace para descartar operações offline.');
      }
      if (!Array.isArray(ids) || ids.length === 0) return;
      const confirmedIds = new Set(ids);
      const database = await openDatabase();
      try {
        await deleteIndexedDbRecordsByIndexRange(
          database,
          storeName,
          'scope',
          IDBKeyRange.only([userId, workspaceId]),
          (value) => confirmedIds.has((value as TRecord).id),
        );
      } finally {
        database.close();
      }
    },
  };
}
