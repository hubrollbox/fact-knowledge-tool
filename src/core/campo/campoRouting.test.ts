import { describe, expect, it } from 'vitest';
import {
  getCampoModuleRoute,
  isCampoRoute,
  isInspectFieldTaskRoute,
  resolveCampoEntryRoute,
  resolveWorkspaceEntryDestination,
} from './campoRouting';

describe('Campo routing', () => {
  it('resolves only the supported module adapters', () => {
    expect(getCampoModuleRoute('obras')).toBe('/obras/campo');
    expect(getCampoModuleRoute('inspect')).toBe('/inspect/campo');
    expect(getCampoModuleRoute('perito')).toBe('/campo/perito');
    expect(getCampoModuleRoute('compliance')).toBeNull();
  });

  it('routes field users to the shared Today screen when a module is active', () => {
    expect(resolveCampoEntryRoute({
      workMode: 'field', moduleSlug: 'inspect', activeModules: ['inspect'],
      hasWorkspace: true, hasAssignedPerito: false,
    })).toBe('/campo/hoje');
  });

  it('routes to shared Today when a supported module is active alongside the preferred Core module', () => {
    expect(resolveCampoEntryRoute({
      workMode: 'field', moduleSlug: 'core', activeModules: ['core', 'obras'],
      hasWorkspace: true, hasAssignedPerito: false,
    })).toBe('/campo/hoje');
  });

  it('does not route to a module adapter that is not active', () => {
    expect(resolveCampoEntryRoute({
      workMode: 'field', moduleSlug: 'inspect', activeModules: [],
      hasWorkspace: true, hasAssignedPerito: false,
    })).toBeNull();
  });

  it('preserves assigned Perito access without a workspace', () => {
    expect(resolveCampoEntryRoute({
      workMode: 'office', moduleSlug: null, activeModules: [],
      hasWorkspace: false, hasAssignedPerito: true,
    })).toBe('/campo/hoje');
  });

  it('sends office users to the dashboard regardless of their preferred module', () => {
    expect(resolveCampoEntryRoute({
      workMode: 'office', moduleSlug: 'obras', activeModules: ['obras'],
      hasWorkspace: true, hasAssignedPerito: false,
    })).toBe('/dashboard');
  });

  it('respects Office preference even when Perito is the active module', () => {
    expect(resolveCampoEntryRoute({
      workMode: 'office', moduleSlug: 'perito', activeModules: ['perito'],
      hasWorkspace: true, hasAssignedPerito: true,
    })).toBe('/dashboard');
  });

  it('sends an existing Field workspace to the shared Campo entry', () => {
    expect(resolveWorkspaceEntryDestination({
      nextPath: null, workMode: 'field', moduleRoute: '/works',
    })).toBe('/campo');
  });

  it('sends Office workspaces to the shared Core dashboard, regardless of module preference', () => {
    expect(resolveWorkspaceEntryDestination({
      nextPath: null, workMode: 'office', moduleRoute: '/works',
    })).toBe('/dashboard');
  });

  it('preserves a validated destination requested before onboarding', () => {
    expect(resolveWorkspaceEntryDestination({
      nextPath: '/inspect', workMode: 'field', moduleRoute: '/works',
    })).toBe('/inspect');
  });

  it('falls back to the Core dashboard when no module route exists', () => {
    expect(resolveWorkspaceEntryDestination({
      nextPath: null, workMode: 'office', moduleRoute: null,
    })).toBe('/dashboard');
  });

  it('recognises only explicit Campo route prefixes', () => {
    expect(isCampoRoute('/campo/perito')).toBe(true);
    expect(isCampoRoute('/obras/campo/acao-1')).toBe(true);
    expect(isCampoRoute('/inspect/campo')).toBe(true);
    expect(isCampoRoute('/obras/campoXYZ')).toBe(false);
    expect(isCampoRoute('/obras/123')).toBe(false);
  });

  it('recognises Inspect task routes only with the Campo query flag', () => {
    expect(isInspectFieldTaskRoute('/inspect/estabelecimento/e1/controlos', '?campo=1')).toBe(true);
    expect(isInspectFieldTaskRoute('/inspect/estabelecimento/e1/higienizacao', '?campo=1')).toBe(true);
    expect(isInspectFieldTaskRoute('/inspect/estabelecimento/e1/controlos', '')).toBe(false);
    expect(isInspectFieldTaskRoute('/inspect/estabelecimento/e1/haccp', '?campo=1')).toBe(false);
  });
});
