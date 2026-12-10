import { describe, expect, it } from 'vitest';
import { getEstadoPublicoModulo } from './estadoPublicoModulo';

describe('public module availability', () => {
  it('communicates Works as a pilot subject to confirmation', () => {
    expect(getEstadoPublicoModulo({ availability: 'invite', activationStatus: 'enabled' })).toMatchObject({
      etiqueta: 'PILOTO — ACESSO SUJEITO A CONFIRMAÇÃO',
      tom: 'piloto',
    });
  });

  it('identifies disabled access without presenting the module as unavailable preparation work', () => {
    expect(getEstadoPublicoModulo({ availability: 'open', activationStatus: 'disabled' })).toMatchObject({
      etiqueta: 'ACESSO NÃO ACTIVADO',
      tom: 'preparacao',
    });
  });

  it('distinguishes open signup, waiting list and public information states', () => {
    expect(getEstadoPublicoModulo({ availability: 'signup', activationStatus: 'enabled' }).etiqueta).toBe('INSCRIÇÃO ABERTA');
    expect(getEstadoPublicoModulo({ availability: 'waitlist', activationStatus: 'enabled' }).etiqueta).toBe('LISTA DE ESPERA');
    expect(getEstadoPublicoModulo({ availability: 'info', activationStatus: 'enabled' }).etiqueta).toBe('INFORMAÇÃO');
  });
});
