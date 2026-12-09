import { beforeEach, describe, expect, it, vi } from 'vitest';

const { records } = vi.hoisted(() => ({ records: new Map<string, Record<string, unknown>>() }));

vi.mock('./indexedDbTransaction', () => ({
  runIndexedDbStoreRequest: async (
    _database: IDBDatabase,
    _storeName: string,
    _mode: IDBTransactionMode,
    createRequest: (store: IDBObjectStore) => IDBRequest<unknown>,
  ) => {
    const store = {
      get: (id: string) => ({ result: records.get(id) }),
      put: (record: Record<string, unknown>) => {
        records.set(String(record.id), record);
        return { result: record.id };
      },
      delete: (id: string) => {
        records.delete(id);
        return { result: undefined };
      },
      index: () => ({
        getAll: (range: { key: [string, string] }) => ({
          result: [...records.values()].filter((record) =>
            record.userId === range.key[0] && record.workspaceId === range.key[1],
          ),
        }),
      }),
    } as unknown as IDBObjectStore;
    return createRequest(store).result;
  },
}));

vi.mock('./indexedDbCursor', () => ({
  deleteIndexedDbRecordsByIndexRange: async (
    _database: IDBDatabase,
    _storeName: string,
    _indexName: string,
    range: { key: [string, string] },
    shouldDelete: (value: unknown) => boolean,
  ) => {
    for (const [id, record] of records) {
      if (
        record.userId === range.key[0] &&
        record.workspaceId === range.key[1] &&
        shouldDelete(record)
      ) records.delete(id);
    }
  },
}));

import { createScopedOfflineQueueStore, type ScopedOfflineQueueRecord } from './scopedOfflineQueueStore';

type TestRecord = ScopedOfflineQueueRecord & { payload: string };

const record = (id: string, userId: string, workspaceId: string, createdAt: string): TestRecord => ({
  id, userId, workspaceId, createdAt, payload: id,
});

describe('createScopedOfflineQueueStore', () => {
  const close = vi.fn();
  const openDatabase = vi.fn(async () => ({ close } as unknown as IDBDatabase));

  beforeEach(() => {
    records.clear();
    close.mockClear();
    vi.stubGlobal('IDBKeyRange', {
      only: (key: [string, string]) => ({ key }),
    });
  });

  it('stores and retrieves opaque domain records', async () => {
    const queue = createScopedOfflineQueueStore<TestRecord>(openDatabase, 'operations');
    const pending = record('op-1', 'user-1', 'workspace-1', '2026-12-09T10:00:00Z');

    await queue.put(pending);

    await expect(queue.get('op-1')).resolves.toEqual(pending);
    expect(close).toHaveBeenCalled();
  });

  it('lists only the requested user/workspace scope in creation order', async () => {
    const queue = createScopedOfflineQueueStore<TestRecord>(openDatabase, 'operations');
    const later = record('op-2', 'user-1', 'workspace-1', '2026-12-09T11:00:00Z');
    const earlier = record('op-1', 'user-1', 'workspace-1', '2026-12-09T09:00:00Z');
    const otherUser = record('op-3', 'user-2', 'workspace-1', '2026-12-09T08:00:00Z');
    const otherWorkspace = record('op-4', 'user-1', 'workspace-2', '2026-12-09T07:00:00Z');
    await Promise.all([queue.put(later), queue.put(earlier), queue.put(otherUser), queue.put(otherWorkspace)]);

    await expect(queue.list('user-1', 'workspace-1')).resolves.toEqual([earlier, later]);
  });

  it('removes only confirmed IDs within the requested scope', async () => {
    const queue = createScopedOfflineQueueStore<TestRecord>(openDatabase, 'operations');
    await Promise.all([
      queue.put(record('keep-1', 'user-1', 'workspace-1', '2026-12-09T09:00:00Z')),
      queue.put(record('remove-1', 'user-1', 'workspace-1', '2026-12-09T10:00:00Z')),
      queue.put(record('other-scope', 'user-2', 'workspace-1', '2026-12-09T10:00:00Z')),
    ]);

    await queue.removeScoped('user-1', 'workspace-1', ['remove-1']);

    await expect(queue.list('user-1', 'workspace-1')).resolves.toHaveLength(1);
    await expect(queue.get('other-scope')).resolves.toBeDefined();
  });

  it('rejects scoped reads and discards without explicit scope', async () => {
    const queue = createScopedOfflineQueueStore<TestRecord>(openDatabase, 'operations');

    await expect(queue.list('', 'workspace-1')).rejects.toThrow('identificar o utilizador');
    await expect(queue.removeScoped('user-1', '', ['op-1'])).rejects.toThrow('identificar o utilizador');
  });

  it('does not open the database for an empty discard request', async () => {
    const queue = createScopedOfflineQueueStore<TestRecord>(openDatabase, 'operations');
    openDatabase.mockClear();

    await queue.removeScoped('user-1', 'workspace-1', []);

    expect(openDatabase).not.toHaveBeenCalled();
  });
});
