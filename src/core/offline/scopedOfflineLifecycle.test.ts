import { beforeEach, describe, expect, it, vi } from 'vitest';

const { records, countMock, deleteMock } = vi.hoisted(() => ({
  records: new Map<string, Record<string, unknown>>(),
  countMock: vi.fn(),
  deleteMock: vi.fn(),
}));

vi.mock('./indexedDbScopedCursor', () => ({
  countIndexedDbRecordsByIndexRange: countMock,
  deleteIndexedDbRecordsByIndexRanges: deleteMock,
}));

import {
  belongsToOfflineUser,
  clearUserScopedOfflineCaches,
  countUserScopedOfflineRecords,
} from './scopedOfflineLifecycle';

describe('scoped offline lifecycle', () => {
  const close = vi.fn();
  const existingStores = new Set(['operations', 'snapshots', 'photos']);
  const database = {
    objectStoreNames: { contains: (name: string) => existingStores.has(name) },
    close,
  } as unknown as IDBDatabase;
  const openDatabase = vi.fn(async () => database);

  beforeEach(() => {
    records.clear();
    close.mockClear();
    countMock.mockReset();
    deleteMock.mockReset();
    vi.stubGlobal('IDBKeyRange', {
      bound: (lower: [string, string], upper: [string, string]) => ({ lower, upper }),
    });
  });

  it('recognises only records explicitly scoped to the requested user', () => {
    expect(belongsToOfflineUser({ userId: 'user-1' }, 'user-1')).toBe(true);
    expect(belongsToOfflineUser({ userId: 'user-2' }, 'user-1')).toBe(false);
    expect(belongsToOfflineUser({ workspaceId: 'workspace-1' }, 'user-1')).toBe(false);
    expect(belongsToOfflineUser(null, 'user-1')).toBe(false);
  });

  it('counts pending operations across all workspaces for one user', async () => {
    records.set('a', { userId: 'user-1', workspaceId: 'workspace-1' });
    records.set('b', { userId: 'user-1', workspaceId: 'workspace-2' });
    records.set('c', { userId: 'user-2', workspaceId: 'workspace-1' });
    countMock.mockImplementation(async (_db, _store, _index, _range, predicate) =>
      [...records.values()].filter(predicate).length,
    );

    await expect(countUserScopedOfflineRecords(openDatabase, 'operations', 'user-1')).resolves.toBe(2);
    expect(countMock).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
  });

  it('clears only the selected user caches and never the pending operations store', async () => {
    records.set('snapshot-user', { storeName: 'snapshots', userId: 'user-1', workspaceId: 'workspace-1' });
    records.set('photo-user', { storeName: 'photos', userId: 'user-1', workspaceId: 'workspace-2' });
    records.set('snapshot-other', { storeName: 'snapshots', userId: 'user-2', workspaceId: 'workspace-1' });
    records.set('pending-operation', { storeName: 'operations', userId: 'user-1', workspaceId: 'workspace-1' });
    deleteMock.mockImplementation(async (_db, entries) => {
      for (const entry of entries) {
        for (const [id, value] of records) {
          if (value.storeName === entry.storeName && entry.shouldDelete(value)) records.delete(id);
        }
      }
    });

    await clearUserScopedOfflineCaches(openDatabase, ['snapshots', 'photos'], 'user-1');

    expect(deleteMock).toHaveBeenCalledOnce();
    expect([...records.keys()]).toEqual(['snapshot-other', 'pending-operation']);
    expect(close).toHaveBeenCalledOnce();
  });

  it('returns zero when the operation store does not exist', async () => {
    const databaseWithoutOperations = {
      objectStoreNames: { contains: () => false },
      close,
    } as unknown as IDBDatabase;

    await expect(countUserScopedOfflineRecords(async () => databaseWithoutOperations, 'operations', 'user-1')).resolves.toBe(0);
    expect(countMock).not.toHaveBeenCalled();
  });

  it('rejects empty user scopes before opening the database', async () => {
    openDatabase.mockClear();
    await expect(countUserScopedOfflineRecords(openDatabase, 'operations', '')).rejects.toThrow('identificar o utilizador');
    await expect(clearUserScopedOfflineCaches(openDatabase, ['snapshots'], ' ')).rejects.toThrow('identificar o utilizador');
    expect(openDatabase).not.toHaveBeenCalled();
  });
});
