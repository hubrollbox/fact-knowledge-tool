import { describe, expect, it } from 'vitest';
import { analyzeFleetFinancialCsv } from './analyzeFleetFinancialCsv';
import { parseFleetCsv } from './parseFleetCsv';

describe('analyzeFleetFinancialCsv', () => {
  it('recognises the illustrative Uber transaction columns without treating net payout as gross revenue', () => {
    const preview = parseFleetCsv('transaction_id,date_time,type,driver_or_user,fare_gross,service_fee,tips,payout_net,currency\nUB-1,2026-12-10 08:15:00,trip,Ana,14.50,-3.63,1.00,11.87,EUR');
    const result = analyzeFleetFinancialCsv(preview);
    expect(result.suggestedMapping).toEqual({
      external_reference: 0, transaction_date: 1, record_type: 2, person_or_item: 3,
      gross_amount: 4, commission_amount: 5, tips_amount: 6, net_payout: 7, currency: 8,
    });
  });

  it('recognises the illustrative Bolt period report columns', () => {
    const preview = parseFleetCsv('record_id,period_start,period_end,driver_or_item,gross_amount,commission,bonuses,net_payout,currency\nBL-1,2026-12-07,2026-12-13,Ana,420.00,-105.00,25.00,340.00,EUR');
    const result = analyzeFleetFinancialCsv(preview);
    expect(result.suggestedMapping).toEqual({
      external_reference: 0, period_start: 1, period_end: 2, person_or_item: 3,
      gross_amount: 4, commission_amount: 5, bonuses_amount: 6, net_payout: 7, currency: 8,
    });
  });

  it('keeps unknown columns visible for manual mapping and does not infer a provider', () => {
    const preview = parseFleetCsv('id,custom_metric,net_payout\n1,abc,12.00');
    const result = analyzeFleetFinancialCsv(preview);
    expect(result.unmappedHeaders).toEqual(['custom_metric']);
    expect(result.suggestedMapping.net_payout).toBe(2);
  });

  it('detects repeated rows and preserves malformed row numbers', () => {
    const preview = parseFleetCsv('id,amount\nA,10\nA,10\nB');
    const result = analyzeFleetFinancialCsv(preview);
    expect(result.duplicateRows).toEqual([3]);
    expect(result.malformedRows).toEqual([4]);
  });

  it('suggests provisional partner driver and earnings aliases from illustrative exports', () => {
    const preview = parseFleetCsv('Partner Driver Identifier;Gross Earnings;Platform Fee;Tip Amount;Incentive Amount;Net Payout;Currency\\nDRV-1;420,00;-105,00;10,00;25,00;350,00;EUR');
    const result = analyzeFleetFinancialCsv(preview);
    expect(result.suggestedMapping).toEqual({
      person_or_item: 0, gross_amount: 1, commission_amount: 2,
      tips_amount: 3, bonuses_amount: 4, net_payout: 5, currency: 6,
    });
  });
});
