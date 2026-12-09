import {
  countIndexedDbRecordsByIndexRange,
  deleteIndexedDbRecordsByIndexRanges,
} from './indexedDbScopedCursor';

export type OpenOfflineDatabase = () => Promise<IDBDatabase>;

function userScopeRange(userId: string): IDBKeyRange {
  // Core offline records use the compound [userId, workspaceId] scope index.
  return IDBKeyRange.bound([userId, ''], [userId, '\uffff']);
}

export function belongsToOfflineUser(value: unknown, userId: string): boolean {
  if (!value || typeof value !== 'object' || !('userId' in value)) return false;
  return (value as { userId?: unknown }).userId === userId;
}

/**
 * Counts one user's pending records across all workspaces in a scoped store.
 * The database and store names remain adapter-owned; Core owns the scope rule.
 */
export async function countUserScopedOfflineRecords(
  openDatabase: OpenOfflineDatabase,
  storeName: string,
  userId: string,
  indexName = 'scope',
): Promise<number> {
  if (!userId.trim()) throw new Error('É necessário identificar o utilizador para consultar operações offline.');

  const database = await openDatabase();
  try {
    if (!database.objectStoreNames.contains(storeName)) return 0;
    return await countIndexedDbRecordsByIndexRange(
      database,
      storeName,
      indexName,
      userScopeRange(userId),
      (value) => belongsToOfflineUser(value, userId),
    );
  } finally {
    database.close();
  }
}

/**
 * Clears only read caches for one user, across all workspaces, in one
 * transaction. Pending operations must never be passed as cache stores.
 */
export async function clearUserScopedOfflineCaches(
  openDatabase: OpenOfflineDatabase,
  storeNames: string[],
  userId: string,
  indexName = 'scope',
): Promise<void> {
  if (!userId.trim()) throw new Error('É necessário identificar o utilizador para limpar a cache offline.');

  const database = await openDatabase();
  try {
    const stores = storeNames.filter((name) => database.objectStoreNames.contains(name));
    if (stores.length === 0) return;

    await deleteIndexedDbRecordsByIndexRanges(
      database,
      stores.map((storeName) => ({
        storeName,
        indexName,
        range: userScopeRange(userId),
        shouldDelete: (value) => belongsToOfflineUser(value, userId),
      })),
    );
  } finally {
    database.close();
  }
}
