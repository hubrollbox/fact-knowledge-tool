import { describe, expect, it } from 'vitest';
import { sumOutstandingByType } from '@/pages/gestao/financeCalculations';

describe('sumOutstandingByType', () => {
  const items = [
    { id: 'receivable-partial', item_type: 'receivable', amount: 100 },
    { id: 'receivable-open', item_type: 'receivable', amount: 25 },
    { id: 'receivable-settled', item_type: 'receivable', amount: 50 },
    { id: 'payable-partial', item_type: 'payable', amount: 80 },
  ];
  const allocations = [
    { item_id: 'receivable-partial', amount: 40 },
    { item_id: 'receivable-settled', amount: 50 },
    { item_id: 'payable-partial', amount: 30 },
  ];

  it('sums only the remaining receivables after partial and full settlements', () => {
    expect(sumOutstandingByType(items, allocations, 'receivable')).toBe(85);
  });

  it('sums only the remaining payables', () => {
    expect(sumOutstandingByType(items, allocations, 'payable')).toBe(50);
  });
});
