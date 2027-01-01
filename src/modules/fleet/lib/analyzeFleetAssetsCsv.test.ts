import { describe, expect, it } from 'vitest';
import { analyzeFleetAssetsCsv } from './analyzeFleetAssetsCsv';
import { parseFleetCsv } from './parseFleetCsv';

describe('analyzeFleetAssetsCsv', () => {
  it('maps Portuguese and English asset headers independently of activity reports', () => {
    const preview = parseFleetCsv('Designação;Matrícula;Marca;Modelo;Ano;VIN;Número de série;Combustível;Unidade do contador\nCarrinha 1;AA-00-AA;Ford;Transit;2022;VF1AAAAA;SERIE-01;Gasóleo;km');
    expect(analyzeFleetAssetsCsv(preview).suggestedMapping).toEqual({
      display_name: 0,
      registration_number: 1,
      make: 2,
      model: 3,
      manufacture_year: 4,
      vin: 5,
      serial_number: 6,
      energy_source: 7,
      counter_unit: 8,
    });
  });

  it('maps the English counter unit header', () => {
    const preview = parseFleetCsv('Asset name;Counter unit\nGenerator;hours');
    expect(analyzeFleetAssetsCsv(preview).suggestedMapping).toEqual({
      display_name: 0,
      counter_unit: 1,
    });
  });

  it('identifies repeated complete rows and excludes malformed rows', () => {
    const preview = parseFleetCsv('Nome,Matrícula\nCarrinha,AA-00-AA\nCarrinha,AA-00-AA\nIncompleta');
    const result = analyzeFleetAssetsCsv(preview);
    expect(result.duplicateRows).toEqual([3]);
    expect(result.validRows).toEqual([2]);
  });

  it('does not map activity-only columns as asset identity', () => {
    const preview = parseFleetCsv('Data,Valor,Motorista\n2026-12-01,10,Ana');
    expect(analyzeFleetAssetsCsv(preview).suggestedMapping).toEqual({});
  });
});
