/**
 * Deletes records matching an index range and resolves only after the
 * IndexedDB transaction commits. Database schema and scope selection remain
 * owned by the calling domain adapter.
 */
export function deleteIndexedDbRecordsByIndexRange(
  database: IDBDatabase,
  storeName: string,
  indexName: string,
  range: IDBKeyRange,
  shouldDelete: (value: unknown) => boolean = () => true,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let transaction: IDBTransaction;
    try {
      transaction = database.transaction(storeName, 'readwrite');
    } catch (error) {
      reject(error);
      return;
    }

    let settled = false;
    const rejectOnce = (error: unknown) => {
      if (settled) return;
      settled = true;
      reject(error instanceof Error ? error : new Error('Falha na limpeza IndexedDB.'));
    };

    let request: IDBRequest<IDBCursorWithValue | null>;
    try {
      request = transaction.objectStore(storeName).index(indexName).openCursor(range);
    } catch (error) {
      transaction.abort();
      rejectOnce(error);
      return;
    }

    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      try {
        if (shouldDelete(cursor.value)) cursor.delete();
        cursor.continue();
      } catch (error) {
        transaction.abort();
        rejectOnce(error);
      }
    };
    request.onerror = () => {
      transaction.abort();
      rejectOnce(request.error ?? new Error('Não foi possível percorrer os registos IndexedDB.'));
    };
    transaction.oncomplete = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    transaction.onerror = () => rejectOnce(
      transaction.error ?? new Error('Falha na transacção IndexedDB.'),
    );
    transaction.onabort = () => rejectOnce(
      transaction.error ?? new Error('Transacção IndexedDB cancelada.'),
    );
  });
}
