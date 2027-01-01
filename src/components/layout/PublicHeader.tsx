import { Link } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useAuth } from '@/contexts/AuthContext';

export function PublicHeader() {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="shrink-0 text-lg font-bold tracking-tight" aria-label="FKT — Gestão técnica com evidência">FKT</Link>
        <nav className="hidden items-center gap-1 text-sm md:flex" aria-label="Navegação principal">
          <div className="group relative">
            <Button asChild variant="ghost" size="sm"><Link to="/#core" aria-haspopup="true">Plataforma</Link></Button>
            <div className="absolute left-0 top-full z-50 hidden min-w-36 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md group-hover:block group-focus-within:block">
              <Link to="/sobre" className="block rounded-sm px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none">Sobre</Link>
              <Link to="/como-funciona" className="block rounded-sm px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none">Como funciona</Link>
              <Link to="/novidades" className="block rounded-sm px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none">Disponibilidade</Link>
              <div className="group/portal relative">
                <Link to="/portal-info" className="block rounded-sm px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none">Portal</Link>
                <div className="absolute left-full top-0 hidden min-w-40 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md group-hover/portal:block group-focus-within/portal:block">
                  <Link to="/portal" className="block rounded-sm px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none">Aceder ao Portal</Link>
                </div>
              </div>
            </div>
          </div>
          <div className="group relative">
            <Button asChild variant="ghost" size="sm"><Link to="/aplicacoes" aria-haspopup="true">Aplicações</Link></Button>
            <div className="absolute left-0 top-full z-50 hidden min-w-36 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md group-hover:block group-focus-within:block">
              <Link to="/aplicacoes/addons" className="block rounded-sm px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none">Add-ons</Link>
            </div>
          </div>
          <div className="group relative">
            <Button asChild variant="ghost" size="sm"><Link to="/precos" aria-haspopup="true">Preços</Link></Button>
            <div className="absolute left-0 top-full z-50 hidden min-w-44 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md group-hover:block group-focus-within:block">
              <Link to="/precos/programa-fundador" className="block rounded-sm px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none">Programa Fundador</Link>
            </div>
          </div>
          <Button asChild variant="ghost" size="sm"><Link to="/downloads">Downloads</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/ajuda-suporte">Ajuda e suporte</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/contacto">Contacto</Link></Button>
          {!user && <Button asChild variant="outline" size="sm" className="border-primary/60 font-semibold"><Link to="/login">Entrar</Link></Button>}
          {user && <Button asChild size="sm"><Link to="/dashboard">Abrir aplicação</Link></Button>}
        </nav>
        <div className="flex items-center gap-2 md:hidden">
          {!user && <Button asChild variant="outline" size="sm" className="border-primary/60 font-semibold"><Link to="/login">Entrar</Link></Button>}
          {user && <Button asChild size="sm"><Link to="/dashboard">Abrir aplicação</Link></Button>}
          <Sheet>
            <SheetTrigger asChild><Button type="button" variant="outline" size="icon" aria-label="Abrir menu"><Menu className="h-5 w-5" /></Button></SheetTrigger>
            <SheetContent side="right" className="w-[min(20rem,88vw)]">
              <SheetHeader className="mb-6 text-left"><SheetTitle>Menu FKT</SheetTitle></SheetHeader>
              <nav className="flex flex-col gap-1" aria-label="Navegação móvel">
                <SheetClose asChild><Link to="/#core" className="rounded-md px-3 py-3 text-sm font-medium hover:bg-accent">Plataforma</Link></SheetClose>
                <SheetClose asChild><Link to="/sobre" className="rounded-md py-2 pl-6 text-sm text-muted-foreground hover:bg-accent">Sobre</Link></SheetClose>
                <SheetClose asChild><Link to="/como-funciona" className="rounded-md py-2 pl-6 text-sm text-muted-foreground hover:bg-accent">Ver como funciona</Link></SheetClose>
                <SheetClose asChild><Link to="/novidades" className="rounded-md py-2 pl-6 text-sm text-muted-foreground hover:bg-accent">Novidades</Link></SheetClose>
                <SheetClose asChild><Link to="/portal-info" className="rounded-md py-2 pl-6 text-sm text-muted-foreground hover:bg-accent">Portal</Link></SheetClose>
                <SheetClose asChild><Link to="/portal" className="rounded-md py-2 pl-10 text-sm text-muted-foreground hover:bg-accent">Aceder ao Portal</Link></SheetClose>
                <SheetClose asChild><Link to="/aplicacoes" className="rounded-md px-3 py-3 text-sm font-medium hover:bg-accent">Aplicações</Link></SheetClose>
                <SheetClose asChild><Link to="/aplicacoes/addons" className="rounded-md py-2 pl-6 text-sm text-muted-foreground hover:bg-accent">Add-ons</Link></SheetClose>
                <SheetClose asChild><Link to="/precos" className="rounded-md px-3 py-3 text-sm font-medium hover:bg-accent">Preços</Link></SheetClose>
                <SheetClose asChild><Link to="/precos/programa-fundador" className="rounded-md py-2 pl-6 text-sm text-muted-foreground hover:bg-accent">Programa Fundador</Link></SheetClose>
                <SheetClose asChild><Link to="/downloads" className="rounded-md px-3 py-3 text-sm font-medium hover:bg-accent">Downloads</Link></SheetClose>
                <SheetClose asChild><Link to="/ajuda-suporte" className="rounded-md px-3 py-3 text-sm font-medium hover:bg-accent">Suporte</Link></SheetClose>
                <SheetClose asChild><Link to="/contacto" className="rounded-md px-3 py-3 text-sm font-medium hover:bg-accent">Contacto</Link></SheetClose>
                <div className="mt-4 border-t border-border pt-4">
                  {!user ? (
                    <SheetClose asChild><Button asChild className="w-full"><Link to="/login?mode=register">Criar conta gratuita</Link></Button></SheetClose>
                  ) : (
                    <SheetClose asChild><Button asChild className="w-full"><Link to="/dashboard">Abrir aplicação</Link></Button></SheetClose>
                  )}
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
