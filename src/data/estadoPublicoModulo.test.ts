import { describe, expect, it } from 'vitest';
import { getEstadoPublicoModulo } from './estadoPublicoModulo';
import { modulos } from './modulos';

describe('public module availability', () => {
  it('maps invitation-only module access to a request for information', () => {
    expect(getEstadoPublicoModulo({ availability: 'invite', activationStatus: 'enabled' })).toMatchObject({
      etiqueta: 'PEDIDO DE INFORMAÇÃO',
      tom: 'informativo',
    });
  });

  it('marks Lex as a controlled invitation-only pilot, not general access', () => {
    expect(getEstadoPublicoModulo({ availability: 'request', activationStatus: 'enabled', pilotControlled: true })).toMatchObject({
      etiqueta: 'PILOTO CONTROLADO POR CONVITE',
      tom: 'informativo',
    });
    expect(getEstadoPublicoModulo({ availability: 'request', activationStatus: 'enabled', pilotControlled: true }).descricao).toContain('Não concede acesso geral');
  });

  it('identifies disabled access without presenting the module as unavailable preparation work', () => {
    expect(getEstadoPublicoModulo({ availability: 'open', activationStatus: 'disabled' })).toMatchObject({
      etiqueta: 'INFORMAÇÃO DO MÓDULO',
      tom: 'informativo',
    });
  });

  it('never describes a module as Core registration', () => {
    for (const modulo of modulos) {
      expect(getEstadoPublicoModulo(modulo).etiqueta).not.toContain('REGISTO DO CORE');
    }
  });

  it('distinguishes module activation requests, waiting lists and public information', () => {
    expect(getEstadoPublicoModulo({ availability: 'request', activationStatus: 'enabled' })).toMatchObject({
      etiqueta: 'PEDIDO DE ACTIVAÇÃO',
      tom: 'informativo',
    });
    expect(getEstadoPublicoModulo({ availability: 'request', activationStatus: 'enabled' }).descricao).toContain('módulo é autónomo');
    expect(getEstadoPublicoModulo({ availability: 'request', activationStatus: 'enabled' }).etiqueta).not.toContain('CORE');
    expect(getEstadoPublicoModulo({ availability: 'waitlist', activationStatus: 'enabled' }).etiqueta).toBe('PEDIDO DE INFORMAÇÃO');
    expect(getEstadoPublicoModulo({ availability: 'info', activationStatus: 'enabled' }).etiqueta).toBe('INFORMAÇÃO DO MÓDULO');
  });
});
