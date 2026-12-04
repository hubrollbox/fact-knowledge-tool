/**
 * Removes every Works offline record belonging to one user.
 *
 * The database is opened without an explicit version so this lifecycle helper
 * follows the version currently installed by offlineStore. It deliberately
 * scans each existing store rather than relying on a particular index version.
 */
const DB_NAME = 'fkt-works-offline';
const USER_SCOPED_STORES = ['operations', 'snapshots', 'photos'] as const;

export function pertenceAoUtilizadorOffline(value: unknown, userId: string): boolean {
  if (!value || typeof value !== 'object' || !('userId' in value)) return false;
  return (value as { userId?: unknown }).userId === userId;
}

export async function limparDadosOfflineDoUtilizador(userId: string): Promise<void> {
  if (!userId.trim()) throw new Error('É necessário identificar o utilizador para limpar os dados offline.');
  if (typeof indexedDB === 'undefined') {
    throw new Error('Este navegador não permite confirmar a limpeza do armazenamento offline.');
  }

  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Não foi possível abrir o armazenamento offline.'));
    request.onblocked = () => reject(new Error('O armazenamento offline está ocupado noutra janela.'));
  });

  try {
    const stores = USER_SCOPED_STORES.filter((name) => db.objectStoreNames.contains(name));
    if (stores.length === 0) return;

    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(stores, 'readwrite');

      for (const storeName of stores) {
        const request = transaction.objectStore(storeName).openCursor();

        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;

          if (pertenceAoUtilizadorOffline(cursor.value, userId)) {
            cursor.delete();
          }
          cursor.continue();
        };

        request.onerror = () => {
          transaction.abort();
          reject(request.error ?? new Error(`Não foi possível limpar o armazenamento offline (${storeName}).`));
        };
      }

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('Não foi possível concluir a limpeza dos dados offline.'));
      transaction.onabort = () => reject(transaction.error ?? new Error('A limpeza dos dados offline foi cancelada.'));
    });
  } finally {
    db.close();
  }
}
