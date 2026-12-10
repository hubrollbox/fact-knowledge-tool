import { describe, expect, it, vi } from 'vitest';
import {
  countIndexedDbRecordsByIndexRange,
  deleteIndexedDbRecordsByIndexRanges,
} from './indexedDbScopedCursor';

describe('IndexedDB scoped cursor helpers', () => {
  it('counts only records matching the indexed range and predicate', async () => {
    const values = [{ userId: 'u1' }, { userId: 'u2' }, { userId: 'u1' }];
    let position = 0;
    let cursor: IDBCursorWithValue | null = {
      get value() { return values[position]; },
      continue: vi.fn(() => { position += 1; cursor = position < values.length ? cursor : null; }),
    } as unknown as IDBCursorWithValue;
    const request = {
      get result() { return cursor; },
      error: null,
      onsuccess: null as ((event: Event) => void) | null,
      onerror: null as ((event: Event) => void) | null,
    } as unknown as IDBRequest<IDBCursorWithValue | null>;
    const index = { openCursor: vi.fn(() => request) };
    const transaction = {
      objectStore: vi.fn(() => ({ index: vi.fn(() => index) })),
      abort: vi.fn(),
      error: null,
      oncomplete: null as ((event: Event) => void) | null,
      onerror: null,
      onabort: null,
    } as unknown as IDBTransaction;
    const database = { transaction: vi.fn(() => transaction) } as unknown as IDBDatabase;

    const result = countIndexedDbRecordsByIndexRange(
      database, 'operations', 'scope', {} as IDBKeyRange,
      (value) => (value as { userId: string }).userId === 'u1',
    );
    request.onsuccess?.(new Event('success'));
    request.onsuccess?.(new Event('success'));
    request.onsuccess?.(new Event('success'));
    transaction.oncomplete?.(new Event('complete'));

    await expect(result).resolves.toBe(2);
    expect(database.transaction).toHaveBeenCalledWith('operations', 'readonly');
  });

  it('deletes multiple cache stores in one transaction', async () => {
    const deleted: string[] = [];
    const requests: Array<IDBRequest<IDBCursorWithValue | null>> = [];
    const transaction = {
      objectStore: vi.fn((storeName: string) => ({
        index: vi.fn(() => ({
          openCursor: vi.fn(() => {
            const cursor = {
              value: { id: storeName },
              delete: vi.fn(() => { deleted.push(storeName); }),
              continue: vi.fn(),
            } as unknown as IDBCursorWithValue;
            const request = {
              result: cursor,
              error: null,
              onsuccess: null,
              onerror: null,
            } as unknown as IDBRequest<IDBCursorWithValue | null>;
            requests.push(request);
            return request;
          }),
        })),
      })),
      abort: vi.fn(),
      error: null,
      oncomplete: null as ((event: Event) => void) | null,
      onerror: null,
      onabort: null,
    } as unknown as IDBTransaction;
    const database = { transaction: vi.fn(() => transaction) } as unknown as IDBDatabase;

    const result = deleteIndexedDbRecordsByIndexRanges(database, [
      { storeName: 'snapshots', indexName: 'scope', range: {} as IDBKeyRange },
      { storeName: 'photos', indexName: 'scope', range: {} as IDBKeyRange },
    ]);
    requests.forEach((request) => request.onsuccess?.(new Event('success')));
    transaction.oncomplete?.(new Event('complete'));

    await expect(result).resolves.toBeUndefined();
    expect(database.transaction).toHaveBeenCalledWith(['snapshots', 'photos'], 'readwrite');
    expect(deleted).toEqual(['snapshots', 'photos']);
  });

  it('rejects a cursor read failure and aborts the transaction', async () => {
    const failure = new Error('cursor read failed');
    const request = {
      result: null,
      error: failure,
      onsuccess: null as ((event: Event) => void) | null,
      onerror: null as ((event: Event) => void) | null,
    } as unknown as IDBRequest<IDBCursorWithValue | null>;
    const transaction = {
      objectStore: vi.fn(() => ({ index: vi.fn(() => ({ openCursor: vi.fn(() => request) })) })),
      abort: vi.fn(),
      error: null,
      oncomplete: null,
      onerror: null,
      onabort: null,
    } as unknown as IDBTransaction;
    const database = { transaction: vi.fn(() => transaction) } as unknown as IDBDatabase;

    const result = countIndexedDbRecordsByIndexRange(database, 'operations', 'scope', {} as IDBKeyRange);
    request.onerror?.(new Event('error'));

    await expect(result).rejects.toThrow('cursor read failed');
    expect(transaction.abort).toHaveBeenCalledOnce();
  });

  it('rejects a cache cleanup when opening its transaction fails', async () => {
    const failure = new Error('database is closing');
    const database = {
      transaction: vi.fn(() => { throw failure; }),
    } as unknown as IDBDatabase;

    await expect(deleteIndexedDbRecordsByIndexRanges(database, [
      { storeName: 'snapshots', indexName: 'scope', range: {} as IDBKeyRange },
    ])).rejects.toThrow('database is closing');
  });

  it('aborts cache cleanup when a cursor predicate throws', async () => {
    const failure = new Error('invalid cached record');
    const request = {
      result: {
        value: { id: 'snapshot-1' },
        delete: vi.fn(),
        continue: vi.fn(),
      },
      error: null,
      onsuccess: null as ((event: Event) => void) | null,
      onerror: null as ((event: Event) => void) | null,
    } as unknown as IDBRequest<IDBCursorWithValue | null>;
    const transaction = {
      objectStore: vi.fn(() => ({ index: vi.fn(() => ({ openCursor: vi.fn(() => request) })) })),
      abort: vi.fn(),
      error: null,
      oncomplete: null,
      onerror: null,
      onabort: null,
    } as unknown as IDBTransaction;
    const database = { transaction: vi.fn(() => transaction) } as unknown as IDBDatabase;

    const result = deleteIndexedDbRecordsByIndexRanges(database, [
      {
        storeName: 'snapshots',
        indexName: 'scope',
        range: {} as IDBKeyRange,
        shouldDelete: () => { throw failure; },
      },
    ]);
    request.onsuccess?.(new Event('success'));

    await expect(result).rejects.toThrow('invalid cached record');
    expect(transaction.abort).toHaveBeenCalledOnce();
    expect(request.result.delete).not.toHaveBeenCalled();
  });

});