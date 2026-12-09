/**
 * Core registry for module-owned offline lifecycle adapters.
 *
 * The Core coordinates account/workspace lifecycle without knowing a module's
 * IndexedDB database, stores, entities or payload schema. Each domain registers
 * only its pending-operation count and read-cache cleanup.
 */
export interface OfflineDomainLifecycleAdapter {
  domain: string;
  countPendingForUser(userId: string): Promise<number>;
  clearReadCachesForUser(userId: string): Promise<void>;
}

const adapters = new Map<string, OfflineDomainLifecycleAdapter>();

export function registerOfflineDomainLifecycleAdapter(
  adapter: OfflineDomainLifecycleAdapter,
): () => void {
  if (!adapter.domain.trim()) {
    throw new Error('O adaptador offline tem de identificar o domínio.');
  }

  adapters.set(adapter.domain, adapter);
  return () => {
    if (adapters.get(adapter.domain) === adapter) {
      adapters.delete(adapter.domain);
    }
  };
}

/** Counts pending work across every registered domain for one identity. */
export async function countPendingOfflineOperationsForUser(userId: string): Promise<number> {
  if (!userId.trim()) throw new Error('É necessário identificar o utilizador para consultar operações offline.');
  const counts = await Promise.all(
    [...adapters.values()].map((adapter) => adapter.countPendingForUser(userId)),
  );
  return counts.reduce((total, count) => total + count, 0);
}

/**
 * Clears read caches only. Domain adapters must never remove pending operations
 * here; those require explicit synchronization or user-authorized discard.
 */
export async function clearOfflineReadCachesForUser(userId: string): Promise<void> {
  if (!userId.trim()) throw new Error('É necessário identificar o utilizador para limpar caches offline.');
  await Promise.all(
    [...adapters.values()].map((adapter) => adapter.clearReadCachesForUser(userId)),
  );
}
