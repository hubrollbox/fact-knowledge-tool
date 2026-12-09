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

    request.onupgradeneeded = () => {
      if (onUpgrade) onUpgrade(request.result);
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(
      request.error ?? new Error('Não foi possível abrir o armazenamento offline.'),
    );
    request.onblocked = () => reject(
      new Error('O armazenamento offline está ocupado noutra janela.'),
    );
  });
}
