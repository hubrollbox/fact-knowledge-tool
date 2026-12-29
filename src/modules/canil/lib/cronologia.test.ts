import { describe, expect, it } from 'vitest';
import { filtrarEventosCronologia, ordenarEventosCronologia, type EventoCronologia } from './cronologia';

const evento = (id: string, dataAcontecimento: string | null, dataRegisto: string | null = null, tipo: EventoCronologia['tipo'] = 'sanitario'): EventoCronologia => ({
  id, tipo, titulo: id, dataAcontecimento, dataRegisto, dataIndicada: null,
  detalhe: '', origem: 'Teste', destino: 'clinico',
});

describe('cronologia longitudinal do animal', () => {
  it('ordena pela data do acontecimento e deixa datas ausentes no fim', () => {
    const input = [evento('sem-data', null, '2026-01-01'), evento('antigo', '2024-01-01'), evento('recente', '2025-01-01')];
    expect(ordenarEventosCronologia(input).map((item) => item.id)).toEqual(['recente', 'antigo', 'sem-data']);
    expect(input.map((item) => item.id)).toEqual(['sem-data', 'antigo', 'recente']);
  });

  it('usa a data de registo apenas para ordenar entre eventos sem data de acontecimento', () => {
    const input = [evento('registo-antigo', null, '2025-01-01'), evento('registo-recente', null, '2026-01-01')];
    expect(ordenarEventosCronologia(input).map((item) => item.id)).toEqual(['registo-recente', 'registo-antigo']);
  });

  it('filtra por tipo e intervalo da data do acontecimento', () => {
    const input = [evento('dentro', '2025-05-10'), evento('fora', '2024-05-10'), evento('sem-data', null), evento('ninhada', '2025-05-11', null, 'ninhada')];
    expect(filtrarEventosCronologia(input, 'sanitario', '2025-01-01', '2025-12-31').map((item) => item.id)).toEqual(['dentro']);
  });

  it('não apresenta eventos sem data quando existe filtro temporal', () => {
    expect(filtrarEventosCronologia([evento('sem-data', null)], 'todos', '2025-01-01', '').map((item) => item.id)).toEqual([]);
  });
});
