import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';

export function PublicHeader() {
  const { user } = useAuth();
  return (
    <header className="border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3">
        <Link to="/" className="text-lg font-bold tracking-tight" aria-label="FKT — Fact Knowledge Tool">FKT</Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm" aria-label="Navegação principal">
          <details className="group relative">
            <summary className="list-none cursor-pointer [&::-webkit-details-marker]:hidden">
              <span className="inline-flex h-8 items-center rounded-md px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Plataforma
              </span>
            </summary>
            <div className="absolute left-0 top-full z-50 mt-1 min-w-44 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md">
              <Link to="/#core" className="block rounded-sm px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none">Visão geral</Link>
              <Link to="/sobre" className="block rounded-sm px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none">Sobre</Link>
            </div>
          </details>
          <details className="group relative">
            <summary className="list-none cursor-pointer [&::-webkit-details-marker]:hidden">
              <span className="inline-flex h-8 items-center rounded-md px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Aplicações
              </span>
            </summary>
            <div className="absolute left-0 top-full z-50 mt-1 min-w-44 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md">
              <Link to="/modulos" className="block rounded-sm px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none">Ver aplicações</Link>
              <Link to="/aplicacoes/addons" className="block rounded-sm px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none">Add-ons</Link>
            </div>
          </details>
          <Button asChild variant="ghost" size="sm"><Link to="/precos">Preços</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/ajuda-suporte">Suporte</Link></Button>
          {!user && <Button asChild variant="outline" size="sm" className="border-primary/60 font-semibold"><Link to="/login">Entrar</Link></Button>}
          {user && <Button asChild size="sm"><Link to="/dashboard">Abrir aplicação</Link></Button>}
        </nav>
      </div>
    </header>
  );
}
