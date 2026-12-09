import { describe, expect, it, vi } from 'vitest';
import { deleteIndexedDbRecordsByIndexRange } from './indexedDbCursor';

describe('deleteIndexedDbRecordsByIndexRange', () => {
  it('deletes only matching records and resolves after transaction commit', async () => {
    const deleted: string[] = [];
    let cursor: IDBCursorWithValue | null = {
      value: { id: 'keep', scope: ['u1', 'w1'] },
      delete: vi.fn(),
      continue: vi.fn(),
    } as unknown as IDBCursorWithValue;
    const request = {
      get result() { return cursor; },
      error: null,
      onsuccess: null as (() => void) | null,
      onerror: null as (() => void) | null,
    } as unknown as IDBRequest<IDBCursorWithValue | null>;
    const cursorValue = cursor;
    vi.mocked(cursorValue!.delete).mockImplementation(() => {
      deleted.push('keep');
      return {} as IDBRequest<undefined>;
    });
    const index = { openCursor: vi.fn(() => request) };
    const store = { index: vi.fn(() => index) };
    const transaction = {
      objectStore: vi.fn(() => store),
      abort: vi.fn(),
      error: null,
      oncomplete: null as (() => void) | null,
      onerror: null as (() => void) | null,
      onabort: null as (() => void) | null,
    } as unknown as IDBTransaction;
    const database = { transaction: vi.fn(() => transaction) } as unknown as IDBDatabase;

    const result = deleteIndexedDbRecordsByIndexRange(
      database,
      'photos',
      'scope',
      {} as IDBKeyRange,
      (value) => (value as { id: string }).id === 'keep',
    );

    request.onsuccess?.(new Event('success'));
    cursor = null;
    request.onsuccess?.(new Event('success'));
    expect(deleted).toEqual(['keep']);
    expect(transaction.oncomplete).not.toBeNull();
    transaction.oncomplete?.(new Event('complete'));
    await expect(result).resolves.toBeUndefined();
    expect(database.transaction).toHaveBeenCalledWith('photos', 'readwrite');
  });

  it('rejects and aborts when opening the cursor throws', async () => {
    const abort = vi.fn();
    const transaction = {
      objectStore: vi.fn(() => ({ index: vi.fn(() => ({ openCursor: () => { throw new Error('cursor failed'); } })) })),
      abort,
      error: null,
    } as unknown as IDBTransaction;
    const database = { transaction: vi.fn(() => transaction) } as unknown as IDBDatabase;

    await expect(
      deleteIndexedDbRecordsByIndexRange(database, 'photos', 'scope', {} as IDBKeyRange),
    ).rejects.toThrow('cursor failed');
    expect(abort).toHaveBeenCalledOnce();
  });
});
