/**
 * Counts records selected through an IndexedDB index range. The caller owns
 * the database schema, index and domain-level scope.
 */
export function countIndexedDbRecordsByIndexRange(
  database: IDBDatabase,
  storeName: string,
  indexName: string,
  range: IDBKeyRange,
  matches: (value: unknown) => boolean = () => true,
): Promise<number> {
  return new Promise((resolve, reject) => {
    let transaction: IDBTransaction;
    try {
      transaction = database.transaction(storeName, 'readonly');
    } catch (error) {
      reject(error);
      return;
    }

    let count = 0;
    let settled = false;
    const rejectOnce = (error: unknown) => {
      if (settled) return;
      settled = true;
      reject(error instanceof Error ? error : new Error('Falha na consulta IndexedDB.'));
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
        if (matches(cursor.value)) count += 1;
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
      resolve(count);
    };
    transaction.onerror = () => rejectOnce(
      transaction.error ?? new Error('Falha na transacção IndexedDB.'),
    );
    transaction.onabort = () => rejectOnce(
      transaction.error ?? new Error('Transacção IndexedDB cancelada.'),
    );
  });
}

export interface IndexedDbScopedCursorCleanup {
  storeName: string;
  indexName: string;
  range: IDBKeyRange;
  shouldDelete?: (value: unknown) => boolean;
}

/**
 * Deletes matching records from several stores in one readwrite transaction.
 * Resolves only after commit, preserving atomic cache cleanup across stores.
 */
export function deleteIndexedDbRecordsByIndexRanges(
  database: IDBDatabase,
  selections: IndexedDbScopedCursorCleanup[],
): Promise<void> {
  if (selections.length === 0) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const storeNames = [...new Set(selections.map(({ storeName }) => storeName))];
    let transaction: IDBTransaction;
    try {
      transaction = database.transaction(storeNames, 'readwrite');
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

    try {
      for (const selection of selections) {
        const request = transaction
          .objectStore(selection.storeName)
          .index(selection.indexName)
          .openCursor(selection.range);

        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          try {
            if (!selection.shouldDelete || selection.shouldDelete(cursor.value)) cursor.delete();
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
      }
    } catch (error) {
      transaction.abort();
      rejectOnce(error);
      return;
    }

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
