import { describe, expect, it } from 'vitest';
import { getEstadoPublicoModulo } from './estadoPublicoModulo';

describe('public module availability', () => {
  it('communicates Works as a request for information without promising pilot access', () => {
    expect(getEstadoPublicoModulo({ availability: 'invite', activationStatus: 'enabled' })).toMatchObject({
      etiqueta: 'PEDIDO DE INFORMAÇÃO',
      tom: 'informativo',
    });
  });

  it('identifies disabled access without presenting the module as unavailable preparation work', () => {
    expect(getEstadoPublicoModulo({ availability: 'open', activationStatus: 'disabled' })).toMatchObject({
      etiqueta: 'INFORMAÇÃO DO MÓDULO',
      tom: 'informativo',
    });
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
