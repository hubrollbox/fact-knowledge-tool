import { describe, expect, it } from 'vitest';
import { buildOperationalCsv } from './exportOperationalCsv';

describe('buildOperationalCsv', () => {
  it('exports semicolon-delimited UTF-8 compatible CSV and escapes quotes', () => {
    expect(buildOperationalCsv(
      ['Data', 'Observações'],
      [['2026-12-09', 'Leitura "fora" do intervalo']],
    )).toBe('"Data";"Observações"\r\n"2026-12-09";"Leitura ""fora"" do intervalo"');
  });

  it('preserves empty cells and numeric values', () => {
    expect(buildOperationalCsv(['Valor', 'Unidade', 'Nota'], [[2.5, '°C', null]])).toBe('"Valor";"Unidade";"Nota"\r\n"2.5";"°C";""');
  });
});
