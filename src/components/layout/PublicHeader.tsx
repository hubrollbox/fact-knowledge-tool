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
          <div className="group relative">
            <Button asChild variant="ghost" size="sm">
              <Link to="/#core" aria-haspopup="true">Plataforma</Link>
            </Button>
            <div className="absolute left-0 top-full z-50 hidden min-w-36 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md group-hover:block group-focus-within:block max-md:static max-md:block max-md:min-w-0 max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:pl-3 max-md:shadow-none">
              <Link to="/sobre" className="block rounded-sm px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none">Sobre</Link>
            </div>
          </div>
          <div className="group relative">
            <Button asChild variant="ghost" size="sm">
              <Link to="/modulos" aria-haspopup="true">Aplicações</Link>
            </Button>
            <div className="absolute left-0 top-full z-50 hidden min-w-36 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md group-hover:block group-focus-within:block max-md:static max-md:block max-md:min-w-0 max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:pl-3 max-md:shadow-none">
              <Link to="/aplicacoes/addons" className="block rounded-sm px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none">Add-ons</Link>
            </div>
          </div>
          <Button asChild variant="ghost" size="sm"><Link to="/guias">Guias</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/precos">Preços</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/ajuda-suporte">Suporte</Link></Button>
          {!user && <Button asChild variant="outline" size="sm" className="border-primary/60 font-semibold"><Link to="/login">Entrar</Link></Button>}
          {user && <Button asChild size="sm"><Link to="/dashboard">Abrir aplicação</Link></Button>}
        </nav>
      </div>
    </header>
  );
}
