import { afterEach, describe, expect, it, vi } from 'vitest';
import { openIndexedDatabase } from './indexedDb';

describe('openIndexedDatabase', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fails clearly when IndexedDB is unavailable', async () => {
    vi.stubGlobal('indexedDB', undefined);

    await expect(openIndexedDatabase('fkt-test')).rejects.toThrow(
      'Este navegador não suporta armazenamento offline.',
    );
  });
});
