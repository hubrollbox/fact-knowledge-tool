import { describe, expect, it } from 'vitest';
import { parseDelimitedCsv } from './parseDelimitedCsv';

describe('parseDelimitedCsv', () => {
  it('preserves commas inside quoted fields in semicolon CSV', () => {
    expect(parseDelimitedCsv('\uFEFF"Tipo";"Designação";"Descrição"\r\n"Produto";"Tinta, branca";"Interior, lavável"')).toEqual([
      ['Tipo', 'Designação', 'Descrição'],
      ['Produto', 'Tinta, branca', 'Interior, lavável'],
    ]);
  });

  it('supports comma-delimited CSV and escaped quotes', () => {
    expect(parseDelimitedCsv('"Name","Description"\n"Kit","Tubo de ""PVC"", branco"')).toEqual([
      ['Name', 'Description'],
      ['Kit', 'Tubo de "PVC", branco'],
    ]);
  });

  it('preserves line breaks inside quoted fields', () => {
    expect(parseDelimitedCsv('A;B\r\n"linha 1\nlinha 2";valor')).toEqual([
      ['A', 'B'],
      ['linha 1\nlinha 2', 'valor'],
    ]);
  });

  it('rejects unclosed quoted fields', () => {
    expect(() => parseDelimitedCsv('A;B\n"valor;incompleto')).toThrow('O CSV contém uma aspa não fechada.');
  });
});
