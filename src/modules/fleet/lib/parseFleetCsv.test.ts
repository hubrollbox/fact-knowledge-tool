import { describe, expect, it } from 'vitest';
import { parseFleetCsv } from './parseFleetCsv';

describe('parseFleetCsv', () => {
  it('detects semicolon-separated files and removes a UTF-8 BOM', () => {
    const result = parseFleetCsv('\uFEFFData;Motorista;Valor\r\n2026-12-01;Ana;12,50');
    expect(result.delimiter).toBe(';');
    expect(result.headers).toEqual(['Data', 'Motorista', 'Valor']);
    expect(result.rows).toEqual([['2026-12-01', 'Ana', '12,50']]);
  });

  it('detects a semicolon delimiter after leading blank lines', () => {
    const result = parseFleetCsv('\n\r\nData;Motorista;Valor\r\n2026-12-01;Ana;12,50');
    expect(result.delimiter).toBe(';');
    expect(result.headers).toEqual(['Data', 'Motorista', 'Valor']);
    expect(result.rows).toEqual([['2026-12-01', 'Ana', '12,50']]);
  });

  it('preserves delimiters and line breaks inside quoted fields', () => {
    const result = parseFleetCsv('id,description\n1,"first, line\nsecond line"');
    expect(result.rows[0]).toEqual(['1', 'first, line\nsecond line']);
  });

  it('unescapes doubled quotes', () => {
    const result = parseFleetCsv('id,note\n1,"Driver said ""ready"""');
    expect(result.rows[0][1]).toBe('Driver said "ready"');
  });

  it('reports rows with a different number of columns', () => {
    const result = parseFleetCsv('id,name,amount\n1,Ana,12\n2,Bruno');
    expect(result.malformedRows).toEqual([3]);
  });

  it('marks a row with an unterminated quoted field as malformed', () => {
    const result = parseFleetCsv('id,name\n1,"unfinished');
    expect(result.rows).toEqual([['1', 'unfinished']]);
    expect(result.malformedRows).toContain(2);
  });

  it('reports physical source lines after blank lines', () => {
    const result = parseFleetCsv('id,name\n\n1,Ana,extra');
    expect(result.malformedRows).toEqual([3]);
  });

  it('reports the starting physical line of an unterminated multiline field', () => {
    const result = parseFleetCsv('id,name\r\n\r\n1,"unfinished\r\ncontinued');
    expect(result.malformedRows).toContain(3);
  });

  it('limits the preview without dropping parsed rows', () => {
    const result = parseFleetCsv('id\n1\n2\n3', 2);
    expect(result.totalRows).toBe(3);
    expect(result.previewRows).toEqual([['1'], ['2']]);
  });
});
