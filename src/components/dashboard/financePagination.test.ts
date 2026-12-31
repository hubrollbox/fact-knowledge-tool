import { describe, expect, it, vi } from 'vitest';
import { fetchAllPages } from './financePagination';

describe('fetchAllPages', () => {
  it('carrega todos os registos quando existem mais de 1.000, sem repetir intervalos', async () => {
    const source = Array.from({ length: 2050 }, (_, id) => ({ id }));
    const ranges: Array<[number, number]> = [];
    const fetchPage = vi.fn(async (from: number, to: number) => {
      ranges.push([from, to]);
      return { data: source.slice(from, to + 1), error: null };
    });

    const result = await fetchAllPages(fetchPage);

    expect(result).toHaveLength(2050);
    expect(result.map(row => row.id)).toEqual(source.map(row => row.id));
    expect(ranges).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it('devolve uma lista vazia quando a primeira página não contém registos', async () => {
    const fetchPage = vi.fn().mockResolvedValue({ data: [], error: null });

    await expect(fetchAllPages(fetchPage)).resolves.toEqual([]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('interrompe a paginação quando uma consulta falha', async () => {
    const fetchPage = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'Falha de consulta' },
    });

    await expect(fetchAllPages(fetchPage)).rejects.toThrow('Falha de consulta');
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('rejeita tamanhos de página inválidos', async () => {
    const fetchPage = vi.fn();

    await expect(fetchAllPages(fetchPage, 0)).rejects.toThrow('inteiro positivo');
    expect(fetchPage).not.toHaveBeenCalled();
  });
});
