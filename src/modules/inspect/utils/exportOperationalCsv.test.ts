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
  it('serializes undefined, zero and false without losing their meaning', () => {
    expect(buildOperationalCsv(['Vazio', 'Zero', 'Estado'], [[undefined, 0, false]]))
      .toBe('"Vazio";"Zero";"Estado"\r\n"";"0";"false"');
  });

  it('keeps line breaks inside a quoted field', () => {
    expect(buildOperationalCsv(['Observações'], [['Primeira linha\nSegunda linha']]))
      .toBe('"Observações"\r\n"Primeira linha\nSegunda linha"');
  });

  it('returns a valid header-only CSV when there are no records', () => {
    expect(buildOperationalCsv(['Data', 'Resultado'], []))
      .toBe('"Data";"Resultado"');
  });

  it('uses CRLF between records', () => {
    expect(buildOperationalCsv(['Valor'], [[1], [2]]))
      .toBe('"Valor"\r\n"1"\r\n"2"');
  });

  it('neutralizes spreadsheet formulas in untrusted text without changing numeric values', () => {
    expect(buildOperationalCsv(
      ['Observações', 'Valor', 'Outra nota'],
      [['=1+1', -2, '  @SUM(A1:A2)']],
    )).toBe('"Observações";"Valor";"Outra nota"\\r\\n"\'=1+1";"-2";"\'  @SUM(A1:A2)"');
  });

});
