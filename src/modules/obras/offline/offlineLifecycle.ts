import { openIndexedDatabase } from '@/core/offline/indexedDb';
import {
  belongsToOfflineUser,
  clearUserScopedOfflineCaches,
  countUserScopedOfflineRecords,
} from '@/core/offline/scopedOfflineLifecycle';
import type { OfflineDomainLifecycleAdapter } from '@/core/offline/offlineLifecycleRegistry';

/**
 * Works supplies its existing IndexedDB name and cache stores. Core owns the
 * user-scope rule and invokes this adapter alongside other module adapters.
 * Pending operations are counted but never removed by cache cleanup.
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

export const worksOfflineLifecycleAdapter: OfflineDomainLifecycleAdapter = {
  domain: 'works',
  countPendingForUser: contarOperacoesPendentesDoUtilizador,
  clearReadCachesForUser: limparCacheOfflineDoUtilizador,
};
