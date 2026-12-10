export type CampoModuleSlug = 'obras' | 'inspect' | 'perito';

const CAMPO_MODULE_ROUTES: Record<CampoModuleSlug, string> = {
  obras: '/obras/campo',
  inspect: '/inspect/campo',
  perito: '/campo/perito',
};

export function getCampoModuleRoute(moduleSlug: string | null): string | null {
  if (!moduleSlug || !Object.prototype.hasOwnProperty.call(CAMPO_MODULE_ROUTES, moduleSlug)) return null;
  return CAMPO_MODULE_ROUTES[moduleSlug as CampoModuleSlug];
}

export function resolveCampoEntryRoute(input: {
  workMode: 'field' | 'office';
  moduleSlug: string | null;
  activeModules: readonly string[];
  hasWorkspace: boolean;
  hasAssignedPerito: boolean;
}): string | null {
  const { workMode, moduleSlug, activeModules, hasWorkspace, hasAssignedPerito } = input;

  // An explicitly assigned Perito guest can enter Campo without a Core workspace.
  if (!hasWorkspace && hasAssignedPerito) {
    return '/campo/hoje';
  }
  // For workspace members, the onboarding preference is authoritative.
  // An active Perito module must not override an Office choice.
  if (workMode !== 'field') return '/dashboard';
  if (moduleSlug === 'perito' && activeModules.includes('perito')) {
    return '/campo/hoje';
  }

  const hasActiveCampoModule = activeModules.some((slug) => getCampoModuleRoute(slug) !== null);
  return hasActiveCampoModule ? '/campo/hoje' : null;
}

export function isCampoRoute(pathname: string): boolean {
  return pathname === '/campo'
    || pathname.startsWith('/campo/')
    || pathname === '/obras/campo'
    || pathname.startsWith('/obras/campo/')
    || pathname === '/inspect/campo'
    || pathname.startsWith('/inspect/campo/');
}

export function isInspectFieldTaskRoute(pathname: string, search: string): boolean {
  return pathname.startsWith('/inspect/estabelecimento/')
    && (pathname.endsWith('/controlos') || pathname.endsWith('/higienizacao'))
    && new URLSearchParams(search).get('campo') === '1';
}

export function resolveWorkspaceEntryDestination(input: {
  nextPath: string | null;
  workMode: 'field' | 'office';
  moduleRoute: string | null;
}): string {
  const { nextPath, workMode } = input;
  if (nextPath) return nextPath;
  if (workMode === 'field') return '/campo';
  // Office users always enter the shared Core dashboard. Module-specific
  // routes remain available through workspace navigation, not as the home.
  return '/dashboard';
}
