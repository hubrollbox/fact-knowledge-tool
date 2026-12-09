/**
 * Runs one object-store request and resolves only after its transaction commits.
 * The caller owns database opening, schema, keys and domain-level authorization.
 */
export function runIndexedDbStoreRequest<T>(
  database: IDBDatabase,
  storeName: string,
  mode: IDBTransactionMode,
  createRequest: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let transaction: IDBTransaction;

    try {
      transaction = database.transaction(storeName, mode);
    } catch (error) {
      reject(error);
      return;
    }

    let request: IDBRequest<T>;
    try {
      request = createRequest(transaction.objectStore(storeName));
    } catch (error) {
      transaction.abort();
      reject(error);
      return;
    }

    let settled = false;
    const rejectOnce = (error: unknown) => {
      if (settled) return;
      settled = true;
      reject(error instanceof Error ? error : new Error('Falha na transação IndexedDB.'));
    };

    request.onerror = () => rejectOnce(
      request.error ?? new Error('Falha no pedido IndexedDB.'),
    );
    transaction.oncomplete = () => {
      if (settled) return;
      settled = true;
      resolve(request.result);
    };
    transaction.onerror = () => rejectOnce(
      transaction.error ?? new Error('Falha na transação IndexedDB.'),
    );
    transaction.onabort = () => rejectOnce(
      transaction.error ?? new Error('Transação IndexedDB cancelada.'),
    );
  });
}
