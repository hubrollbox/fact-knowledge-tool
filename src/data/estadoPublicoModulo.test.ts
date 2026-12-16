import { describe, expect, it } from 'vitest';
import { getEstadoPublicoModulo } from './estadoPublicoModulo';
import { modulos } from './modulos';

describe('public module maturity', () => {
  it('communicates the four explicit public states', () => {
    expect(getEstadoPublicoModulo({ publicStatus: 'controlled-pilot' }).etiqueta).toBe('PILOTO CONTROLADO');
    expect(getEstadoPublicoModulo({ publicStatus: 'available' }).etiqueta).toBe('DISPONÍVEL');
    expect(getEstadoPublicoModulo({ publicStatus: 'preparing' }).etiqueta).toBe('EM PREPARAÇÃO');
    expect(getEstadoPublicoModulo({ publicStatus: 'information' }).etiqueta).toBe('INFORMAÇÃO');
  });

  it('keeps public maturity independent from technical activation and access mode', () => {
    expect(getEstadoPublicoModulo({ publicStatus: 'controlled-pilot' }).descricao).toContain('activação');
    expect(getEstadoPublicoModulo({ publicStatus: 'available' }).tom).toBe('disponivel');
    expect(getEstadoPublicoModulo({ publicStatus: 'preparing' }).tom).toBe('preparacao');
  });

  it('marks Lex as a controlled invitation-only pilot, not general access', () => {
    expect(getEstadoPublicoModulo({ availability: 'request', activationStatus: 'enabled', pilotControlled: true })).toMatchObject({
      etiqueta: 'PILOTO CONTROLADO POR CONVITE',
      tom: 'informativo',
    });
    expect(getEstadoPublicoModulo({ availability: 'request', activationStatus: 'enabled', pilotControlled: true }).descricao).toContain('Não concede acesso geral');
  });

  it('marks Works and Lex as controlled pilots, not generally available products', () => {
    expect(modulos.find(({ slug }) => slug === 'obras')?.publicStatus).toBe('controlled-pilot');
    expect(modulos.find(({ slug }) => slug === 'juridico')?.publicStatus).toBe('controlled-pilot');
  });

  it('defines an explicit public maturity state for every module', () => {
    for (const modulo of modulos) {
      expect(modulo.publicStatus).toBeDefined();
      expect(getEstadoPublicoModulo(modulo).etiqueta).toBeTruthy();
    }
  });
});
