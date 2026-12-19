import { describe, expect, it } from 'vitest';
import { getModuloPublico, getModuloPublicoPath, getModuloPublicoSlug, modulosPublicos } from './catalogoPublico';

describe('public module catalogue', () => {
  it('contains exactly the seven commercial modules in the approved order', () => {
    expect(modulosPublicos.map((modulo) => modulo.slug)).toEqual([
      'obras',
      'inspect',
      'perito',
      'juridico',
      'canil',
      'compliance',
      'fleet',
    ]);
  });

  it('does not expose the internal Dev module in the catalogue or detail resolver', () => {
    expect(modulosPublicos.some((modulo) => modulo.slug === 'dev')).toBe(false);
    expect(getModuloPublico('dev')).toBeUndefined();
  });

  it('resolves detail pages for public modules', () => {
    expect(getModuloPublico('obras')?.nome).toBe('FKT Obras');
    expect(getModuloPublico('compliance')?.nome).toBe('FKT Conformidade');
  });

  it('uses vet as the canonical public slug while preserving the internal canil identifier', () => {
    expect(getModuloPublicoSlug('canil')).toBe('vet');
    expect(getModuloPublicoPath('canil')).toBe('/modulos/vet');
    expect(getModuloPublico('vet')?.slug).toBe('canil');
    expect(getModuloPublico('canil')?.slug).toBe('canil');
  });
});
