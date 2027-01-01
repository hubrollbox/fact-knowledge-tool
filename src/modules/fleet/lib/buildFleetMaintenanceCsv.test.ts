import { describe, expect, it } from 'vitest';
import { buildFleetMaintenanceCsv } from './buildFleetMaintenanceCsv';

describe('buildFleetMaintenanceCsv', () => {
  it('exports the correct counter unit per asset for kilometres and operating hours', () => {
    const csv = buildFleetMaintenanceCsv(
      [
        { asset_id: 'vehicle-1', title: 'Revisão', due_date: null, due_odometer: 120000, status: 'planned', completed_at: null, notes: null },
        { asset_id: 'machine-1', title: 'Manutenção', due_date: null, due_odometer: 4500, status: 'planned', completed_at: null, notes: null },
      ],
      new Map([
        ['vehicle-1', { display_name: 'Viatura', counter_unit: 'km' }],
        ['machine-1', { display_name: 'Gerador', counter_unit: 'h' }],
      ]),
      new Map([
        ['vehicle-1', 118500],
        ['machine-1', 4300],
      ]),
    );

    expect(csv).toContain('"Leitura prevista do contador";"Última leitura registada";"Unidade do contador"');
    expect(csv).toContain('"120000";"118500";"km"');
    expect(csv).toContain('"4500";"4300";"h"');
  });

  it('marks a missing counter unit instead of implying a unit', () => {
    const csv = buildFleetMaintenanceCsv(
      [{ asset_id: 'asset-1', title: 'Inspecção', due_date: null, due_odometer: 10, status: 'planned', completed_at: null, notes: null }],
      new Map([['asset-1', { display_name: 'Activo', counter_unit: null }]]),
      new Map(),
    );

    expect(csv).toContain('"10";"";"Não definida"');
  });

  it('escapes CSV cells and prevents spreadsheet formula injection', () => {
    const csv = buildFleetMaintenanceCsv(
      [{ asset_id: 'asset-1', title: '=1+1', due_date: null, due_odometer: null, status: 'planned', completed_at: null, notes: 'nota; "teste"' }],
      new Map([['asset-1', { display_name: 'Activo', counter_unit: 'km' }]]),
      new Map(),
    );

    expect(csv).toContain('"\'=1+1"');
    expect(csv).toContain('"nota; ""teste"""');
    expect(csv).toContain('\r\n');
  });
});
