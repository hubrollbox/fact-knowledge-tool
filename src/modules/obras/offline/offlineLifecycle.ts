import { openIndexedDatabase } from '@/core/offline/indexedDb';
import {
  countIndexedDbRecordsByIndexRange,
  deleteIndexedDbRecordsByIndexRanges,
} from '@/core/offline/indexedDbScopedCursor';

/**
 * Counts user-scoped pending Works operations before an explicit logout.
 * Pending operations are work, not cache: they must never be removed by a
 * session lifecycle cleanup.
 */
const DB_NAME = 'fkt-works-offline';
const USER_SCOPED_CACHE_STORES = ['snapshots', 'photos'] as const;

export function pertenceAoUtilizadorOffline(value: unknown, userId: string): boolean {
  if (!value || typeof value !== 'object' || !('userId' in value)) return false;
  return (value as { userId?: unknown }).userId === userId;
}

async function openOfflineDatabase(): Promise<IDBDatabase> {
  return openIndexedDatabase(DB_NAME);
}

function userScopeRange(userId: string): IDBKeyRange {
  // The existing compound scope index is [userId, workspaceId].
  return IDBKeyRange.bound([userId, ''], [userId, '\\uffff']);
}

export async function contarOperacoesPendentesDoUtilizador(userId: string): Promise<number> {
  if (!userId.trim()) throw new Error('É necessário identificar o utilizador para consultar a fila offline.');

  const db = await openOfflineDatabase();
  try {
    if (!db.objectStoreNames.contains('operations')) return 0;

    return await countIndexedDbRecordsByIndexRange(
      db,
      'operations',
      'scope',
      userScopeRange(userId),
      (value) => pertenceAoUtilizadorOffline(value, userId),
    );
  } finally {
    db.close();
  }
}

/**
 * Removes only read caches for one user. The operations store is deliberately
 * excluded because it may contain visits, occurrences or photos awaiting sync.
 * Both cache stores are cleaned in one transaction to avoid partial cleanup.
 */
export async function limparCacheOfflineDoUtilizador(userId: string): Promise<void> {
  if (!userId.trim()) throw new Error('É necessário identificar o utilizador para limpar a cache offline.');

  const db = await openOfflineDatabase();
  try {
    const stores = USER_SCOPED_CACHE_STORES.filter((name) => db.objectStoreNames.contains(name));
    if (stores.length === 0) return;

    await deleteIndexedDbRecordsByIndexRanges(
      db,
      stores.map((storeName) => ({
        storeName,
        indexName: 'scope',
        range: userScopeRange(userId),
        shouldDelete: (value) => pertenceAoUtilizadorOffline(value, userId),
      })),
    );
  } finally {
    db.close();
  }
}
