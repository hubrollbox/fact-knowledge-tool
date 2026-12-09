export type IndexedDbUpgrade = (database: IDBDatabase) => void;

/**
 * Opens an IndexedDB database without imposing module-specific schema.
 * The caller owns the database name, version and object-store definitions.
 */
export function openIndexedDatabase(
  databaseName: string,
  version?: number,
  onUpgrade?: IndexedDbUpgrade,
): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('Este navegador não suporta armazenamento offline.'));
  }

  return new Promise((resolve, reject) => {
    const request = version === undefined
      ? indexedDB.open(databaseName)
      : indexedDB.open(databaseName, version);
    let settled = false;

    request.onupgradeneeded = () => {
      // A blocked request may later continue after the caller has already
      // received a rejection. Do not apply a schema upgrade in that case.
      if (settled) {
        request.transaction?.abort();
        return;
      }
      if (onUpgrade) onUpgrade(request.result);
    };
    request.onsuccess = () => {
      if (settled) {
        // IndexedDB requests can succeed after onblocked has fired.
        // Close the late connection so it cannot leak or block future upgrades.
        request.result.close();
        return;
      }
      settled = true;
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => {
      if (settled) return;
      settled = true;
      reject(request.error ?? new Error('Não foi possível abrir o armazenamento offline.'));
    };
    request.onblocked = () => {
      if (settled) return;
      settled = true;
      reject(new Error('O armazenamento offline está ocupado noutra janela.'));
    };
  });
}
