import type { FleetCsvPreview } from './parseFleetCsv';

export const fleetAssetImportFields = [
  'display_name',
  'registration_number',
  'internal_reference',
  'make',
  'model',
  'manufacture_year',
  'vin',
  'serial_number',
  'energy_source',
  'counter_unit',
] as const;

export type FleetAssetImportField = typeof fleetAssetImportFields[number];
export type FleetAssetCsvAnalysis = {
  suggestedMapping: Partial<Record<FleetAssetImportField, number>>;
  duplicateRows: number[];
  validRows: number[];
};

const aliases: Record<FleetAssetImportField, string[]> = {
  display_name: ['name', 'displayname', 'asset', 'assetname', 'designacao', 'nome', 'viatura', 'equipamento'],
  registration_number: ['registration', 'registrationnumber', 'plate', 'licenseplate', 'matricula', 'identificacao'],
  internal_reference: ['internalreference', 'reference', 'referencia', 'codigointerno'],
  make: ['make', 'brand', 'marca', 'fabricante'],
  model: ['model', 'modelo'],
  manufacture_year: ['year', 'manufactureyear', 'ano', 'anofabrico'],
  vin: ['vin', 'vehicleidentificationnumber', 'numerodeidentificacaodoveiculo'],
  serial_number: ['serialnumber', 'serial', 'numerodeserie', 'numeroserie'],
  energy_source: ['energysource', 'combustivel', 'combustivelenergia', 'fonteenergia', 'energia'],
  counter_unit: ['counterunit', 'unitdocontador', 'unidadedocontador', 'unidadedecontador', 'unidadecontador'],
};

function normalizeHeader(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('en')
    .replace(/[^a-z0-9]/g, '');
}

export function analyzeFleetAssetsCsv(preview: FleetCsvPreview): FleetAssetCsvAnalysis {
  const suggestedMapping: Partial<Record<FleetAssetImportField, number>> = {};
  preview.headers.forEach((header, index) => {
    const normalized = normalizeHeader(header);
    const field = fleetAssetImportFields.find(candidate =>
      suggestedMapping[candidate] === undefined && aliases[candidate].includes(normalized)
    );
    if (field) suggestedMapping[field] = index;
  });

  const seen = new Set<string>();
  const duplicateRows: number[] = [];
  const validRows: number[] = [];
  preview.rows.forEach((row, index) => {
    const line = index + 2;
    if (preview.malformedRows.includes(line) || !row.some(value => value.trim())) return;
    const key = row.map(value => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en')).join('\u001f');
    if (seen.has(key)) duplicateRows.push(line);
    else { seen.add(key); validRows.push(line); }
  });
  return { suggestedMapping, duplicateRows, validRows };
}
