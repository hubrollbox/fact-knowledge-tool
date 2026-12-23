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
          <Button asChild variant="ghost" size="sm"><Link to="/#core">Plataforma</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/modulos">Módulos</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/aplicacoes/addons">Add-ons</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/sobre">Sobre</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/precos">Preços</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/ajuda-suporte">Suporte</Link></Button>
          {!user && <Button asChild variant="outline" size="sm" className="border-primary/60 font-semibold"><Link to="/login">Entrar</Link></Button>}
          {user && <Button asChild size="sm"><Link to="/dashboard">Abrir aplicação</Link></Button>}
        </nav>
      </div>
    </header>
  );
}
