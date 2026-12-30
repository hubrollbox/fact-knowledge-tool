import { describe, expect, it } from 'vitest';
import { getCampoRedirectSearch } from './campoAndroidNavigation';

describe('getCampoRedirectSearch', () => {
  it('acrescenta campo=1 quando a query está vazia', () => {
    expect(getCampoRedirectSearch('')).toBe('?campo=1');
  });

  it('preserva os parâmetros existentes', () => {
    const result = getCampoRedirectSearch('?taskId=abc&origem=notificacao');

    expect(new URLSearchParams(result)).toEqual(new URLSearchParams('taskId=abc&origem=notificacao&campo=1'));
  });

  it('corrige campo sem perder os restantes parâmetros', () => {
    const result = getCampoRedirectSearch('?taskId=abc&campo=0');

    expect(new URLSearchParams(result)).toEqual(new URLSearchParams('taskId=abc&campo=1'));
  });

  it('não redirecciona quando campo=1 já existe', () => {
    expect(getCampoRedirectSearch('?taskId=abc&campo=1')).toBeNull();
  });
});
