import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, House, CircleHelp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';

type CampoShellProps = {
  moduleName: string;
  workspaceName?: string | null;
  onSignOut: () => void;
  children: React.ReactNode;
};

export function CampoShell({ moduleName, workspaceName, onSignOut, children }: CampoShellProps) {
  return (
    <div className="min-h-screen bg-background pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-foreground md:pb-0">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex min-h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-widest text-muted-foreground">FKT · CAMPO</p>
            <p className="truncate text-sm font-semibold">{moduleName}</p>
            {workspaceName ? <p className="truncate text-xs text-muted-foreground">{workspaceName}</p> : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link to="/campo" className="hidden min-h-11 items-center px-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline sm:inline-flex">Hoje</Link>
            <Link to="/ajuda-suporte" className="hidden min-h-11 items-center px-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline sm:inline-flex">
              Ajuda
            </Link>
            <Button type="button" variant="ghost" size="sm" className="min-h-11 px-3" onClick={onSignOut} aria-label="Terminar sessão">
              <LogOut className="mr-2 h-5 w-5" />
              <span className="hidden sm:inline">Terminar sessão</span>
            </Button>
          </div>
        </div>
      </header>
      {children}
      <nav aria-label="Navegação Campo" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="mx-auto grid min-h-16 max-w-2xl grid-cols-2 gap-2 px-3 py-2">
          <NavLink to="/campo" end className={({ isActive }) => `flex min-h-12 flex-col items-center justify-center gap-1 rounded-md text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isActive ? "text-primary" : "text-muted-foreground"}`}><House className="h-5 w-5" aria-hidden="true" />Hoje</NavLink>
          <NavLink to="/ajuda-suporte" className={({ isActive }) => `flex min-h-12 flex-col items-center justify-center gap-1 rounded-md text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isActive ? "text-primary" : "text-muted-foreground"}`}><CircleHelp className="h-5 w-5" aria-hidden="true" />Ajuda</NavLink>
        </div>
      </nav>
    </div>
  );
}

export function CampoAppLayout({ moduleName, children }: { moduleName: string; children: React.ReactNode }) {
  const { signOut } = useAuth();
  const { workspace } = useModuloActivo();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    const signedOut = await signOut();
    if (signedOut) navigate('/');
  };

  return (
    <CampoShell moduleName={moduleName} workspaceName={workspace?.name} onSignOut={() => { void handleSignOut(); }}>
      {children}
    </CampoShell>
  );
}
