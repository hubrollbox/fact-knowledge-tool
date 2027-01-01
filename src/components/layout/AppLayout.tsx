import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu, X, Layers, Scale, Sun, Moon, UserCircle, CalendarDays, CheckSquare, Building2, FolderKanban,
  Dog, Calendar, HardHat, CircleHelp, ListChecks, ClipboardCheck,
  MoreHorizontal, Home, Settings, ClipboardList, ShieldCheck, ChevronDown, ChevronRight, Wallet, Landmark, CarFront, Archive, Plus, Package, ListTodo, BookOpen, FileText
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { useFktGlobalAdmin } from '@/hooks/useFktGlobalAdmin';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { AlertasBadge } from '@/components/AlertasBadge';
import { Footer } from '@/components/layout/Footer';
import { GlobalSearch } from '@/components/search/GlobalSearch';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { OfflineSyncStatus } from '@/modules/obras/components/OfflineSyncStatus';
import { modulos } from '@/data/modulos';
import { isDemoWorkspace } from '@/lib/demoAccess';
import { supabase } from '@/integrations/supabase/client';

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
  { label: 'Agenda', href: '/agenda', icon: CalendarDays, exact: true },
];
const tasksItem: NavigationItem = { label: 'Tarefas', href: '/tarefas', icon: CheckSquare, exact: true };

const informationItems: NavigationItem[] = [
  { label: 'Entidades', href: '/entidades', icon: Building2, exact: true },
  { label: 'Produtos e serviços', href: '/produtos-servicos', icon: Package, exact: true },
  { label: 'Cofre', href: '/cofre', icon: Archive, exact: true },
];

const organizationItems: NavigationItem[] = [
  { label: 'Projectos', href: '/projetos', icon: FolderKanban, exact: true },
  { label: 'Assuntos', href: '/assuntos', icon: ClipboardList, exact: true },
];

const financePrimary: NavigationItem = { label: 'Tesouraria', href: '/finance', icon: Wallet, exact: true };
const financeLinks: NavigationItem[] = [
  { label: 'Operação', href: '/finance?tab=operacao', icon: Wallet, exact: true },
  { label: 'Contas', href: '/finance?tab=contas', icon: Building2, exact: true },
  { label: 'Banco e documentos', href: '/finance?tab=banco', icon: Landmark, exact: true },
];
const reportsItem: NavigationItem = { label: 'Relatórios', href: '/relatorios', icon: FileText, exact: true };

const moduleNavigation: Record<string, { primary: NavigationItem; links: NavigationItem[] }> = {
  obras: {
    primary: { label: 'Obras', href: '/obras', icon: HardHat, exact: true },
    links: [
      { label: 'Fila de ações', href: '/obras/acoes', icon: ListChecks, exact: true },
      { label: 'Modelos de formulários', href: '/obras/formularios', icon: ClipboardCheck, exact: true },
    ],
  },
  inspect: {
    primary: { label: 'Inspecção', href: '/inspect', icon: ClipboardCheck, exact: true },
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
    primary: { label: 'Jurídico', href: '/juridico', icon: Scale, exact: true },
    links: [],
  },
  perito: {
    primary: { label: 'Vistoria', href: '/perito', icon: ClipboardList, exact: true },
    links: [],
  },
  canil: {
    primary: { label: 'Veterinária', href: '/canil', icon: Dog, exact: true },
    links: [
      { label: 'Agenda', href: '/canil/agenda', icon: Calendar, exact: true },
      { label: 'Ocupação', href: '/canil/ocupacao', icon: Calendar, exact: true },
      { label: 'Ninhadas', href: '/canil/ninhadas', icon: Layers, exact: true },
      { label: 'Reprodução', href: '/canil/reproducao', icon: Calendar, exact: true },
    ],
  },
  compliance: {
    primary: { label: 'Conformidade', href: '/compliance', icon: ShieldCheck, exact: true },
    links: [],
  },
  fleet: {
    primary: { label: 'Frotas', href: '/fleet', icon: CarFront, exact: true },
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

function itemIsActive(pathname: string, item: NavigationItem, search = '') {
  if (item.href.startsWith('/finance?tab=')) {
    const expectedTab = new URLSearchParams(item.href.split('?')[1]).get('tab');
    return pathname === '/finance' && new URLSearchParams(search).get('tab') === expectedTab;
  }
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
  const { user } = useAuth();
  const { workspace, activeModules, isModulesError, refetchModules } = useModuloActivo();
  const { canWrite, hasOwnerAccess } = useWorkspaceRole();
  const fleetCreateCapability = useQuery({
    queryKey: ['fleet-capability', workspace?.id, 'manage_fleet', 'global-create'],
    enabled: !!workspace?.id && activeModules.includes('fleet') && canWrite,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_fleet_can', {
        _workspace_id: workspace!.id,
        _capability: 'manage_fleet',
      });
      if (error) throw error;
      return data === true;
    },
  });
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
  const moduleGroups = useMemo(() => modulos
    .filter(item => activeModules.includes(item.slug) && Boolean(moduleNavigation[item.slug]))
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
  const globalAdminItems: NavigationItem[] = isGlobalAdmin
    ? [{ label: 'Administração FKT', href: '/admin', icon: ShieldCheck, exact: true }]
    : [];
  const moduleCreateItems = useMemo(() => {
    const items: { label: string; href: string; icon: React.ElementType; group: string }[] = [];
    if (activeModules.includes('obras')) items.push({ label: 'Nova obra', href: '/obras/nova', icon: HardHat, group: 'FKT Obras' });
    if (activeModules.includes('perito')) items.push({ label: 'Novo processo de vistoria', href: '/perito#novo-processo', icon: ClipboardList, group: 'FKT Vistoria' });
    if (activeModules.includes('juridico')) items.push({ label: 'Novo processo jurídico', href: '/juridico#novo-processo', icon: Scale, group: 'FKT Jurídico' });
    if (activeModules.includes('compliance')) items.push({ label: 'Nova actividade de tratamento', href: '/compliance#nova-actividade', icon: ShieldCheck, group: 'FKT Conformidade' });
    if (activeModules.includes('canil')) {
      items.push({ label: 'Novo animal', href: '/canil/animal/novo', icon: Dog, group: 'FKT Veterinária' });
      items.push({ label: 'Nova reserva', href: '/canil/reserva/nova', icon: Calendar, group: 'FKT Veterinária' });
    }
    if (activeModules.includes('fleet') && fleetCreateCapability.data === true) {
      items.push({ label: 'Novo activo', href: '/fleet/assets?criar=activo', icon: CarFront, group: 'FKT Frotas' });
      items.push({ label: 'Nova pessoa', href: '/fleet/people?criar=pessoa', icon: UserCircle, group: 'FKT Frotas' });
      items.push({ label: 'Novo contrato', href: '/fleet/contracts?criar=contrato', icon: ClipboardCheck, group: 'FKT Frotas' });
    }
    if (activeModules.includes('inspect')) {
      items.push({ label: 'Novo cliente', href: '/inspect?criar=cliente', icon: Building2, group: 'FKT Inspecção' });
      items.push({ label: 'Novo estabelecimento', href: '/inspect?criar=estabelecimento', icon: ClipboardCheck, group: 'FKT Inspecção' });
      items.push({ label: 'Nova relação cliente / estabelecimento', href: '/inspect?criar=relacao', icon: Layers, group: 'FKT Inspecção' });
    }
    return items;
  }, [activeModules, fleetCreateCapability.data]);
  const moduleCreateGroups = useMemo(() => {
    const groups = new Map<string, typeof moduleCreateItems>();
    moduleCreateItems.forEach(item => {
      groups.set(item.group, [...(groups.get(item.group) ?? []), item]);
    });
    return Array.from(groups.entries()).map(([label, items]) => ({ label, items }));
  }, [moduleCreateItems]);
  const allModuleItems = moduleGroups.flatMap(group => [group.primary, ...group.links]);
  const allSecondaryItems = [...workItems, tasksItem, ...informationItems, ...organizationItems, financePrimary, ...financeLinks, reportsItem, ...allModuleItems, ...globalAdminItems];
  const moreActive = allSecondaryItems.some(item => itemIsActive(location.pathname, item, location.search));
  const [openModules, setOpenModules] = useState<string[]>([]);
  const toggleModule = (slug: string) => setOpenModules(current =>
    current.includes(slug) ? current.filter(item => item !== slug) : [...current, slug]
  );

  useEffect(() => {
    const path = location.pathname;
    const groups: string[] = [];

    if (workItems.some(item => itemIsActive(path, item)) || itemIsActive(path, tasksItem)) groups.push('work');
    if (informationItems.some(item => itemIsActive(path, item))) groups.push('information');
    if (organizationItems.some(item => itemIsActive(path, item))) groups.push('organization');
    if (path === '/finance' || path === '/relatorios') groups.push('finance');

    const activeModule = moduleGroups.find(group =>
      path === group.primary.href || path.startsWith(`${group.primary.href}/`)
    );
    if (activeModule) groups.push(activeModule.slug);
    if (path === '/gestao' || path.startsWith('/gestao/')) groups.push('workspace');

    setOpenModules(groups);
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

  const linkClass = (item: NavigationItem, compact = false) => ({ isActive }: { isActive: boolean }) => {
    const active = item.href.startsWith('/finance?tab=') ? itemIsActive(location.pathname, item, location.search) : isActive || itemIsActive(location.pathname, item, location.search);
    return cn(
      'flex items-center rounded-md text-sm font-medium transition-colors',
      compact ? 'min-h-11 flex-col justify-center gap-1 px-1 text-[11px]' : 'gap-3 px-3 py-2.5',
      active
        ? 'bg-primary text-primary-foreground'
        : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
    );
  };

  const DesktopLink = ({ item }: { item: NavigationItem }) => {
    const active = itemIsActive(location.pathname, item, location.search);
    return (
    <NavLink to={item.href} end={item.exact} title={item.label} className={linkClass(item)}>
      <item.icon className="h-4 w-4 shrink-0" />
      {!sidebarCollapsed && (item.href === '/dashboard' ? (
        <span className="flex min-w-0 flex-col leading-tight">
          <span>{item.label}</span>
          <span className={cn('text-[10px] font-normal', active ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{currentDateLabel}</span>
        </span>
      ) : <span className="truncate">{item.label}</span>)}
      {sidebarCollapsed && <span className="sr-only">{item.label}</span>}
    </NavLink>
    );
  };


  return (
    <div className={cn(
      'flex h-dvh flex-col overflow-hidden bg-background',
      location.pathname.startsWith('/obras') && 'fkt-works-theme',
      location.pathname.startsWith('/canil') && 'fkt-vet-theme',
      location.pathname.startsWith('/juridico') && 'fkt-lex-theme',
      location.pathname.startsWith('/inspect') && 'fkt-inspect-theme',
      location.pathname.startsWith('/perito') && 'fkt-perito-theme',
      location.pathname.startsWith('/fleet') && 'fkt-fleet-theme'
    )}>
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
    {canWrite && <DropdownMenu>
      <DropdownMenuTrigger asChild><Button type="button" size="default" className="h-10 gap-2 px-4 font-semibold shadow-sm ring-1 ring-primary/20 hover:shadow-md" aria-label="Criar novo registo"><Plus className="h-5 w-5" /><span>Criar</span></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(72rem,calc(100vw-1.5rem))] p-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <section className="min-w-0 space-y-1" aria-label="Criações Core">
            <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Core</p>
            <DropdownMenuItem onSelect={() => navigate('/tarefas#nova-tarefa')}><ListTodo className="mr-2 h-4 w-4" />Tarefa</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/entidades#nova-entidade')}><Building2 className="mr-2 h-4 w-4" />Entidade</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/produtos-servicos#novo-artigo')}><Package className="mr-2 h-4 w-4" />Produto ou serviço</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/projetos#novo-projecto')}><FolderKanban className="mr-2 h-4 w-4" />Projecto</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/assuntos#novo-assunto')}><BookOpen className="mr-2 h-4 w-4" />Assunto</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/dashboard#nova-contagem')}><CalendarDays className="mr-2 h-4 w-4" />Contagem decrescente</DropdownMenuItem>
          </section>
          {hasOwnerAccess && <section className="min-w-0 space-y-1" aria-label="Organização e perfis">
            <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organização e perfis</p>
            <DropdownMenuItem onSelect={() => navigate('/gestao#workspace-team')}><UserCircle className="mr-2 h-4 w-4" />Convidar utilizador / atribuir perfil</DropdownMenuItem>
          </section>}
          {moduleCreateGroups.map(group => <section key={group.label} className="min-w-0 space-y-1" aria-label={`Criações ${group.label}`}>
            <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.label}</p>
            {group.items.map(item => (
              <DropdownMenuItem key={item.href} onSelect={() => navigate(item.href)}>
                <item.icon className="mr-2 h-4 w-4" />{item.label}
              </DropdownMenuItem>
            ))}
          </section>)}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>}
    <GlobalSearch />
    <AlertasBadge />
    <Button asChild type="button" variant="ghost" size="icon" aria-label="Suporte" title="Suporte">
      <NavLink to="/ajuda-suporte"><CircleHelp className="h-4 w-4" /></NavLink>
    </Button>
    <Button asChild type="button" variant="ghost" size="icon" aria-label="Definições" title="Definições">
      <NavLink to="/definicoes"><Settings className="h-4 w-4" /></NavLink>
    </Button>
    <Button asChild type="button" variant="ghost" size="icon" aria-label="Perfil" title="Perfil" className="rounded-full">
      <NavLink to="/gestao/perfil">
        <Avatar className="h-8 w-8">
          <AvatarImage src={String(user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '')} alt="Fotografia do perfil" />
          <AvatarFallback className="text-xs">{user?.email?.slice(0, 1).toUpperCase() || <UserCircle className="h-4 w-4" />}</AvatarFallback>
        </Avatar>
      </NavLink>
    </Button>
    <Button type="button" variant="ghost" size="icon" aria-label={dark ? 'Mudar para modo claro' : 'Mudar para modo escuro'} title={dark ? 'Modo claro' : 'Modo escuro'} onClick={() => setDark(value => !value)}>
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  </div>
</header>
      <div className="flex min-h-0 flex-1 overflow-hidden">
      <aside className={cn(
        'hidden md:flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200',
        sidebarCollapsed ? 'w-16' : 'w-60'
      )}>
        <nav aria-label="Navegação principal" className="flex-1 space-y-1 overflow-y-auto p-3">
          <section aria-label="Trabalho e registos" className="space-y-1">
            <DesktopLink item={homeItem} />
            <div className="flex min-w-0 items-center gap-1">
              <NavLink to={workItems[0].href} end={workItems[0].exact} title="Agenda" className={cn('flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground', itemIsActive(location.pathname, workItems[0]) ? 'bg-primary text-primary-foreground' : 'text-sidebar-foreground')}>
                <CalendarDays className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">Agenda</span>}
              </NavLink>
              {!sidebarCollapsed && <Button type="button" variant="ghost" size="icon" onClick={() => toggleModule("work")} aria-expanded={openModules.includes("work")} aria-label={openModules.includes("work") ? "Recolher Agenda" : "Expandir Agenda"} className="ml-auto h-8 w-8 shrink-0">
                {openModules.includes("work") ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              </Button>}
            </div>
            {openModules.includes("work") && !sidebarCollapsed && <div className="ml-4 space-y-1 border-l border-sidebar-border pl-3"><DesktopLink item={tasksItem} /></div>}
            <div className="flex w-full min-w-0 flex-1 flex-row items-center gap-1"><NavLink to={informationItems[0].href} title="Registos" className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"><Building2 className="h-4 w-4 shrink-0" />{!sidebarCollapsed && <span className="truncate">Registos</span>}</NavLink><Button type="button" variant="ghost" size="icon" onClick={() => toggleModule("information")} aria-expanded={openModules.includes("information")} aria-label="Expandir ou recolher Registos" className="ml-auto h-8 w-8 shrink-0">{openModules.includes("information") ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}</Button></div>
            {openModules.includes("information") && informationItems.map(item => <DesktopLink key={item.href} item={item} />)}
            <div className="flex w-full min-w-0 flex-1 flex-row items-center gap-1"><NavLink to={organizationItems[0].href} title="Trabalho" className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"><FolderKanban className="h-4 w-4 shrink-0" />{!sidebarCollapsed && <span className="truncate">Trabalho</span>}</NavLink><Button type="button" variant="ghost" size="icon" onClick={() => toggleModule("organization")} aria-expanded={openModules.includes("organization")} aria-label="Expandir ou recolher Trabalho" className="ml-auto h-8 w-8 shrink-0">{openModules.includes("organization") ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}</Button></div>
            {openModules.includes("organization") && organizationItems.map(item => <DesktopLink key={item.href} item={item} />)}
            <section className="space-y-1">
              <div className="flex min-w-0 items-center gap-1">
                <NavLink to={financePrimary.href} end={financePrimary.exact} title={financePrimary.label} className={cn('flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors', location.pathname === '/finance' ? 'bg-primary text-primary-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground')}>
                  <financePrimary.icon className="h-4 w-4 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{financePrimary.label}</span>}
                </NavLink>
                {!sidebarCollapsed && <Button type="button" variant="ghost" size="icon" onClick={() => toggleModule('finance')} aria-expanded={openModules.includes('finance')} aria-label={openModules.includes('finance') ? 'Recolher Tesouraria' : 'Expandir Tesouraria'} className="h-8 w-8 shrink-0">
                  {openModules.includes('finance') ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                </Button>}
              </div>
              {openModules.includes('finance') && !sidebarCollapsed && <div className="ml-4 space-y-1 border-l border-sidebar-border pl-3">
                {financeLinks.map(item => <DesktopLink key={item.href} item={item} />)}
              </div>}
              <DesktopLink item={reportsItem} />
            </section>
          </section>
          {moduleGroups.length > 0 && (
            <>
              <div className="my-3 border-t border-sidebar-border" />
              {!sidebarCollapsed && <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Módulos</p>}
              {moduleGroups.map(group => {
                const expanded = openModules.includes(group.slug);
                const active = itemIsActive(location.pathname, group.primary, location.search) || group.links.some(item => itemIsActive(location.pathname, item, location.search));
                return (
                  <section key={group.slug} className={cn('space-y-1', group.themeClass)}>
                    <div className="flex w-full min-w-0 items-center gap-1">
                      <NavLink to={group.primary.href} title={group.label} className={cn('flex h-11 min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md border border-primary/20 bg-primary/[0.06] px-3 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-primary/10', sidebarCollapsed && 'justify-center px-2', active && 'border-primary/40 bg-primary/10')}>
                        <group.primary.icon className="h-4 w-4 shrink-0 text-primary" />
                        {!sidebarCollapsed && <span className="min-w-0 flex-1 truncate">{group.label}</span>}
                        {sidebarCollapsed && <span className="sr-only">{group.label}</span>}
                      </NavLink>
                      {!sidebarCollapsed && (group.links.length > 0 ? (
                        <Button type="button" variant="ghost" size="icon" onClick={() => toggleModule(group.slug)} aria-expanded={expanded} aria-label={expanded ? 'Recolher ' + group.label : 'Expandir ' + group.label} className="h-8 w-8 shrink-0">
                          {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        </Button>
                      ) : <span aria-hidden="true" className="h-8 w-8 shrink-0" />)}
                    </div>
                    {group.links.length > 0 && expanded && (
                      <div className="ml-4 space-y-1 border-l border-sidebar-border pl-3">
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
            <div className="flex min-w-0 items-center gap-1">
              <NavLink to={workItems[0].href} end={workItems[0].exact} className={({ isActive }) => cn('flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors', isActive || itemIsActive(location.pathname, workItems[0]) ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted')}>
                <CalendarDays className="h-4 w-4" />Agenda
              </NavLink>
              <Button type="button" variant="ghost" size="icon" onClick={() => toggleModule("work")} aria-expanded={openModules.includes("work")} aria-label={openModules.includes("work") ? "Recolher Agenda" : "Expandir Agenda"} className="ml-auto h-8 w-8 shrink-0">
                {openModules.includes("work") ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              </Button>
            </div>
            {openModules.includes("work") && <div className="ml-4 space-y-1 border-l border-border pl-3">
              <NavLink to={tasksItem.href} end={tasksItem.exact} className={({ isActive }) => cn('flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm', isActive || itemIsActive(location.pathname, tasksItem) ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                <tasksItem.icon className="h-4 w-4" />{tasksItem.label}
              </NavLink>
            </div>}
            <div className="flex flex-row items-center gap-1"><NavLink to={informationItems[0].href} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"><Building2 className="h-4 w-4" />Registos</NavLink><Button type="button" variant="ghost" size="icon" onClick={() => toggleModule("information")} aria-expanded={openModules.includes("information")} aria-label="Expandir ou recolher Registos" className="ml-auto h-8 w-8 shrink-0">{openModules.includes("information") ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}</Button></div>
            {openModules.includes("information") && informationItems.map(item => (
              <NavLink key={item.href} to={item.href} end={item.exact}
                className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm', isActive || itemIsActive(location.pathname, item, location.search) ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                <item.icon className="h-4 w-4" />{item.label}
              </NavLink>
            ))}
            <div className="flex flex-row items-center gap-1"><NavLink to={organizationItems[0].href} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"><FolderKanban className="h-4 w-4" />Trabalho</NavLink><Button type="button" variant="ghost" size="icon" onClick={() => toggleModule("organization")} aria-expanded={openModules.includes("organization")} aria-label="Expandir ou recolher Trabalho" className="ml-auto h-8 w-8 shrink-0">{openModules.includes("organization") ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}</Button></div>
            {openModules.includes("organization") && organizationItems.map(item => (
              <NavLink key={item.href} to={item.href} end={item.exact}
                className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm', isActive || itemIsActive(location.pathname, item, location.search) ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                <item.icon className="h-4 w-4" />{item.label}
              </NavLink>
            ))}
            <div className="flex flex-row items-center gap-1">
              <NavLink to={financePrimary.href} end={financePrimary.exact} className={({ isActive }) => cn('flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium', isActive || location.pathname === '/finance' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                <financePrimary.icon className="h-4 w-4" />{financePrimary.label}
              </NavLink>
              <Button type="button" variant="ghost" size="icon" onClick={() => toggleModule('finance')} aria-expanded={openModules.includes('finance')} aria-label={openModules.includes('finance') ? 'Recolher Tesouraria' : 'Expandir Tesouraria'} className="ml-auto h-8 w-8 shrink-0">
                {openModules.includes('finance') ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              </Button>
            </div>
            {openModules.includes('finance') && <div className="ml-4 space-y-1 border-l border-border pl-3">
              {financeLinks.map(item => <NavLink key={item.href} to={item.href} end={item.exact} className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm', (item.href.startsWith('/finance?tab=') ? itemIsActive(location.pathname, item, location.search) : isActive || itemIsActive(location.pathname, item, location.search)) ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}><item.icon className="h-4 w-4" />{item.label}</NavLink>)}
            </div>}
            <NavLink to={reportsItem.href} end={reportsItem.exact} className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm', isActive || itemIsActive(location.pathname, reportsItem, location.search) ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}><reportsItem.icon className="h-4 w-4" />{reportsItem.label}</NavLink>
          </section>
          {moduleGroups.length > 0 && (
            <section aria-label="Módulos activos" className="space-y-1 border-t border-border pt-3">
              <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Módulos</p>
              {moduleGroups.map(group => {
                const expanded = openModules.includes(group.slug);
                const active = itemIsActive(location.pathname, group.primary, location.search) || group.links.some(item => itemIsActive(location.pathname, item, location.search));
                return (
                  <section key={group.slug} className={cn('space-y-1', group.themeClass)}>
                    <div className="flex w-full min-w-0 items-center gap-1">
                      <NavLink to={group.primary.href} end={group.primary.exact} className={({ isActive }) => cn('flex h-11 min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md border border-primary/20 bg-primary/[0.06] px-3 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-primary/10', isActive || active ? 'border-primary/40 bg-primary/10' : '')}>
                        <group.primary.icon className="h-4 w-4 shrink-0 text-primary" />
                        <span className="min-w-0 flex-1 truncate">{group.label}</span>
                      </NavLink>
                      {group.links.length > 0 ? (
                        <Button type="button" variant="ghost" size="icon" onClick={() => toggleModule(group.slug)} aria-expanded={expanded} aria-label={expanded ? 'Recolher ' + group.label : 'Expandir ' + group.label} className="h-8 w-8 shrink-0">
                          {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        </Button>
                      ) : <span aria-hidden="true" className="h-8 w-8 shrink-0" />}
                    </div>
                    {group.links.length > 0 && expanded && (
                      <div className="ml-4 space-y-1 border-l border-border pl-3">
                        {group.links.map(item => (
                          <NavLink key={item.href} to={item.href} end={item.exact} className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm', isActive || itemIsActive(location.pathname, item, location.search) ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                            <item.icon className="h-4 w-4 shrink-0" />{item.label}
                          </NavLink>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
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
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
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
      </div>

      <nav aria-label="Navegação rápida" className={cn('fixed inset-x-0 bottom-0 z-30 grid border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur md:hidden', 'grid-cols-4')}>
        <NavLink to={homeItem.href} end={homeItem.exact} className={linkClass(homeItem, true)}>
          <homeItem.icon className="h-5 w-5" />
          <span>Hoje</span>
        </NavLink>
        <NavLink to="/agenda" end className={linkClass(workItems[0], true)}>
          <CalendarDays className="h-5 w-5" />
          <span>Agenda</span>
        </NavLink>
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