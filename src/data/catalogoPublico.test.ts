import { describe, expect, it } from 'vitest';
import { getModuloPublico, modulosPublicos } from './catalogoPublico';

describe('public module catalogue', () => {
  it('contains exactly the six commercial modules in the approved order', () => {
    expect(modulosPublicos.map((modulo) => modulo.slug)).toEqual([
      'obras',
      'inspect',
      'perito',
      'juridico',
      'canil',
      'compliance',
    ]);
  });

  it('does not expose the internal Dev module in the catalogue or detail resolver', () => {
    expect(modulosPublicos.some((modulo) => modulo.slug === 'dev')).toBe(false);
    expect(getModuloPublico('dev')).toBeUndefined();
  });

  it('resolves detail pages for public modules', () => {
    expect(getModuloPublico('obras')?.nome).toBe('FKT Works');
    expect(getModuloPublico('compliance')?.nome).toBe('FKT Compliance');
  });
});
