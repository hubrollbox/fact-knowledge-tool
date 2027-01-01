import { describe, expect, it, vi } from 'vitest';
import { fetchAllPages } from './fetchAllPages';

describe('fetchAllPages', () => {
  it('loads every page in order until the final partial page', async () => {
    const fetchPage = vi.fn(async (from: number, to: number) => ({
      data: from === 0 ? [{ id: 1 }, { id: 2 }] : from === 2 ? [{ id: 3 }] : [],
      error: null,
    }));

    await expect(fetchAllPages(fetchPage, 2)).resolves.toEqual([
      { id: 1 }, { id: 2 }, { id: 3 },
    ]);
    expect(fetchPage.mock.calls).toEqual([[0, 1], [2, 3]]);
  });

  it('requests an empty page when the result count is an exact page multiple', async () => {
    const fetchPage = vi.fn(async (from: number) => ({
      data: from === 0 ? [1, 2] : [],
      error: null,
    }));

    await expect(fetchAllPages(fetchPage, 2)).resolves.toEqual([1, 2]);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('propagates page errors instead of returning an incomplete history', async () => {
    const failure = new Error('page failed');
    const fetchPage = vi.fn(async () => ({ data: null, error: failure }));

    await expect(fetchAllPages(fetchPage, 10)).rejects.toBe(failure);
  });

  it('rejects invalid page sizes', async () => {
    const fetchPage = vi.fn(async () => ({ data: [], error: null }));

    await expect(fetchAllPages(fetchPage, 0)).rejects.toThrow('inteiro positivo');
    await expect(fetchAllPages(fetchPage, 1.5)).rejects.toThrow('inteiro positivo');
    expect(fetchPage).not.toHaveBeenCalled();
  });
});
