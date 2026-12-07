import { describe, expect, it } from 'vitest';
import { accumulatedMeasurements, accumulatedExecutions, hasActivePeriodDuplicate, isQuantitative, lineProgress, quantityPayload, validatePeriod, workflowPermissions } from './calculations';
import { contractLine, measurement, measurementLine, execution, executionLine } from './fixtures.test-utils';

describe('Works #139 quantity rules', () => {
  it('allows a replacement after rejection or cancellation but blocks active duplicates', () => {
    const active = measurement({ id: 'active' });
    const rejected = measurement({ id: 'rejected', estado: 'rejeitada' });
    const cancelled = measurement({ id: 'cancelled', estado: 'cancelada' });
    expect(hasActivePeriodDuplicate([active], 'version-1', active.periodo_inicio, active.periodo_fim)).toBe(true);
    expect(hasActivePeriodDuplicate([rejected], 'version-1', rejected.periodo_inicio, rejected.periodo_fim)).toBe(false);
    expect(hasActivePeriodDuplicate([cancelled], 'version-1', cancelled.periodo_inicio, cancelled.periodo_fim)).toBe(false);
    expect(hasActivePeriodDuplicate([active], 'version-1', active.periodo_inicio, active.periodo_fim, 'active')).toBe(false);
    expect(hasActivePeriodDuplicate([active], 'version-1', active.periodo_inicio, active.periodo_fim, 'another-id')).toBe(true);
    expect(hasActivePeriodDuplicate([active], 'version-2', active.periodo_inicio, active.periodo_fim)).toBe(false);
  });
  it('excludes global allowances from physical quantities', () => {
    expect(isQuantitative(contractLine({ tipo_linha: 'verba_global', quantidade: null, unidade: null }))).toBe(false);
    expect(() => quantityPayload([contractLine({ tipo_linha: 'verba_global' })], { 'line-1': '2' })).toThrow();
  });
  it('counts only approved measurements from the same version', () => {
    const headers = [measurement(), measurement({ id: 'draft', estado: 'rascunho' }), measurement({ id: 'rejected', estado: 'rejeitada' }), measurement({ id: 'other', versao_contratual_id: 'version-2' })];
    const lines = headers.map(h => measurementLine({ medicao_id: h.id }));
    expect(accumulatedMeasurements(headers, lines, 'version-1').get('line-1')).toBe(30);
  });
  it('previous quantities exclude the current auto and overlapping periods', () => {
    const headers = [measurement(), measurement({ id: 'current', periodo_inicio: '2026-12-01', periodo_fim: '2026-12-31' }), measurement({ id: 'overlap', periodo_inicio: '2026-11-20', periodo_fim: '2026-12-10' })];
    expect(accumulatedMeasurements(headers, headers.map(h => measurementLine({ medicao_id: h.id })), 'version-1', '2026-12-01', 'current').get('line-1')).toBe(30);
  });
  it('keeps confirmed execution separate from approved measurement', () => {
    const headers = [execution(), execution({ id: 'reported', estado: 'submetida' }), execution({ id: 'other', versao_contratual_id: 'version-2' })];
    expect(accumulatedExecutions(headers, headers.map(h => executionLine({ execucao_id: h.id })), 'version-1').get('line-1')).toBe(40);
    expect(lineProgress(contractLine(), 30, 40).executionGap).toBe(10);
  });
  it('preserves overrun above 100% and signed deviation', () => {
    expect(lineProgress(contractLine(), 120)).toMatchObject({ percentage: 120, deviation: 20, remaining: -20 });
  });
  it('uses approved discounted net basis, not raw price or gross VAT', () => {
    expect(lineProgress(contractLine(), 30).indicativeNet).toBe(300);
  });
  it('accepts Portuguese decimals without injecting empty lines', () => {
    expect(quantityPayload([contractLine(), contractLine({ id: 'blank' })], { 'line-1': '2,125' })).toEqual([{ linha_orcamento_id: 'line-1', quantidade: 2.125 }]);
  });
  it('rejects zero, negative, invalid and overly precise quantities', () => {
    for (const value of ['0', '-1', 'abc', 'Infinity', '1.00001']) expect(() => quantityPayload([contractLine()], { 'line-1': value })).toThrow();
    expect(() => quantityPayload([contractLine()], {})).toThrow();
  });
  it('requires a date within an ordered period', () => {
    expect(() => validatePeriod('2026-12-01', '2026-12-31', '2026-12-03')).not.toThrow();
    expect(() => validatePeriod('2026-12-31', '2026-12-01', '2026-12-03')).toThrow();
    expect(() => validatePeriod('2026-12-01', '2026-12-31', '2027-01-01')).toThrow();
  });
});
describe('Works #139 Core workflow permissions', () => {
  it('allows only a workspace writer to create records', () => {
    expect(workflowPermissions(true, false, 'author').create).toBe(true);
    expect(workflowPermissions(false, false, 'viewer').create).toBe(false);
  });

  it('allows only the author to submit their own draft', () => {
    expect(workflowPermissions(true, false, 'author', 'rascunho', 'author').submit).toBe(true);
    expect(workflowPermissions(true, false, 'other', 'rascunho', 'author').submit).toBe(false);
    expect(workflowPermissions(true, false, 'author', 'submetida', 'author').submit).toBe(false);
  });

  it('requires workspace write permission and explicit approver assignment to decide', () => {
    expect(workflowPermissions(true, true, 'approver', 'submetida', 'author').decide).toBe(true);
    expect(workflowPermissions(true, false, 'member', 'submetida', 'author').decide).toBe(false);
    expect(workflowPermissions(false, true, 'approver', 'submetida', 'author').decide).toBe(false);
    expect(workflowPermissions(true, true, 'approver', 'rascunho', 'author').decide).toBe(false);
  });

  it('keeps viewers read-only', () => {
    expect(workflowPermissions(false, false, 'viewer', 'rascunho', 'viewer')).toEqual({
      create: false,
      submit: false,
      decide: false,
    });
  });
});
