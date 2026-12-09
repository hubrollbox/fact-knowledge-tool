import { describe, expect, it } from 'vitest';
import { resolveCurrentModuleSlug } from './activeModuleNavigation';

const navigation = {
  obras: { primary: { href: '/obras' }, shortcut: { href: '/obras/acoes' } },
  inspect: { primary: { href: '/inspect' } },
  compliance: { primary: { href: '/compliance' } },
};

describe('resolveCurrentModuleSlug', () => {
  it('uses the module matching the current route when Core is preferred', () => {
    expect(resolveCurrentModuleSlug('/inspect/campo', ['core', 'obras', 'inspect'], 'core', navigation))
      .toBe('inspect');
  });

  it('uses the preferred module when it is active and the route is not a module route', () => {
    expect(resolveCurrentModuleSlug('/dashboard', ['obras', 'inspect'], 'inspect', navigation))
      .toBe('inspect');
  });

  it('falls back to the first active module with navigation when the preference is Core', () => {
    expect(resolveCurrentModuleSlug('/obras', ['core', 'obras', 'inspect'], 'core', navigation))
      .toBe('obras');
  });

  it('does not expose navigation for inactive modules', () => {
    expect(resolveCurrentModuleSlug('/inspect', ['core', 'obras'], 'core', navigation))
      .toBe('obras');
  });

  it('returns null when no operational module is active', () => {
    expect(resolveCurrentModuleSlug('/dashboard', ['core'], 'core', navigation))
      .toBeNull();
  });
});
