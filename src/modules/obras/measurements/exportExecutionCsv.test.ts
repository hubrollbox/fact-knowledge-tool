import { describe, expect, it } from 'vitest';
import { buildExecutionCsv } from './exportExecutionCsv';

describe('buildExecutionCsv', () => {
  it('uses semicolon delimiters and escapes quotes for Portuguese spreadsheets', () => {
    expect(buildExecutionCsv(
      ['Obra', 'Observações'],
      [['Porto', 'Execução "parcial"']],
    )).toBe('"Obra";"Observações"\\r\\n"Porto";"Execução ""parcial"""');
  });

  it('preserves empty and numeric cells', () => {
    expect(buildExecutionCsv(['Quantidade', 'Unidade', 'Nota'], [[2.5, 'm²', null]]))
      .toBe('"Quantidade";"Unidade";"Nota"\\r\\n"2.5";"m²";""');
  });

  it('neutralises formula-like user text', () => {
    expect(buildExecutionCsv(['Descrição'], [[' =HYPERLINK("https://example.com")']]))
      .toBe('"Descrição"\\r\\n"' =HYPERLINK(""https://example.com"")"');
  });
});
