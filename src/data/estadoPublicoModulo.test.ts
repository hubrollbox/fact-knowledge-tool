import { describe, expect, it } from 'vitest';
import { getEstadoPublicoModulo } from './estadoPublicoModulo';

describe('public module availability', () => {
  it('communicates Works as a pilot subject to confirmation', () => {
    expect(getEstadoPublicoModulo({ availability: 'invite', activationStatus: 'enabled' })).toMatchObject({
      etiqueta: 'PILOTO — ACESSO SUJEITO A CONFIRMAÇÃO',
      tom: 'piloto',
    });
  });

  it('keeps disabled modules in preparation regardless of public availability value', () => {
    expect(getEstadoPublicoModulo({ availability: 'open', activationStatus: 'disabled' })).toMatchObject({
      etiqueta: 'EM PREPARAÇÃO',
      tom: 'preparacao',
    });
  });

  it('distinguishes open signup, waiting list and public information states', () => {
    expect(getEstadoPublicoModulo({ availability: 'signup', activationStatus: 'enabled' }).etiqueta).toBe('INSCRIÇÃO ABERTA');
    expect(getEstadoPublicoModulo({ availability: 'waitlist', activationStatus: 'enabled' }).etiqueta).toBe('LISTA DE ESPERA');
    expect(getEstadoPublicoModulo({ availability: 'info', activationStatus: 'enabled' }).etiqueta).toBe('INFORMAÇÃO');
  });
});
