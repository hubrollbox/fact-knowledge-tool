import { describe, expect, it } from 'vitest';
import { agruparAcoesCampo } from './worksCampoUtils';

describe('agruparAcoesCampo', () => {
  const acoes = [
    { id: 'late', prazo: '2026-12-08' },
    { id: 'today', prazo: '2026-12-09' },
    { id: 'soon', prazo: '2026-12-12' },
    { id: 'later', prazo: '2026-12-13' },
    { id: 'none', prazo: null },
  ];

  it('groups dates into overdue, next three days, later and no deadline', () => {
    const groups = agruparAcoesCampo(acoes, '2026-12-09');
    expect(groups.map((group) => group.key)).toEqual([
      'atrasadas', 'proximas', 'mais-tarde', 'sem-prazo',
    ]);
    expect(groups.map((group) => group.acoes.map((acao) => acao.id))).toEqual([
      ['late'], ['today', 'soon'], ['later'], ['none'],
    ]);
  });

  it('includes the third day boundary in the upcoming group', () => {
    const groups = agruparAcoesCampo([{ id: 'boundary', prazo: '2026-12-12' }], '2026-12-09');
    expect(groups[0]?.key).toBe('proximas');
  });

  it('keeps the input order within each group and omits empty groups', () => {
    const groups = agruparAcoesCampo([
      { id: 'first', prazo: '2026-12-10' },
      { id: 'second', prazo: '2026-12-09' },
    ], '2026-12-09');
    expect(groups).toHaveLength(1);
    expect(groups[0].acoes.map((acao) => acao.id)).toEqual(['first', 'second']);
  });

  it('rejects an invalid reference date', () => {
    expect(() => agruparAcoesCampo([], 'invalid-date')).toThrow('inválida');
  });
});
