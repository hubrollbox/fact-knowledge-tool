export type ModuleNavigationTarget = {
  primary: { href: string };
  shortcut?: { href: string };
};

export function resolveCurrentModuleSlug(
  pathname: string,
  activeModules: readonly string[],
  preferredSlug: string | null,
  navigation: Record<string, ModuleNavigationTarget>,
): string | null {
  const routeModule = activeModules.find((slug) => {
    const target = navigation[slug];
    if (!target) return false;
    const paths = [target.primary.href, target.shortcut?.href].filter(
      (path): path is string => Boolean(path),
    );
    return paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  });

  if (routeModule) return routeModule;
  if (preferredSlug && activeModules.includes(preferredSlug) && navigation[preferredSlug]) {
    return preferredSlug;
  }
  return activeModules.find((slug) => Boolean(navigation[slug])) ?? null;
}
