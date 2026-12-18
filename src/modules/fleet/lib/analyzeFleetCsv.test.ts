import { describe, expect, it } from 'vitest';
import { analyzeFleetCsv } from './analyzeFleetCsv';
import { parseFleetCsv } from './parseFleetCsv';

describe('analyzeFleetCsv', () => {
  it('suggests canonical mappings from Portuguese and English headers', () => {
    const preview = parseFleetCsv('Referência;Data/Hora;Valor;Matrícula;Motorista\nA1;2026-12-01;12,50;AA-00-AA;Ana');
    const result = analyzeFleetCsv(preview);
    expect(result.suggestedMapping).toEqual({
      external_reference: 0,
      occurred_at: 1,
      amount: 2,
      registration_number: 3,
      person_name: 4,
    });
  });

  it('detects exact duplicate records without treating different values as duplicates', () => {
    const preview = parseFleetCsv('id,amount\nA1,12.50\nA1,12.50\nA1,13.50');
    const result = analyzeFleetCsv(preview);
    expect(result.duplicateRows).toEqual([3]);
    expect(result.validRows).toEqual([2, 4]);
  });

  it('normalizes whitespace and case when comparing duplicate records', () => {
    const preview = parseFleetCsv('id,name\nA1,Ana Silva\na1, ana   silva ');
    expect(analyzeFleetCsv(preview).duplicateRows).toEqual([3]);
  });

  it('does not suggest the same source column for multiple fields', () => {
    const preview = parseFleetCsv('name\nAna');
    const result = analyzeFleetCsv(preview);
    expect(result.suggestedMapping).toEqual({ description: 0 });
  });
});
