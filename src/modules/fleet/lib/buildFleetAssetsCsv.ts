export type FleetAssetExportRow = {
  display_name: string;
  registration_number: string | null;
  internal_reference: string | null;
  asset_type: string;
  make: string | null;
  model: string | null;
  manufacture_year: number | null;
  vin: string | null;
  serial_number: string | null;
  energy_source: string | null;
  counter_unit: string | null;
  status: string;
  assigned_people: string[];
};

function safeCsvCell(value: string | number | null): string {
  let text = value === null ? '' : String(value);
  // Prevent spreadsheet formula execution when opening exported user-controlled values.
  if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export function buildFleetAssetsCsv(rows: FleetAssetExportRow[]): string {
  const headers = ['Activo', 'Matrícula / identificação', 'Referência interna', 'Tipo', 'Marca', 'Modelo', 'Ano', 'VIN', 'Número de série', 'Fonte de energia', 'Unidade do contador', 'Estado', 'Pessoas afectas'];
  const records = rows.map(row => [
    row.display_name,
    row.registration_number,
    row.internal_reference,
    row.asset_type,
    row.make,
    row.model,
    row.manufacture_year,
    row.vin,
    row.serial_number,
    row.energy_source,
    row.counter_unit,
    row.status,
    row.assigned_people.join(' | '),
  ]);
  return '\uFEFF' + [headers, ...records].map(record => record.map(safeCsvCell).join(';')).join('\r\n');
}
