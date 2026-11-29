import { useState, useEffect } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, ChevronDown, ChevronRight, LogOut, Menu, X, Layers, Scale, Sun, Moon, UserCircle, Dog, Code, Calendar, BarChart3, HardHat, LifeBuoy, ListChecks, ClipboardList, ClipboardCheck
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertasBadge } from '@/components/AlertasBadge';
import { Footer } from '@/components/layout/Footer';
import { GlobalSearch } from '@/components/search/GlobalSearch';
import { OfflineSyncStatus } from '@/modules/obras/components/OfflineSyncStatus';

interface NavItem {
  label: string;
  href?: string;
  icon: React.ElementType;
  children?: NavItem[];
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Módulos', href: '/modulos', icon: Layers },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { label: 'Ajuda e Suporte', href: '/ajuda-suporte', icon: LifeBuoy },
];

function NavItemComponent({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const location = useLocation();
  const [open, setOpen] = useState(() => {
    if (!item.children) return false;
    return item.children.some(c => c.href && location.pathname.startsWith(c.href === '/' ? '/x' : c.href));
  });

  const isActive = (href?: string) => {
    if (!href) return false;
    if (href === '/dashboard') return location.pathname === '/dashboard';
    return location.pathname.startsWith(href);
  };

  if (item.children) {
    return (
      <div>
        <div
          className={cn(
            'w-full flex items-center gap-1 rounded-md transition-colors',
            open && 'bg-sidebar-accent'
          )}
        >
          {item.href ? (
            <Link
              to={item.href}
              className={cn(
                'flex flex-1 items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                isActive(item.href)
                  ? 'bg-primary text-primary-foreground'
                  : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="flex-1 text-left">{item.label}</span>}
            </Link>
          ) : (
            <button
              onClick={() => setOpen(!open)}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="flex-1 text-left">{item.label}</span>}
            </button>
          )}
          {!collapsed && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setOpen(!open)}
              className="h-8 w-8 text-sidebar-foreground hover:bg-sidebar-accent"
              aria-label={`Alternar submenu ${item.label}`}
            >
              {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            </Button>
          )}
        </div>
        {open && !collapsed && (
          <div className="ml-4 mt-1 space-y-1 border-l border-sidebar-border pl-3">
            {item.children.map(child => (
              <Link
                key={child.href}
                to={child.href!}
                className={cn(
                  'flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors',
                  isActive(child.href)
                    ? 'bg-primary text-primary-foreground font-medium'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                )}
              >
                <child.icon className="h-4 w-4 shrink-0" />
                <span>{child.label}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      to={item.href!}
      className={cn(
        'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
        isActive(item.href)
          ? 'bg-primary text-primary-foreground'
          : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
      )}
    >
      <item.icon className="h-4 w-4 shrink-0" />
      {!collapsed && <span>{item.label}</span>}
    </Link>
  );
}

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user, signOut } = useAuth();
  const { workspace, workspaceChoices, setWorkspace, moduloSlug, moduloActivo } = useModuloActivo();
  const dynamicNavItems: NavItem[] = [
    ...navItems,
    ...(moduloSlug === 'juridico'
      ? [{ label: 'FKT Lex', href: '/juridico', icon: Scale } as NavItem]
      : []),
    ...(moduloSlug === 'canil'
      ? [{
          label: 'FKT Vet', href: '/canil', icon: Dog, children: [
            { label: 'Agenda', href: '/canil/agenda', icon: Calendar },
          ],
        } as NavItem]
      : []),
    ...(moduloSlug === 'obras'
      ? [{ label: 'FKT Works', href: '/obras', icon: HardHat } as NavItem]
      : []),
    ...(moduloSlug === 'dev'
      ? [{ label: 'FKT Dev', href: '/dev', icon: Code } as NavItem]
      : []),
    ...((moduloSlug as string) === 'inspect'
      ? [{ label: 'FKT Inspect', href: '/inspect', icon: ClipboardCheck } as NavItem]
      : []),
  ];
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('fkt-theme') === 'dark' ||
        (!localStorage.getItem('fkt-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    return false;
  });

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
      localStorage.setItem('fkt-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('fkt-theme', 'light');
    }
  }, [dark]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const SidebarContent = ({ collapsed }: { collapsed: boolean }) => (
    <div className="flex flex-col h-full">
      <div className={cn(
        'flex items-center gap-3 px-4 py-5 border-b border-sidebar-border',
        collapsed && 'justify-center px-2'
      )}>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary shrink-0">
          <Layers className="h-4 w-4 text-primary-foreground" />
        </div>
        {!collapsed && (
          <div>
            <p className="text-sm font-bold text-sidebar-foreground tracking-wider">FKT</p>
            <p className="text-xs text-muted-foreground">Factual Knowledge Tool</p>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {dynamicNavItems.map(item => (
          <NavItemComponent key={item.label} item={item} collapsed={collapsed} />
        ))}
      </nav>

      <div className={cn(
        'border-t border-sidebar-border p-3',
        collapsed && 'flex flex-col items-center gap-2'
      )}>
        {!collapsed && (
          <p className="text-xs text-muted-foreground mb-2 truncate px-1">{user?.email}</p>
        )}
        <Button
          asChild
          variant="ghost"
          size={collapsed ? 'icon' : 'sm'}
          className="w-full text-muted-foreground hover:text-foreground"
        >
          <Link to="/gestao/perfil">
            <UserCircle className="h-4 w-4" />
            {!collapsed && <span className="ml-2">Perfil</span>}
          </Link>
        </Button>
        <Button
          variant="ghost"
          size={collapsed ? 'icon' : 'sm'}
          onClick={handleSignOut}
          className="w-full text-muted-foreground hover:text-foreground"
        >
          <LogOut className="h-4 w-4" />
          {!collapsed && <span className="ml-2">Sair</span>}
        </Button>
      </div>
    </div>
  );

  return (
    <div className={cn(
      "flex h-screen overflow-hidden bg-background",
      moduloSlug === "obras" && "fkt-works-theme",
      moduloSlug === "canil" && "fkt-vet-theme",
      moduloSlug === "dev" && "fkt-dev-theme",
      location.pathname.startsWith("/juridico") && "fkt-lex-theme",
      location.pathname.startsWith("/inspect") && "fkt-inspect-theme"
    )}>
      <aside className={cn(
        'hidden md:flex flex-col bg-sidebar border-r border-sidebar-border transition-all duration-300 shrink-0',
        sidebarCollapsed ? 'w-16' : 'w-60'
      )}>
        <SidebarContent collapsed={sidebarCollapsed} />
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={cn(
        'fixed inset-y-0 left-0 z-50 flex flex-col w-72 bg-sidebar border-r border-sidebar-border md:hidden transition-transform duration-300',
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div id="fkt-mobile-navigation" className="flex min-h-0 flex-1 flex-col">
          <SidebarContent collapsed={false} />
        </div>
      </aside>

      <div className="flex flex-col flex-1 overflow-hidden">
        <header className="flex h-14 items-center border-b border-border bg-background px-4 gap-3 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className={cn("md:hidden", moduloSlug === 'obras' && "hidden")}
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileOpen}
            aria-controls="fkt-mobile-navigation"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="hidden md:flex"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          >
            <Menu className="h-5 w-5" />
          </Button>

          <div className="flex-1" />
          <GlobalSearch />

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
          {moduloActivo && (
            <Button asChild variant="outline" size="sm" className="hidden max-w-[150px] md:flex">
              <Link to="/modulos" title="Alterar módulo activo">
                <Layers className="mr-2 h-4 w-4 shrink-0" />
                <span className="truncate">{moduloActivo.nome}</span>
              </Link>
            </Button>
          )}
          <AlertasBadge />

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDark(d => !d)}
            className="hidden md:flex"
            aria-label="Alternar modo escuro"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </header>

        <main className={cn("flex-1 overflow-y-auto", moduloSlug === 'obras' && "pb-20 md:pb-0")}>
          {moduloSlug === 'obras' && <div className="px-4 pt-3"><OfflineSyncStatus /></div>}
          {children}
        </main>
        <Footer />
      </div>

      {moduloSlug === 'obras' && (
        <nav
          aria-label="Navegação rápida FKT Works"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur md:hidden"
        >
          <NavLink
            to="/obras"
            className={() => cn(
              "flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium",
              location.pathname.startsWith("/obras") &&
                !location.pathname.startsWith("/obras/acoes") &&
                !location.pathname.startsWith("/obras/formularios")
                ? "text-primary"
                : "text-muted-foreground"
            )}
          >
            <HardHat className="h-5 w-5" />
            <span>Obras</span>
          </NavLink>
          <NavLink
            to="/obras/acoes"
            className={({ isActive }) => cn("flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium", isActive ? "text-primary" : "text-muted-foreground")}
          >
            <ListChecks className="h-5 w-5" />
            <span>Ações</span>
          </NavLink>
          <NavLink
            to="/obras/formularios"
            className={({ isActive }) => cn("flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium", isActive ? "text-primary" : "text-muted-foreground")}
          >
            <ClipboardList className="h-5 w-5" />
            <span>Formulários</span>
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
            className="flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground"
          >
            <Menu className="h-5 w-5" />
            <span>Menu</span>
          </button>
        </nav>
      )}
    </div>
  );
}
