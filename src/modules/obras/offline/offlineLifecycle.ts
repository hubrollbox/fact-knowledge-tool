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
  if (typeof indexedDB === 'undefined') {
    throw new Error('Este navegador não permite confirmar os dados offline.');
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Não foi possível abrir o armazenamento offline.'));
    request.onblocked = () => reject(new Error('O armazenamento offline está ocupado noutra janela.'));
  });
}

export async function contarOperacoesPendentesDoUtilizador(userId: string): Promise<number> {
  if (!userId.trim()) throw new Error('É necessário identificar o utilizador para consultar a fila offline.');

  const db = await openOfflineDatabase();
  try {
    if (!db.objectStoreNames.contains('operations')) return 0;

    return await new Promise<number>((resolve, reject) => {
      const transaction = db.transaction('operations', 'readonly');
      const request = transaction.objectStore('operations').openCursor();
      let count = 0;

      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (pertenceAoUtilizadorOffline(cursor.value, userId)) count += 1;
        cursor.continue();
      };
      request.onerror = () => {
        transaction.abort();
        reject(request.error ?? new Error('Não foi possível consultar a fila offline.'));
      };
      transaction.oncomplete = () => resolve(count);
      transaction.onerror = () => reject(transaction.error ?? new Error('Não foi possível consultar a fila offline.'));
      transaction.onabort = () => reject(transaction.error ?? new Error('A consulta da fila offline foi cancelada.'));
    });
  } finally {
    db.close();
  }
}

/**
 * Removes only read caches for one user. The operations store is deliberately
 * excluded because it may contain visits, occurrences or photos awaiting sync.
 */
export async function limparCacheOfflineDoUtilizador(userId: string): Promise<void> {
  if (!userId.trim()) throw new Error('É necessário identificar o utilizador para limpar a cache offline.');

  const db = await openOfflineDatabase();
  try {
    const stores = USER_SCOPED_CACHE_STORES.filter((name) => db.objectStoreNames.contains(name));
    if (stores.length === 0) return;

    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction([...stores], 'readwrite');

      for (const storeName of stores) {
        const request = transaction.objectStore(storeName).openCursor();

        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;

          if (pertenceAoUtilizadorOffline(cursor.value, userId)) cursor.delete();
          cursor.continue();
        };

        request.onerror = () => {
          transaction.abort();
          reject(request.error ?? new Error(`Não foi possível limpar a cache offline (${storeName}).`));
        };
      }

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('Não foi possível concluir a limpeza da cache offline.'));
      transaction.onabort = () => reject(transaction.error ?? new Error('A limpeza da cache offline foi cancelada.'));
    });
  } finally {
    db.close();
  }
}
