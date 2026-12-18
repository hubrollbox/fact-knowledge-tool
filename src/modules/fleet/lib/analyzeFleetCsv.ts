import type { FleetCsvPreview } from './parseFleetCsv';

export const fleetImportFields = [
  'external_reference',
  'occurred_at',
  'description',
  'amount',
  'currency',
  'registration_number',
  'person_name',
] as const;

export type FleetImportField = typeof fleetImportFields[number];
export type FleetCsvAnalysis = {
  suggestedMapping: Partial<Record<FleetImportField, number>>;
  duplicateRows: number[];
  emptyRows: number[];
  validRows: number[];
};

const aliases: Record<FleetImportField, string[]> = {
  external_reference: ['id', 'externalid', 'reference', 'referencia', 'tripid', 'rideid'],
  occurred_at: ['date', 'datetime', 'timestamp', 'data', 'datahora', 'occurredat'],
  description: ['description', 'descricao', 'trip', 'journey', 'viagem', 'service'],
  amount: ['amount', 'value', 'fare', 'earnings', 'total', 'valor', 'montante'],
  currency: ['currency', 'moeda'],
  registration_number: ['registration', 'plate', 'licenseplate', 'matricula', 'vehicle'],
  person_name: ['driver', 'drivername', 'name', 'motorista', 'condutor'],
};

function normalizeHeader(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('en')
    .replace(/[^a-z0-9]/g, '');
}

function normalizeRow(row: string[]): string {
  return row.map(value => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en')).join('\u001f');
}

export function analyzeFleetCsv(preview: FleetCsvPreview): FleetCsvAnalysis {
  const suggestedMapping: Partial<Record<FleetImportField, number>> = {};
  const usedColumns = new Set<number>();

  preview.headers.forEach((header, index) => {
    const normalized = normalizeHeader(header);
    const field = fleetImportFields.find(candidate =>
      suggestedMapping[candidate] === undefined && aliases[candidate].includes(normalized)
    );
    if (field && !usedColumns.has(index)) {
      suggestedMapping[field] = index;
      usedColumns.add(index);
    }
  });

  const seen = new Set<string>();
  const duplicateRows: number[] = [];
  const emptyRows: number[] = [];
  const validRows: number[] = [];

  preview.rows.forEach((row, index) => {
    const line = index + 2;
    if (preview.malformedRows.includes(line)) return;
    if (row.every(value => !value.trim())) {
      emptyRows.push(line);
      return;
    }
    const fingerprint = normalizeRow(row);
    if (seen.has(fingerprint)) duplicateRows.push(line);
    else {
      seen.add(fingerprint);
      validRows.push(line);
    }
  });

  return { suggestedMapping, duplicateRows, emptyRows, validRows };
}
