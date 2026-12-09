import { openIndexedDatabase } from '@/core/offline/indexedDb';
import {
  belongsToOfflineUser,
  clearUserScopedOfflineCaches,
  countUserScopedOfflineRecords,
} from '@/core/offline/scopedOfflineLifecycle';

/**
 * Works supplies its existing IndexedDB name and cache stores. Core owns the
 * user-scope rule and atomic cache cleanup; pending operations remain intact.
 */
const DB_NAME = 'fkt-works-offline';
const USER_SCOPED_CACHE_STORES = ['snapshots', 'photos'];

export const pertenceAoUtilizadorOffline = belongsToOfflineUser;

async function openOfflineDatabase(): Promise<IDBDatabase> {
  return openIndexedDatabase(DB_NAME);
}

export async function contarOperacoesPendentesDoUtilizador(userId: string): Promise<number> {
  return countUserScopedOfflineRecords(openOfflineDatabase, 'operations', userId);
}

export async function limparCacheOfflineDoUtilizador(userId: string): Promise<void> {
  await clearUserScopedOfflineCaches(openOfflineDatabase, USER_SCOPED_CACHE_STORES, userId);
}
