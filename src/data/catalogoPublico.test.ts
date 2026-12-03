import { describe, expect, it } from 'vitest';
import { modulosPublicos } from './catalogoPublico';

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

  it('does not expose the internal Dev module', () => {
    expect(modulosPublicos.some((modulo) => modulo.slug === 'dev')).toBe(false);
  });
});
