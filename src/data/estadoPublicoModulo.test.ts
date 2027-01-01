import { describe, expect, it } from 'vitest';
import { getEstadoPublicoModulo } from './estadoPublicoModulo';
import { modulos } from './modulos';

describe('public module maturity', () => {
  it('communicates the five explicit public states', () => {
    expect(getEstadoPublicoModulo({ publicStatus: 'controlled-pilot' }).etiqueta).toBe('PILOTO CONTROLADO');
    expect(getEstadoPublicoModulo({ publicStatus: 'available' }).etiqueta).toBe('DISPONÍVEL');
    expect(getEstadoPublicoModulo({ publicStatus: 'available', availability: 'admin' }).etiqueta).toBe('ACESSO CONDICIONADO');
    expect(getEstadoPublicoModulo({ publicStatus: 'preparing' }).etiqueta).toBe('EM PREPARAÇÃO');
    expect(getEstadoPublicoModulo({ publicStatus: 'information' }).etiqueta).toBe('SEM ACESSO PÚBLICO');
    expect(getEstadoPublicoModulo({ publicStatus: 'information' }).descricao).toContain('não existe candidatura a piloto');
  });

  it('keeps public maturity independent from technical activation and access mode', () => {
    expect(getEstadoPublicoModulo({ publicStatus: 'controlled-pilot' }).descricao).toContain('activação');
    expect(getEstadoPublicoModulo({ publicStatus: 'controlled-pilot' }).descricao).toContain('não concede, por si só, acesso operacional');
    expect(getEstadoPublicoModulo({ publicStatus: 'available' }).tom).toBe('disponivel');
    expect(getEstadoPublicoModulo({ publicStatus: 'available', availability: 'admin' }).descricao).toContain('Administrador Global');
    expect(getEstadoPublicoModulo({ publicStatus: 'preparing' }).tom).toBe('preparacao');
  });

  it('keeps Works in preparation and Lex invitation-only, not generally available products', () => {
    expect(modulos.find(({ slug }) => slug === 'obras')?.publicStatus).toBe('preparing');
    expect(modulos.find(({ slug }) => slug === 'juridico')?.publicStatus).toBe('information');
    expect(getEstadoPublicoModulo(modulos.find(({ slug }) => slug === 'obras')!).etiqueta).toBe('EM PREPARAÇÃO');
    expect(getEstadoPublicoModulo(modulos.find(({ slug }) => slug === 'juridico')!).etiqueta).toBe('SEM ACESSO PÚBLICO');
  });

  it('defines an explicit public maturity state for every module', () => {
    for (const modulo of modulos) {
      expect(modulo.publicStatus).toBeDefined();
      expect(getEstadoPublicoModulo(modulo).etiqueta).toBeTruthy();
    }
  });
});
