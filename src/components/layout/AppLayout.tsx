import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LogOut, Menu, X, Layers, Scale, Sun, Moon, UserCircle, CalendarDays, CheckSquare, Building2, FolderKanban,
  Dog, Calendar, HardHat, LifeBuoy, ListChecks, ClipboardCheck,
  MoreHorizontal, Home, Settings, ClipboardList, ShieldCheck, ChevronDown, ChevronRight, Wallet, CarFront, Archive, Plus
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { useFktGlobalAdmin } from '@/hooks/useFktGlobalAdmin';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertasBadge } from '@/components/AlertasBadge';
import { Footer } from '@/components/layout/Footer';
import { GlobalSearch } from '@/components/search/GlobalSearch';
import { OfflineSyncStatus } from '@/modules/obras/components/OfflineSyncStatus';
import { modulos } from '@/data/modulos';
import { isDemoWorkspace } from '@/lib/demoAccess';

interface NavigationItem {
  label: string;
  href: string;
  icon: React.ElementType;
  exact?: boolean;
}

interface AppLayoutProps {
  children: React.ReactNode;
}

const workItems: NavigationItem[] = [
  { label: 'Tarefas', href: '/tarefas', icon: CheckSquare, exact: true },
  { label: 'Agenda', href: '/agenda', icon: CalendarDays, exact: true },
];

const informationItems: NavigationItem[] = [
  { label: 'Entidades', href: '/entidades', icon: Building2, exact: true },
  { label: 'Projectos', href: '/projetos', icon: FolderKanban, exact: true },
  { label: 'Assuntos', href: '/assuntos', icon: ClipboardList, exact: true },
];

const archiveItems: NavigationItem[] = [
  { label: 'Cofre', href: '/cofre', icon: Archive, exact: true },
];

const financeItems: NavigationItem[] = [
  { label: 'Tesouraria', href: '/finance', icon: Wallet, exact: true },
];

const moduleNavigation: Record<string, { primary: NavigationItem; links: NavigationItem[] }> = {
  obras: {
    primary: { label: 'FKT Obras', href: '/obras', icon: HardHat, exact: true },
    links: [
      { label: 'Fila de ações', href: '/obras/acoes', icon: ListChecks, exact: true },
      { label: 'Modelos de formulários', href: '/obras/formularios', icon: ClipboardCheck, exact: true },
    ],
  },
  inspect: {
    primary: { label: 'FKT Inspecção', href: '/inspect', icon: ClipboardCheck, exact: true },
    links: [
      { label: 'Auditorias', href: '/inspect/auditorias', icon: ClipboardList, exact: true },
      { label: 'Não conformidades', href: '/inspect/nao-conformidades', icon: ListChecks, exact: true },
      { label: 'Rastreabilidade', href: '/inspect/rastreabilidade', icon: Layers, exact: true },
      { label: 'Recepção', href: '/inspect/recepcao', icon: ClipboardCheck, exact: true },
      { label: 'Transformação', href: '/inspect/transformacao', icon: Settings, exact: true },
      { label: 'Campo', href: '/inspect/campo', icon: HardHat, exact: true },
    ],
  },
  juridico: {
    primary: { label: 'FKT Jurídico', href: '/juridico', icon: Scale, exact: true },
    links: [],
  },
  perito: {
    primary: { label: 'FKT Vistoria', href: '/perito', icon: ClipboardList, exact: true },
    links: [],
  },
  canil: {
    primary: { label: 'FKT Veterinária', href: '/canil', icon: Dog, exact: true },
    links: [
      { label: 'Agenda', href: '/canil/agenda', icon: Calendar, exact: true },
      { label: 'Ninhadas', href: '/canil/ninhadas', icon: Layers, exact: true },
    ],
  },
  compliance: {
    primary: { label: 'FKT Conformidade', href: '/compliance', icon: ShieldCheck, exact: true },
    links: [],
  },
  fleet: {
    primary: { label: 'FKT Frotas', href: '/fleet', icon: CarFront, exact: true },
    links: [
      { label: 'Viaturas e activos', href: '/fleet/assets', icon: CarFront, exact: true },
      { label: 'Pessoas e afectações', href: '/fleet/people', icon: UserCircle, exact: true },
      { label: 'Operação e histórico', href: '/fleet/operations', icon: ClipboardList, exact: true },
      { label: 'Manutenção', href: '/fleet/maintenance', icon: Settings, exact: true },
      { label: 'Contratos', href: '/fleet/contracts', icon: ClipboardCheck, exact: true },
      { label: 'Importações e fontes', href: '/fleet/imports', icon: Layers, exact: true },
      { label: 'Economia e Tesouraria', href: '/fleet/finance', icon: Wallet, exact: true },
    ],
  },
};

function itemIsActive(pathname: string, item: NavigationItem) {
  if (item.href === '/dashboard') return pathname === '/dashboard';

  const module = Object.values(moduleNavigation).find(({ primary }) => primary.href === item.href);
  if (module) {
    if (pathname === item.href) return true;
    const childIsActive = module.links.some(link =>
      pathname === link.href || pathname.startsWith(`${link.href}/`)
    );
    return pathname.startsWith(`${item.href}/`) && !childIsActive;
  }

  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user, signOut } = useAuth();
  const { workspace, activeModules, isModulesError, refetchModules } = useModuloActivo();
  const { isOwner: isWorkspaceOwner, canWrite } = useWorkspaceRole();
  const { isGlobalAdmin } = useFktGlobalAdmin();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [moduleSectionOpen, setModuleSectionOpen] = useState(false);
  const [mobileModuleSectionOpen, setMobileModuleSectionOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const morePanelRef = useRef<HTMLElement | null>(null);
  const moreTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [dark, setDark] = useState(() => {
    if (typeof window === 'undefined') return false;
    const saved = localStorage.getItem('fkt-theme');
    return saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const demoWorkspace = isDemoWorkspace(user, workspace?.id);
  const moduleGroups = useMemo(() => modulos
    .filter(item => (activeModules.includes(item.slug) && Boolean(moduleNavigation[item.slug])) && (item.slug !== 'juridico' || isGlobalAdmin))
    .map(module => ({
      slug: module.slug,
      themeClass: ({ obras: 'fkt-works-theme', inspect: 'fkt-inspect-theme', juridico: 'fkt-lex-theme', perito: 'fkt-perito-theme', canil: 'fkt-vet-theme', compliance: 'fkt-compliance-theme', fleet: '' } as const)[module.slug as 'obras' | 'inspect' | 'juridico' | 'perito' | 'canil' | 'compliance' | 'fleet'],
      label: moduleNavigation[module.slug].primary.label,
      primary: moduleNavigation[module.slug].primary,
      links: moduleNavigation[module.slug].links.filter(item =>
        item.href !== '/obras/nova' || canWrite
      ),
    })), [activeModules, canWrite, isGlobalAdmin]);
  const currentDateLabel = new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
  const homeItem: NavigationItem = { label: 'Hoje', href: '/dashboard', icon: Home, exact: true };
  const fieldItem: NavigationItem = { label: 'Campo', href: '/campo', icon: HardHat, exact: true };
  const adminItems: NavigationItem[] = isWorkspaceOwner || isGlobalAdmin
    ? [{ label: 'Organização e equipa', href: '/gestao', icon: Settings }]
    : [];
  const globalAdminItems: NavigationItem[] = isGlobalAdmin
    ? [{ label: 'Administração FKT', href: '/admin', icon: ShieldCheck, exact: true }]
    : [];
  const allModuleItems = moduleGroups.flatMap(group => [group.primary, ...group.links]);
  const allSecondaryItems = [...workItems, ...informationItems, ...archiveItems, ...financeItems, ...allModuleItems, ...adminItems, ...globalAdminItems];
  const moreActive = allSecondaryItems.some(item => itemIsActive(location.pathname, item));
  const [openModules, setOpenModules] = useState<string[]>([]);
  const toggleModule = (slug: string) => setOpenModules(current =>
    current.includes(slug) ? current.filter(item => item !== slug) : [...current, slug]
  );

  useEffect(() => {
    const path = location.pathname;
    const groups: string[] = [];

    if (workItems.some(item => itemIsActive(path, item))) groups.push('work');
    if (informationItems.some(item => itemIsActive(path, item))) groups.push('information');
    if (archiveItems.some(item => itemIsActive(path, item))) groups.push('archive');
    if (financeItems.some(item => itemIsActive(path, item))) groups.push('finance');

    const activeModule = moduleGroups.find(group =>
      path === group.primary.href || path.startsWith(`${group.primary.href}/`)
    );
    if (activeModule) groups.push(activeModule.slug);
    if (path === '/gestao' || path.startsWith('/gestao/')) groups.push('workspace');
    if (path === '/ajuda-suporte' || path.startsWith('/ajuda-suporte/') || path === '/gestao/perfil') {
      groups.push('account-support');
    }

    setOpenModules(groups);
    setModuleSectionOpen(Boolean(activeModule));
    setMobileModuleSectionOpen(Boolean(activeModule));
  }, [location.pathname, moduleGroups]);

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return;

    const panel = morePanelRef.current;
    if (!panel) return;

    const getFocusable = () => Array.from(
      panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter(element => !element.hasAttribute('hidden'));

    getFocusable()[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMoreOpen(false);
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !panel.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      moreTriggerRef.current?.focus();
    };
  }, [moreOpen]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('fkt-theme', dark ? 'dark' : 'light');
  }, [dark]);

  const handleSignOut = async () => {
    const signedOut = await signOut();
    if (signedOut) navigate('/');
  };

  const linkClass = (item: NavigationItem, compact = false) => ({ isActive }: { isActive: boolean }) => {
    const active = isActive || itemIsActive(location.pathname, item);
    return cn(
      'flex items-center rounded-md text-sm font-medium transition-colors',
      compact ? 'min-h-11 flex-col justify-center gap-1 px-1 text-[11px]' : 'gap-3 px-3 py-2.5',
      active
        ? 'bg-primary text-primary-foreground'
        : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
    );
  };

  const DesktopLink = ({ item }: { item: NavigationItem }) => (
    <NavLink to={item.href} end={item.exact} title={item.label} className={linkClass(item)}>
      <item.icon className="h-4 w-4 shrink-0" />
      {!sidebarCollapsed && (item.href === '/dashboard' ? (
        <span className="flex min-w-0 flex-col leading-tight">
          <span>{item.label}</span>
          <span className="text-[10px] font-normal text-muted-foreground">{currentDateLabel}</span>
        </span>
      ) : <span className="truncate">{item.label}</span>)}
      {sidebarCollapsed && <span className="sr-only">{item.label}</span>}
    </NavLink>
  );


  return (
    <div className={cn(
      'flex h-dvh overflow-hidden bg-background',
      location.pathname.startsWith('/obras') && 'fkt-works-theme',
      location.pathname.startsWith('/canil') && 'fkt-vet-theme',
      location.pathname.startsWith('/juridico') && 'fkt-lex-theme',
      location.pathname.startsWith('/inspect') && 'fkt-inspect-theme',
      location.pathname.startsWith('/perito') && 'fkt-perito-theme',
      location.pathname.startsWith('/fleet') && 'fkt-fleet-theme'
    )}>
      <aside className={cn(
        'hidden md:flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200',
        sidebarCollapsed ? 'w-16' : 'w-60'
      )}>
        <div className={cn('flex h-16 items-center gap-3 border-b border-sidebar-border px-4', sidebarCollapsed && 'justify-center px-2')}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary">
            <Layers className="h-4 w-4 text-primary-foreground" />
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-wider text-sidebar-foreground">FKT</p>
              <p className="truncate text-xs text-muted-foreground">Fact Knowledge Tool</p>
            </div>
          )}
        </div>

        <nav aria-label="Navegação principal" className="flex-1 space-y-1 overflow-y-auto p-3">
          <section aria-label="Core" className="space-y-1">
            <DesktopLink item={homeItem} />
            {[...workItems, ...informationItems, ...archiveItems, ...financeItems].map(item => (
              <DesktopLink key={item.href} item={item} />
            ))}
          </section>
          {moduleGroups.length > 0 && (
            <>
              <div className="my-3 border-t border-sidebar-border" />
              {!sidebarCollapsed && (
                <Button type="button" variant="ghost" onClick={() => setModuleSectionOpen(value => !value)} aria-expanded={moduleSectionOpen} className="h-8 w-full justify-between px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">
                  Aplicações
                  {moduleSectionOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                </Button>
              )}
              {(sidebarCollapsed || moduleSectionOpen) && moduleGroups.map(group => {
                const expanded = openModules.includes(group.slug);
                const active = itemIsActive(location.pathname, group.primary) || group.links.some(item => itemIsActive(location.pathname, item));
                return (
                  <section key={group.slug} className={cn('space-y-1', group.themeClass)}>
                    <div className="flex items-center">
                      {sidebarCollapsed ? (
                        <NavLink to={group.primary.href} title={group.label} className={cn('flex flex-1 items-center justify-center rounded-md px-2 py-2.5 text-sm', active ? 'bg-primary text-primary-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent')}>
                          <group.primary.icon className="h-4 w-4" />
                          <span className="sr-only">{group.label}</span>
                        </NavLink>
                      ) : (
                        <>
                          <Button type="button" variant="ghost" onClick={() => toggleModule(group.slug)} aria-expanded={expanded} className={cn('flex h-auto min-h-11 min-w-0 flex-1 items-center justify-start gap-3 rounded-md border border-primary/15 bg-primary/[0.045] px-3 py-2.5 text-left text-sm font-medium hover:bg-primary/10', active && 'border-primary/40 bg-primary/10')}>
                            <group.primary.icon className="h-4 w-4 shrink-0 text-primary" />
                            <span className="min-w-0 flex-1 truncate">{group.label}</span>
                            {expanded ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                          </Button>

                        </>
                      )}
                    </div>
                    {!sidebarCollapsed && expanded && (
                      <div className="ml-4 space-y-1 border-l border-sidebar-border pl-3">
                        <DesktopLink item={group.primary} />
                        {group.links.map(item => <DesktopLink key={item.href} item={item} />)}
                      </div>
                    )}
                  </section>
                );
              })}
            </>
          )}
          {globalAdminItems.length > 0 && (
            <section className="space-y-1">
              <div className="my-3 border-t border-sidebar-border" />
              {globalAdminItems.map(item => <DesktopLink key={item.href} item={item} />)}
            </section>
          )}
        </nav>

        <div className="space-y-1 border-t border-sidebar-border p-3">
          {adminItems.length > 0 && (
            <section className="space-y-1">
              <div className="flex items-center">
                {!sidebarCollapsed ? <span className="min-w-0 flex-1 px-2 py-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{workspace?.name || 'Workspace'}</span> : <Button type="button" variant="ghost" size="icon" title="Workspace" aria-label={openModules.includes('workspace') ? 'Recolher Workspace' : 'Expandir Workspace'} aria-expanded={openModules.includes('workspace')} onClick={() => toggleModule('workspace')} className="h-9 w-full"><Building2 className="h-4 w-4" /></Button>}
                {!sidebarCollapsed && <Button type="button" variant="ghost" size="icon" aria-label={openModules.includes('workspace') ? 'Recolher Workspace' : 'Expandir Workspace'} aria-expanded={openModules.includes('workspace')} onClick={() => toggleModule('workspace')} className="h-9 w-9 shrink-0">
                  {openModules.includes('workspace') ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </Button>}
              </div>
              {openModules.includes('workspace') && adminItems.map(item => <DesktopLink key={item.href} item={item} />)}
            </section>
          )}
          <div className="flex items-center">
            {!sidebarCollapsed && <span className="min-w-0 flex-1 px-2 py-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Conta e suporte</span>}
            <Button type="button" variant="ghost" size="icon" title="Conta e suporte" aria-label={openModules.includes('account-support') ? 'Recolher Conta e suporte' : 'Expandir Conta e suporte'} aria-expanded={openModules.includes('account-support')} onClick={() => toggleModule('account-support')} className="h-9 w-9 shrink-0">
              {openModules.includes('account-support') ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
          </div>
          {openModules.includes('account-support') && <>
            <NavLink to="/ajuda-suporte" className={({ isActive }) => cn('flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent', isActive && 'bg-primary text-primary-foreground')}>
              <LifeBuoy className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && 'Ajuda e manual'}
              {sidebarCollapsed && <span className="sr-only">Ajuda e manual</span>}
            </NavLink>
            <NavLink to="/gestao/perfil" className={({ isActive }) => cn('flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent', isActive && 'bg-primary text-primary-foreground')}>
              <UserCircle className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && 'Perfil'}
              {sidebarCollapsed && <span className="sr-only">Perfil</span>}
            </NavLink>
            <Button variant="ghost" type="button" onClick={() => setDark(value => !value)} className="flex w-full justify-start gap-3 rounded-md px-3 py-2 text-left text-sm text-sidebar-foreground hover:bg-sidebar-accent">
              {dark ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
              {!sidebarCollapsed && (dark ? 'Modo claro' : 'Preferências · modo escuro')}
              {sidebarCollapsed && <span className="sr-only">{dark ? 'Modo claro' : 'Preferências · modo escuro'}</span>}
            </Button>
            <Button variant="ghost" type="button" onClick={handleSignOut} className="flex w-full justify-start gap-3 rounded-md px-3 py-2 text-left text-sm text-sidebar-foreground hover:bg-sidebar-accent">
              <LogOut className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && 'Terminar sessão'}
              {sidebarCollapsed && <span className="sr-only">Terminar sessão</span>}
            </Button>
          </>}
          <Button type="button" variant="ghost" size="sm" className="w-full justify-start" onClick={() => setSidebarCollapsed(value => !value)} aria-label={sidebarCollapsed ? 'Expandir navegação' : 'Recolher navegação'}>
            <Menu className="h-4 w-4" />
            {!sidebarCollapsed && <span className="ml-2">Recolher</span>}
          </Button>
          {!sidebarCollapsed && <p className="truncate px-2 pt-2 text-xs text-muted-foreground">{user?.email}</p>}
        </div>
      </aside>

      {moreOpen && (
        <Button variant="ghost" type="button" aria-label="Fechar menu" className="fixed inset-0 z-40 h-auto w-auto rounded-none bg-foreground/50 hover:bg-foreground/50 md:hidden" onClick={() => setMoreOpen(false)} />
      )}

      <aside
        ref={morePanelRef}
        id="fkt-more-navigation"
        role="dialog"
        aria-modal="true"
        aria-label="Mais opções"
        aria-hidden={!moreOpen}
        tabIndex={-1}
        hidden={!moreOpen}
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-[min(20rem,88vw)] flex-col border-l border-border bg-background shadow-xl transition-transform duration-200 md:hidden',
          moreOpen ? 'translate-x-0' : 'translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b px-4">
          <div>
            <p className="font-semibold">Mais</p>
            <p className="max-w-[15rem] truncate text-xs text-muted-foreground">{workspace?.name ?? 'FKT · Espaço de trabalho'}</p>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={() => setMoreOpen(false)} aria-label="Fechar menu">
            <X className="h-5 w-5" />
          </Button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          <section aria-label="Core" className="space-y-1">
            {[...workItems, ...informationItems, ...archiveItems, ...financeItems].map(item => (
              <NavLink
                key={item.href}
                to={item.href}
                end={item.exact}
                className={({ isActive }) => cn(
                  'flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm',
                  isActive || itemIsActive(location.pathname, item) ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            ))}
          </section>
          {moduleGroups.length > 0 && (
            <section aria-label="Aplicações activas" className="space-y-1">
              <div className="flex items-center justify-between px-3 pt-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Aplicações</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={mobileModuleSectionOpen ? 'Recolher Aplicações' : 'Expandir Aplicações'}
                  aria-expanded={mobileModuleSectionOpen}
                  onClick={() => setMobileModuleSectionOpen(value => !value)}
                  className="h-8 w-8"
                >
                  {mobileModuleSectionOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </Button>
              </div>
              {mobileModuleSectionOpen && (
                <div className="space-y-1">
                  {moduleGroups.map(group => {
                    const expanded = openModules.includes(group.slug);
                    const active = itemIsActive(location.pathname, group.primary) || group.links.some(item => itemIsActive(location.pathname, item));
                    return (
                      <section key={group.slug} className={cn('space-y-1', group.themeClass)}>
                        <div className="flex items-center">
                          <Button type="button" variant="ghost" onClick={() => toggleModule(group.slug)} aria-expanded={expanded} className={cn('flex h-auto min-h-11 min-w-0 flex-1 items-center justify-start gap-3 rounded-md border border-primary/15 bg-primary/[0.045] px-3 py-2.5 text-left text-sm font-medium hover:bg-primary/10', active && 'border-primary/40 bg-primary/10')}>
                            <group.primary.icon className="h-4 w-4" />{group.label}
                            {expanded ? <ChevronDown className="ml-auto h-4 w-4" /> : <ChevronRight className="ml-auto h-4 w-4" />}
                          </Button>

                        </div>
                        {expanded && <div className="ml-4 space-y-1 border-l pl-3">
                          <NavLink to={group.primary.href} end={group.primary.exact} className={({ isActive }) => cn('flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm', isActive || itemIsActive(location.pathname, group.primary) ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}><group.primary.icon className="h-4 w-4" />{group.label}</NavLink>
                          {group.links.map(item => (
                            <NavLink key={item.href} to={item.href} end={item.exact} className={({ isActive }) => cn('flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm', isActive || itemIsActive(location.pathname, item) ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                              <item.icon className="h-4 w-4" />{item.label}
                            </NavLink>
                          ))}
                        </div>}
                      </section>
                    );
                  })}
                </div>
              )}
            </section>
          )}
          {globalAdminItems.length > 0 && (
            <section className="space-y-1 border-t border-border pt-3">
              {globalAdminItems.map(item => (
                <NavLink key={item.href} to={item.href} end={item.exact} className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm', isActive ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                  <item.icon className="h-4 w-4" />{item.label}
                </NavLink>
              ))}
            </section>
          )}
          {adminItems.length > 0 && (
            <section className="space-y-1">
              <div className="flex items-center justify-between px-3 pt-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{workspace?.name || 'Workspace'}</p>
                <Button type="button" variant="ghost" size="icon" aria-label={openModules.includes('workspace') ? 'Recolher Workspace' : 'Expandir Workspace'} aria-expanded={openModules.includes('workspace')} onClick={() => toggleModule('workspace')} className="h-8 w-8">
                  {openModules.includes('workspace') ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </Button>
              </div>
              {openModules.includes('workspace') && adminItems.map(item => <NavLink key={item.href} to={item.href} className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm', isActive || itemIsActive(location.pathname, item) ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}><item.icon className="h-4 w-4" />{item.label}</NavLink>)}
            </section>
          )}
          <div className="my-3 border-t border-border" />
          <div className="flex items-center justify-between px-3 pt-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Conta e suporte</p>
            <Button type="button" variant="ghost" size="icon" aria-label={openModules.includes('account-support') ? 'Recolher Conta e suporte' : 'Expandir Conta e suporte'} aria-expanded={openModules.includes('account-support')} onClick={() => toggleModule('account-support')} className="h-8 w-8">
              {openModules.includes('account-support') ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
          </div>
          {openModules.includes('account-support') && <>
            <NavLink to="/ajuda-suporte" className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm', isActive ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
              <LifeBuoy className="h-4 w-4" />Ajuda e manual
            </NavLink>
            <NavLink to="/gestao/perfil" className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm', isActive ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
              <UserCircle className="h-4 w-4" />Perfil
            </NavLink>
            <Button variant="ghost" type="button" onClick={() => setDark(value => !value)} className="flex min-h-11 w-full justify-start gap-3 rounded-md px-3 py-2.5 text-left text-sm hover:bg-muted">
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {dark ? 'Modo claro' : 'Preferências · modo escuro'}
            </Button>
            <Button variant="ghost" type="button" onClick={handleSignOut} className="flex min-h-11 w-full justify-start gap-3 rounded-md px-3 py-2.5 text-left text-sm text-destructive hover:bg-muted">
              <LogOut className="h-4 w-4" />Terminar sessão
            </Button>
          </>}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex min-h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-3 py-2 md:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary">
              <Layers className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-sm font-bold tracking-wider">FKT</span>
            {demoWorkspace && (
              <span className="ml-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] font-bold tracking-wider text-amber-700">
                DEMO
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <AlertasBadge />
            <GlobalSearch />
            <Button asChild type="button" variant="ghost" size="icon" aria-label="Suporte" title="Suporte">
              <NavLink to="/ajuda-suporte"><LifeBuoy className="h-4 w-4" /></NavLink>
            </Button>
            <Button asChild type="button" variant="ghost" size="icon" aria-label="Perfil" title="Perfil" className="rounded-full">
              <NavLink to="/gestao/perfil">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={String(user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '')} alt="Fotografia do perfil" />
                  <AvatarFallback className="text-xs">{user?.email?.slice(0, 1).toUpperCase() || <UserCircle className="h-4 w-4" />}</AvatarFallback>
                </Avatar>
              </NavLink>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" aria-label="Definições" title="Definições">
                  <Settings className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onSelect={() => setDark(value => !value)}>
                  {dark ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
                  {dark ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => navigate('/gestao/perfil')}>
                  <UserCircle className="mr-2 h-4 w-4" />
                  Conta e integrações
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className={cn('min-h-0 flex-1 overflow-y-auto pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0', location.pathname.startsWith('/obras') && 'works-main')}>
          <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-4 md:px-6 md:py-6">
            {isModulesError && (
              <section role="alert" className="flex flex-col gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">Não foi possível carregar a lista de módulos activos. A navegação pode estar incompleta; o acesso não foi alterado.</p>
                <Button type="button" variant="outline" size="sm" onClick={() => void refetchModules()}>Tentar novamente</Button>
              </section>
            )}
            {location.pathname.startsWith('/obras') && <OfflineSyncStatus />}
            {children}
          </div>
          <Footer />
        </main>
      </div>

      <nav aria-label="Navegação rápida" className={cn('fixed inset-x-0 bottom-0 z-30 grid border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur md:hidden', canWrite ? 'grid-cols-5' : 'grid-cols-4')}>
        <NavLink to={homeItem.href} end={homeItem.exact} className={linkClass(homeItem, true)}>
          <homeItem.icon className="h-5 w-5" />
          <span>Hoje</span>
        </NavLink>
        <NavLink to="/tarefas" end className={linkClass(workItems[0], true)}>
          <CheckSquare className="h-5 w-5" />
          <span>Tarefas</span>
        </NavLink>
        {canWrite && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate('/tarefas#nova-tarefa')}
            aria-label="Nova tarefa"
            className="flex h-auto min-h-14 flex-col items-center justify-center gap-1 rounded-none px-1 text-[11px] font-semibold text-primary"
          >
            <Plus className="h-6 w-6" />
            <span>Nova</span>
          </Button>
        )}
        <NavLink to={fieldItem.href} end={fieldItem.exact} className={linkClass(fieldItem, true)}>
          <fieldItem.icon className="h-5 w-5" />
          <span>Campo</span>
        </NavLink>
        <Button variant="ghost" ref={moreTriggerRef} type="button" onClick={() => setMoreOpen(true)} aria-haspopup="dialog" aria-expanded={moreOpen} aria-controls="fkt-more-navigation" className={cn('flex h-auto min-h-14 flex-col items-center justify-center gap-1 rounded-none px-1 text-[11px] font-medium', moreOpen || moreActive ? 'text-primary' : 'text-muted-foreground')}>
          <MoreHorizontal className="h-5 w-5" />
          <span>Mais</span>
        </Button>
      </nav>
    </div>
  );
}