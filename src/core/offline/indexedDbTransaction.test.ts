import { describe, expect, it, vi } from 'vitest';
import { runIndexedDbStoreRequest } from './indexedDbTransaction';

describe('runIndexedDbStoreRequest', () => {
  it('resolves only when the transaction commits', async () => {
    let complete: (() => void) | null = null;
    const request = { result: 'saved', error: null, onerror: null } as unknown as IDBRequest<string>;
    const transaction = {
      objectStore: vi.fn(() => ({} as IDBObjectStore)),
      set oncomplete(handler: (() => void) | null) { complete = handler; },
      set onerror(_handler: (() => void) | null) {},
      set onabort(_handler: (() => void) | null) {},
      error: null,
    } as unknown as IDBTransaction;
    const database = {
      transaction: vi.fn(() => transaction),
    } as unknown as IDBDatabase;

    const result = runIndexedDbStoreRequest(database, 'operations', 'readwrite', () => request);
    expect(complete).not.toBeNull();
    complete?.();

    await expect(result).resolves.toBe('saved');
    expect(database.transaction).toHaveBeenCalledWith('operations', 'readwrite');
  });

  it('rejects when creating the request throws and aborts the transaction', async () => {
    const abort = vi.fn();
    const transaction = {
      objectStore: vi.fn(() => ({} as IDBObjectStore)),
      abort,
    } as unknown as IDBTransaction;
    const database = {
      transaction: vi.fn(() => transaction),
    } as unknown as IDBDatabase;

    await expect(
      runIndexedDbStoreRequest(database, 'operations', 'readonly', () => {
        throw new Error('invalid request');
      }),
    ).rejects.toThrow('invalid request');
    expect(abort).toHaveBeenCalledOnce();
  });
});
