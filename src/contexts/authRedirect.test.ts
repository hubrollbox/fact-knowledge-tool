import { describe, expect, it } from 'vitest';
import { getEmailConfirmationRedirect, getSafeAuthNextPath } from './authRedirect';

describe('auth redirect destinations', () => {
  it('keeps an internal route, query string and hash', () => {
    expect(getSafeAuthNextPath('/inspect?tab=haccp#plan')).toBe('/inspect?tab=haccp#plan');
  });

  it('falls back to initial setup when no destination is supplied', () => {
    expect(getSafeAuthNextPath()).toBe('/configuracao-inicial');
    expect(getEmailConfirmationRedirect('https://fkt.example')).toBe(
      'https://fkt.example/login?next=%2Fconfiguracao-inicial',
    );
  });

  it.each([
    'https://evil.example/steal',
    '//evil.example/steal',
    '/login',
    '/login?next=/admin',
    'javascript:alert(1)',
    '/\\\\evil.example',
  ])('rejects unsafe destination %s', (candidate) => {
    expect(getSafeAuthNextPath(candidate)).toBe('/configuracao-inicial');
  });

  it('sends email confirmation back to login with the safe destination', () => {
    expect(getEmailConfirmationRedirect('https://fkt.example', '/inspect'))
      .toBe('https://fkt.example/login?next=%2Finspect');
  });
});
