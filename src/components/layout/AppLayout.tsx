import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LogOut, Menu, X, Layers, Scale, Sun, Moon, UserCircle,
  Dog, Calendar, HardHat, LifeBuoy, ListChecks, ClipboardCheck, Users,
  MoreHorizontal, Home, Settings, ClipboardList, ShieldCheck
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { useFktGlobalAdmin } from '@/hooks/useFktGlobalAdmin';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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

const secondaryItems: NavigationItem[] = [
  { label: 'Ajuda e suporte', href: '/ajuda-suporte', icon: LifeBuoy },
];

const moduleNavigation: Record<string, { primary: NavigationItem; shortcut?: NavigationItem }> = {
  obras: {
    primary: { label: 'Obras', href: '/obras', icon: HardHat, exact: true },
    shortcut: { label: 'Ações', href: '/obras/acoes', icon: ListChecks },
  },
  juridico: {
    primary: { label: 'Lex · Processos', href: '/juridico', icon: Scale, exact: true },
  },
  canil: {
    primary: { label: 'Animais', href: '/canil', icon: Dog, exact: true },
    shortcut: { label: 'Agenda', href: '/canil/agenda', icon: Calendar },
  },
  perito: {
    primary: { label: 'Perito · Processos', href: '/perito', icon: ClipboardList, exact: true },
  },
  inspect: {
    primary: { label: 'Inspect · Carteira', href: '/inspect', icon: ClipboardCheck, exact: true },
  },
  compliance: {
    primary: { label: 'Tratamentos', href: '/compliance', icon: ShieldCheck, exact: true },
  },
};

function itemIsActive(pathname: string, item: NavigationItem) {
  if (item.href === '/dashboard') return pathname === '/dashboard';
  if (item.href === '/obras') return pathname.startsWith('/obras') && !pathname.startsWith('/obras/acoes') && !pathname.startsWith('/obras/formularios');
  if (item.href === '/canil') return pathname.startsWith('/canil') && !pathname.startsWith('/canil/agenda');
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user, signOut } = useAuth();
  const { workspace, workspaceChoices, setWorkspace, activeModules } = useModuloActivo();
  const { isOwner: isWorkspaceOwner } = useWorkspaceRole();
  const { isGlobalAdmin } = useFktGlobalAdmin();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const morePanelRef = useRef<HTMLElement | null>(null);
  const moreTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [dark, setDark] = useState(() => {
    if (typeof window === 'undefined') return false;
    const saved = localStorage.getItem('fkt-theme');
    return saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const demoWorkspace = isDemoWorkspace(user, workspace?.id);
  const availableModuleChoices = modulos.filter(item => activeModules.includes(item.slug) && Boolean(moduleNavigation[item.slug]));
  const homeItem: NavigationItem = isGlobalAdmin
    ? { label: 'Administração Global', href: '/admin', icon: ShieldCheck, exact: true }
    : { label: 'Início', href: '/dashboard', icon: Home, exact: true };
  const activeModuleItems: NavigationItem[] = availableModuleChoices
    .map(item => moduleNavigation[item.slug]?.primary)
    .filter((item): item is NavigationItem => Boolean(item));
  const activeModuleShortcutItems: NavigationItem[] = availableModuleChoices
    .map(item => moduleNavigation[item.slug]?.shortcut)
    .filter((item): item is NavigationItem => Boolean(item));
  const contextualItems: NavigationItem[] = activeModules.includes('obras')
    ? [{ label: 'Formulários', href: '/obras/formularios', icon: ClipboardCheck }]
    : [];
  const adminItems: NavigationItem[] = isGlobalAdmin
    ? [
        { label: 'Gestão', href: '/gestao', icon: Settings },
        { label: 'Dados de demonstração', href: '/gestao/utilizadores-demo', icon: Users },
      ]
    : isWorkspaceOwner
      ? [{ label: 'Gestão', href: '/gestao', icon: Settings }]
      : [];
  const shortcutItems = [...activeModuleShortcutItems, ...contextualItems];
  const allSecondaryItems = [...activeModuleItems, ...shortcutItems, ...adminItems, ...secondaryItems];
  const moreActive = allSecondaryItems.some(item => itemIsActive(location.pathname, item));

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

  const linkClass = (item: NavigationItem, compact = false) => ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex items-center rounded-md text-sm font-medium transition-colors',
      compact ? 'min-h-11 flex-col justify-center gap-1 px-1 text-[11px]' : 'gap-3 px-3 py-2.5',
      isActive || itemIsActive(location.pathname, item)
        ? 'bg-primary text-primary-foreground'
        : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
    );

  const DesktopLink = ({ item }: { item: NavigationItem }) => (
    <NavLink to={item.href} end={item.exact} title={item.label} className={linkClass(item)}>
      <item.icon className="h-4 w-4 shrink-0" />
      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
      {sidebarCollapsed && <span className="sr-only">{item.label}</span>}
    </NavLink>
  );

  const mobileItems = [homeItem];

  return (
    <div className={cn(
      'flex h-dvh overflow-hidden bg-background',
      location.pathname.startsWith('/obras') && 'fkt-works-theme',
      location.pathname.startsWith('/canil') && 'fkt-vet-theme',
      location.pathname.startsWith('/juridico') && 'fkt-lex-theme',
      location.pathname.startsWith('/inspect') && 'fkt-inspect-theme',
      location.pathname.startsWith('/perito') && 'fkt-perito-theme'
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
              <p className="truncate text-xs text-muted-foreground">Factual Knowledge Tool</p>
            </div>
          )}
        </div>

        <nav aria-label="Navegação principal" className="flex-1 space-y-1 overflow-y-auto p-3">
          <DesktopLink item={homeItem} />
          {activeModuleItems.length > 0 && (
            <>
              <div className="my-3 border-t border-sidebar-border" />
              {!sidebarCollapsed && <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Módulos</p>}
              {activeModuleItems.map(item => <DesktopLink key={item.href} item={item} />)}
            </>
          )}
          {shortcutItems.length > 0 && (
            <>
              <div className="my-3 border-t border-sidebar-border" />
              {!sidebarCollapsed && <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Atalhos</p>}
              {shortcutItems.map(item => <DesktopLink key={item.href} item={item} />)}
            </>
          )}
          {adminItems.length > 0 && (
            <>
              <div className="my-3 border-t border-sidebar-border" />
              {!sidebarCollapsed && <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Gestão</p>}
              {adminItems.map(item => <DesktopLink key={item.href} item={item} />)}
            </>
          )}
          <div className="my-3 border-t border-sidebar-border" />
          {secondaryItems.map(item => <DesktopLink key={item.href} item={item} />)}
        </nav>

        <div className="space-y-1 border-t border-sidebar-border p-3">
          {!sidebarCollapsed && <p className="truncate px-2 pb-1 text-xs text-muted-foreground">{user?.email}</p>}
          <NavLink to="/gestao/perfil" className={({ isActive }) => cn('flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent', isActive && 'bg-sidebar-accent')}>
            <UserCircle className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && 'Perfil'}
            {sidebarCollapsed && <span className="sr-only">Perfil</span>}
          </NavLink>
          <Button variant="ghost" type="button" onClick={handleSignOut} className="flex w-full justify-start gap-3 rounded-md px-3 py-2 text-left text-sm text-sidebar-foreground hover:bg-sidebar-accent">
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && 'Terminar sessão'}
            {sidebarCollapsed && <span className="sr-only">Terminar sessão</span>}
          </Button>
          <Button type="button" variant="ghost" size="sm" className="w-full justify-start" onClick={() => setSidebarCollapsed(value => !value)} aria-label={sidebarCollapsed ? 'Expandir navegação' : 'Recolher navegação'}>
            <Menu className="h-4 w-4" />
            {!sidebarCollapsed && <span className="ml-2">Recolher</span>}
          </Button>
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
          {[
            { title: 'Módulos', items: activeModuleItems },
            { title: 'Atalhos', items: shortcutItems },
            { title: 'Gestão', items: adminItems },
            { title: 'Ajuda', items: secondaryItems },
          ].filter(group => group.items.length > 0).map(group => (
            <section key={group.title} className="space-y-1">
              <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{group.title}</p>
              {group.items.map(item => (
                <NavLink key={item.href} to={item.href} className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm', isActive ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              ))}
            </section>
          ))}
          <NavLink to="/gestao/perfil" className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm', isActive ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
            <UserCircle className="h-4 w-4" />Perfil
          </NavLink>
          <Button variant="ghost" type="button" onClick={() => setDark(value => !value)} className="flex min-h-11 w-full justify-start gap-3 rounded-md px-3 py-2.5 text-left text-sm hover:bg-muted">
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {dark ? 'Modo claro' : 'Modo escuro'}
          </Button>
          <Button variant="ghost" type="button" onClick={handleSignOut} className="flex min-h-11 w-full justify-start gap-3 rounded-md px-3 py-2.5 text-left text-sm text-destructive hover:bg-muted">
            <LogOut className="h-4 w-4" />Terminar sessão
          </Button>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-b border-border bg-background px-3 py-2 md:px-4">
          <div className="min-w-0 flex-1 md:hidden">
            <p className="truncate text-sm font-semibold">{workspace?.name ?? 'FKT · Espaço de trabalho'}</p>
          </div>
          <div className="hidden flex-1 md:block">
            <p className="text-sm font-medium text-muted-foreground">{workspace?.name ?? 'FKT · Espaço de trabalho'}</p>
          </div>
          {workspaceChoices.length > 1 && workspace && (
            <Select value={workspace.id} onValueChange={(value) => { void setWorkspace(value).catch(() => undefined); }}>
              <SelectTrigger className="h-9 w-[150px] max-w-[42vw]" aria-label="Workspace activo">
                <SelectValue placeholder="Workspace" />
              </SelectTrigger>
              <SelectContent align="end">
                {workspaceChoices.map((choice) => (
                  <SelectItem key={choice.id} value={choice.id}>{choice.name || 'Workspace sem nome'}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {demoWorkspace && (
            <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] font-bold tracking-wider text-amber-700">
              DEMO
            </span>
          )}

          <GlobalSearch />
          <AlertasBadge />
          <Button type="button" variant="ghost" size="icon" className="hidden md:inline-flex" onClick={() => setDark(value => !value)} aria-label="Alternar modo escuro">
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </header>

        <main className={cn('min-h-0 flex-1 overflow-y-auto pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0', location.pathname.startsWith('/obras') && 'works-main')}>
          <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-4 md:px-6 md:py-6">
            {location.pathname.startsWith('/obras') && <OfflineSyncStatus />}
            {children}
          </div>
          <Footer />
        </main>
      </div>

      <nav aria-label="Navegação rápida" className={cn(
        'fixed inset-x-0 bottom-0 z-30 grid border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur md:hidden',
        mobileItems.length === 1 ? 'grid-cols-2' : mobileItems.length === 2 ? 'grid-cols-3' : 'grid-cols-4'
      )}>
        {mobileItems.map(item => (
          <NavLink key={item.href} to={item.href} end={item.exact} className={linkClass(item, true)}>
            <item.icon className="h-5 w-5" />
            <span>{item.label}</span>
          </NavLink>
        ))}
        <Button variant="ghost" ref={moreTriggerRef} type="button" onClick={() => setMoreOpen(true)} aria-haspopup="dialog" aria-expanded={moreOpen} aria-controls="fkt-more-navigation" className={cn('flex h-auto min-h-14 flex-col items-center justify-center gap-1 rounded-none px-1 text-[11px] font-medium', moreOpen || moreActive ? 'text-primary' : 'text-muted-foreground')}>
          <MoreHorizontal className="h-5 w-5" />
          <span>Mais</span>
        </Button>
      </nav>
    </div>
  );
}
