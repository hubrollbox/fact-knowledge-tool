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

  if (moduleSlug === 'perito' && activeModules.includes('perito')) {
    return CAMPO_MODULE_ROUTES.perito;
  }
  if (!hasWorkspace && hasAssignedPerito) {
    return CAMPO_MODULE_ROUTES.perito;
  }
  if (workMode !== 'field') return '/dashboard';

  const moduleRoute = getCampoModuleRoute(moduleSlug);
  return moduleRoute && activeModules.includes(moduleSlug!) && moduleSlug !== 'perito'
    ? moduleRoute
    : null;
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
