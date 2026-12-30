import { Link } from 'react-router-dom';
import { ArrowRight, BriefcaseBusiness, ExternalLink } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

export default function CampoAccessChoice() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center gap-6 px-5 py-10">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-widest text-muted-foreground">FKT · ACESSO MÓVEL</p>
        <h1 className="text-2xl font-bold tracking-tight">Como pretende aceder?</h1>
        <p className="text-sm text-muted-foreground">Escolha o tipo de acesso associado à sua relação com a organização.</p>
      </header>

      <Link to="/campo" className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Card className="transition-colors hover:border-primary/50">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="rounded-lg bg-primary/10 p-3"><BriefcaseBusiness className="h-5 w-5 text-primary" /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Sou colaborador</span>
              <span className="block text-sm text-muted-foreground">Aceder ao FKT Campo com o meu perfil interno.</span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground" />
          </CardContent>
        </Card>
      </Link>

      <Link to="/portal" className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Card className="transition-colors hover:border-primary/50">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="rounded-lg bg-primary/10 p-3"><ExternalLink className="h-5 w-5 text-primary" /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Tenho acesso externo</span>
              <span className="block text-sm text-muted-foreground">Aceder ao FKT Portal como motorista ou outro utilizador externo.</span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground" />
          </CardContent>
        </Card>
      </Link>

      <p className="text-center text-xs text-muted-foreground">Os acessos são independentes e respeitam as permissões atribuídas pela organização.</p>
    </main>
  );
}
