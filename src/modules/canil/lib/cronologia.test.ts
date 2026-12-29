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

  it('ordena eventos planeados pela data prevista sem os tratar como acontecimentos', () => {
    const input = [
      { ...evento('entrada-julho', null, '2025-01-01'), dataIndicada: '2025-07-01' },
      { ...evento('entrada-junho', null, '2025-02-01'), dataIndicada: '2025-06-01' },
      evento('sem-data', null, '2026-01-01'),
    ];

    expect(ordenarEventosCronologia(input).map((item) => item.id)).toEqual([
      'entrada-julho',
      'entrada-junho',
      'sem-data',
    ]);
    expect(ordenarEventosCronologia(input)[0].dataAcontecimento).toBeNull();
  });

  it('usa a data de registo apenas para ordenar entre eventos sem data de acontecimento', () => {
    const input = [evento('registo-antigo', null, '2025-01-01'), evento('registo-recente', null, '2026-01-01')];
    expect(ordenarEventosCronologia(input).map((item) => item.id)).toEqual(['registo-recente', 'registo-antigo']);
  });

  it('ordena alterações do mesmo dia pelo instante do registo', () => {
    const maisAntigo = { ...evento('alteracao-antiga', '2025-03-10'), dataRegisto: '2025-03-10T09:00:00Z' };
    const maisRecente = { ...evento('alteracao-recente', '2025-03-10'), dataRegisto: '2025-03-10T15:00:00Z' };

    expect(ordenarEventosCronologia([maisAntigo, maisRecente]).map((item) => item.id)).toEqual([
      'alteracao-recente',
      'alteracao-antiga',
    ]);
  });

  it('remove referências duplicadas sem alterar a lista original', () => {
    const original = evento('clinico-1', '2025-03-10');
    const repetido = { ...original, titulo: 'Cópia duplicada' };
    const input = [original, repetido, evento('clinico-2', '2025-03-11')];

    const resultado = ordenarEventosCronologia(input);

    expect(resultado.map((item) => item.id)).toEqual(['clinico-2', 'clinico-1']);
    expect(resultado.filter((item) => item.id === 'clinico-1')).toHaveLength(1);
    expect(resultado.find((item) => item.id === 'clinico-1')?.titulo).toBe('clinico-1');
    expect(input).toHaveLength(3);
  });

  it('filtra por tipo e intervalo da data do acontecimento', () => {
    const input = [evento('dentro', '2025-05-10'), evento('fora', '2024-05-10'), evento('sem-data', null), evento('ninhada', '2025-05-11', null, 'ninhada')];
    expect(filtrarEventosCronologia(input, 'sanitario', '2025-01-01', '2025-12-31').map((item) => item.id)).toEqual(['dentro']);
  });

  it('usa a data prevista no filtro temporal quando não existe data de acontecimento', () => {
    const planeado = { ...evento('entrada-prevista', null), dataIndicada: '2025-06-15' };
    const foraDoPeriodo = { ...evento('saida-prevista', null), dataIndicada: '2025-07-15' };

    expect(filtrarEventosCronologia(
      [planeado, foraDoPeriodo],
      'todos',
      '2025-06-01',
      '2025-06-30',
    ).map((item) => item.id)).toEqual(['entrada-prevista']);
  });

  it('não apresenta eventos sem data quando existe filtro temporal', () => {
    expect(filtrarEventosCronologia([evento('sem-data', null)], 'todos', '2025-01-01', '').map((item) => item.id)).toEqual([]);
  });
});
