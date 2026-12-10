import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadOperationalCsv } from './exportOperationalCsv';

describe('downloadOperationalCsv', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(URL, 'createObjectURL');
    Reflect.deleteProperty(URL, 'revokeObjectURL');
    document.body.innerHTML = '';
  });

  it('creates a UTF-8 CSV download and revokes the object URL after the browser can consume it', () => {
    vi.useFakeTimers();
    const objectUrl = 'blob:inspect-export';
    const createObjectURL = vi.fn((_blob: Blob) => objectUrl);
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadOperationalCsv('monitorizacao', ['Data', 'Valor'], [['2026-12-10', 4]]);

    expect(createObjectURL).toHaveBeenCalledOnce();
    const blob = createObjectURL.mock.calls[0][0];
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('text/csv;charset=utf-8');
    expect(click).toHaveBeenCalledOnce();
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith(objectUrl);
    expect(document.querySelector('a[download]')).toBeNull();
  });

  it('preserves an existing CSV extension and removes the temporary link', () => {
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:inspect-export');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('higienizacao.csv');
      expect(this.href).toBe('blob:inspect-export');
      expect(document.body.contains(this)).toBe(true);
    });

    downloadOperationalCsv('higienizacao.csv', ['Tarefa'], [['Bancada']]);

    expect(click).toHaveBeenCalledOnce();
    expect(document.body.querySelector('a')).toBeNull();
  });
});
