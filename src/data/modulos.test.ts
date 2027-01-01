import { describe, expect, it } from 'vitest';
import { getModulo, modulos } from './modulos';

describe('public module catalogue', () => {
  it('keeps FKT Obras in preparation until its pilot gate is met', () => {
    const works = getModulo('obras');

    expect(works).toBeDefined();
    expect(works?.publicStatus).toBe('preparing');
  });

  it('keeps FKT Jurídico non-public while allowing controlled workspace testing', () => {
    const lex = getModulo('juridico');

    expect(lex).toBeDefined();
    expect(lex?.publicStatus).toBe('information');
    expect(lex?.rotaPrincipal).toBe('/juridico');
  });

  it('presents FKT Inspeção as planned and not activatable', () => {
    const inspect = getModulo('inspect');

    expect(inspect).toBeDefined();
    expect(inspect?.nome).toBe('FKT Inspeção');
    expect(inspect?.availability).toBe('info');
    expect(inspect?.activationStatus).toBe('disabled');
    expect(inspect?.rotaPrincipal).toBeUndefined();
  });

  it('presents FKT Conformidade as preparation scope and not activatable', () => {
    const compliance = getModulo('compliance');

    expect(compliance).toBeDefined();
    expect(compliance?.nome).toBe('FKT Conformidade');
    expect(compliance?.availability).toBe('info');
    expect(compliance?.activationStatus).toBe('disabled');
    expect(compliance?.rotaPrincipal).toBeUndefined();
    expect(compliance?.faq?.some((item) => item.q === 'O FKT Conformidade garante conformidade com o RGPD?')).toBe(true);
  });

  it('keeps Fleet operationally implemented but gated by Global Admin activation', () => {
    const fleet = getModulo('fleet');
    expect(fleet?.publicStatus).toBe('available');
    expect(fleet?.availability).toBe('admin');
    expect(fleet?.activationStatus).toBe('enabled');
  });

  it('does not classify the available Fleet module as a controlled pilot', () => {
    const requestableModules = modulos
      .filter((modulo) =>
        modulo.publicStatus === 'controlled-pilot' &&
        modulo.slug !== 'juridico' &&
        modulo.availability === 'request' &&
        modulo.activationStatus === 'enabled'
      )
      .map((modulo) => modulo.slug);

    expect(requestableModules).toEqual([]);
  });

  it('keeps every public module slug unique', () => {
    const slugs = modulos.map((modulo) => modulo.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});
