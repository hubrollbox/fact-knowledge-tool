import { Link, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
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
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex min-h-14 w-full max-w-5xl items-center justify-between gap-3 px-4 py-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-widest text-muted-foreground">FKT · CAMPO</p>
            <p className="truncate text-sm font-semibold">{moduleName}</p>
            {workspaceName ? <p className="truncate text-xs text-muted-foreground">{workspaceName}</p> : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link to="/campo/hoje" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Hoje</Link>
            <Link to="/ajuda-suporte" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Ajuda
            </Link>
            <Button type="button" variant="ghost" size="sm" onClick={onSignOut} aria-label="Terminar sessão">
              <LogOut className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Terminar sessão</span>
            </Button>
          </div>
        </div>
      </header>
      {children}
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
