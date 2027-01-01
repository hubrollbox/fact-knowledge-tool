import { describe, expect, it } from 'vitest';
import { buildFleetAssetsCsv } from './buildFleetAssetsCsv';

describe('buildFleetAssetsCsv', () => {
  it('exports counter units alongside the technical asset identifiers', () => {
    const csv = buildFleetAssetsCsv([{
      display_name: 'Viatura 01',
      registration_number: 'AA-00-BB',
      internal_reference: 'FROTA-001',
      asset_type: 'vehicle',
      make: 'Marca',
      model: 'Modelo',
      manufacture_year: 2022,
      vin: 'VF1AAAAA',
      serial_number: 'SERIE-01',
      energy_source: 'Gasóleo',
      counter_unit: 'km',
      status: 'active',
      assigned_people: ['Ana Silva'],
    }]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"Unidade do contador"');
    expect(csv).toContain('"Gasóleo";"km";"active"');
    expect(csv).toContain('"Viatura 01";"AA-00-BB";"FROTA-001";"vehicle"');
    expect(csv).toContain('"Ana Silva"');
  });

  it('escapes quotes and neutralises spreadsheet formulas', () => {
    const csv = buildFleetAssetsCsv([{
      display_name: '=HYPERLINK("https://example.com")',
      registration_number: null,
      internal_reference: null,
      asset_type: 'vehicle',
      make: null,
      model: null,
      manufacture_year: null,
      vin: null,
      serial_number: null,
      energy_source: null,
      counter_unit: null,
      status: 'active',
      assigned_people: [],
    }]);
    expect(csv).toContain('"\'=HYPERLINK(""https://example.com"")"');
  });

  it('returns headers when the workspace has no assets', () => {
    expect(buildFleetAssetsCsv([]).split('\r\n')).toHaveLength(1);
  });
});
