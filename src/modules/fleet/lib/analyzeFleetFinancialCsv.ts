import type { FleetCsvPreview } from './parseFleetCsv';

export const fleetFinancialImportFields = [
  'external_reference','transaction_date','period_start','period_end','record_type',
  'person_or_item','gross_amount','commission_amount','tips_amount','bonuses_amount',
  'adjustment_amount','net_payout','currency',
] as const;

export type FleetFinancialImportField = typeof fleetFinancialImportFields[number];
export type FleetFinancialCsvAnalysis = {
  suggestedMapping: Partial<Record<FleetFinancialImportField, number>>;
  unmappedHeaders: string[];
  duplicateRows: number[];
  malformedRows: number[];
};

const aliases: Record<FleetFinancialImportField, string[]> = {
  external_reference: ['id','transactionid','recordid','externalid','reference','referencia'],
  transaction_date: ['date','datetime','timestamp','datatempo','datahora','transactiondate','occurredat'],
  period_start: ['periodstart','startdate','datainicio','inicio_periodo'],
  period_end: ['periodend','enddate','datafim','fim_periodo'],
  record_type: ['type','transactiontype','recordtype','tipo','tipodetransacao'],
  person_or_item: ['driver','drivername','driveroruser','driveroritem','user','motorista','condutor','item','partnerdriveridentifier','driveridentifier','driveruuid'],
  gross_amount: ['faregross','grossamount','gross','grossfare','grossearnings','earningsgross','valorbruto','totalbruto'],
  commission_amount: ['servicefee','commission','commissionamount','fee','platformfee','comissao','taxadeservico'],
  tips_amount: ['tips','tip','tipamount','gorjetas','gratificacoes'],
  bonuses_amount: ['bonuses','bonus','incentives','bonusamount','incentiveamount','premios'],
  adjustment_amount: ['adjustment','adjustments','ajuste','ajustamento','correction'],
  net_payout: ['payoutnet','netpayout','netpayoutamount','netamount','net','liquidopagar','valorliquido'],
  currency: ['currency','moeda','curr'],
};

function normalizeHeader(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('en')
    .replace(/[^a-z0-9]/g, '');
}

export function analyzeFleetFinancialCsv(preview: FleetCsvPreview): FleetFinancialCsvAnalysis {
  const suggestedMapping: Partial<Record<FleetFinancialImportField, number>> = {};
  const usedColumns = new Set<number>();
  const unmappedHeaders: string[] = [];

  preview.headers.forEach((header, index) => {
    const normalized = normalizeHeader(header);
    const field = fleetFinancialImportFields.find(candidate =>
      suggestedMapping[candidate] === undefined && aliases[candidate].includes(normalized)
    );
    if (field && !usedColumns.has(index)) {
      suggestedMapping[field] = index;
      usedColumns.add(index);
    } else {
      unmappedHeaders.push(header);
    }
  });

  const seen = new Set<string>();
  const duplicateRows: number[] = [];
  preview.rows.forEach((row, index) => {
    const line = index + 2;
    if (preview.malformedRows.includes(line)) return;
    const fingerprint = row.map(value => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en')).join('\u001f');
    if (seen.has(fingerprint)) duplicateRows.push(line);
    else seen.add(fingerprint);
  });

  return { suggestedMapping, unmappedHeaders, duplicateRows, malformedRows: preview.malformedRows };
}
