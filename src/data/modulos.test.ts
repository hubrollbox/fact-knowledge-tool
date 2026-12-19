import { describe, expect, it } from 'vitest';
import { getModulo, modulos } from './modulos';

describe('public module catalogue', () => {
  it('presents FKT Obras as an autonomous module with its own activation request', () => {
    const works = getModulo('obras');

    expect(works).toBeDefined();
    expect(works?.availability).toBe('request');
    expect(works?.activationStatus).toBe('enabled');
  });

  it('presents FKT Jurídico as eligible for workspace activation requests', () => {
    const lex = getModulo('juridico');

    expect(lex).toBeDefined();
    expect(lex?.availability).toBe('request');
    expect(lex?.activationStatus).toBe('enabled');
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

  it('does not mark preparation modules as available for activation', () => {
    const availableModules = modulos
      .filter((modulo) => modulo.activationStatus === 'enabled')
      .map((modulo) => modulo.slug);

    expect(availableModules).toEqual(['obras', 'juridico', 'fleet']);
  });

  it('keeps every public module slug unique', () => {
    const slugs = modulos.map((modulo) => modulo.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});
