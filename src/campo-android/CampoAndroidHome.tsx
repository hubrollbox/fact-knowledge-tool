import { Link } from 'react-router-dom';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Card, CardContent } from '@/components/ui/card';
import { ScanSearch, ShieldCheck } from 'lucide-react';

export default function CampoAndroidHome() {
  const { activeModules, isLoading, isError, error } = useModuloActivo();

  if (isLoading) {
    return <main className="flex min-h-[60vh] items-center justify-center px-4 text-sm text-muted-foreground">A carregar o trabalho disponível…</main>;
  }

  if (isError) {
    return <main role="alert" className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center gap-3 px-4 text-center"><p className="font-medium">Não foi possível carregar o contexto do Campo.</p><p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : 'Verifique a ligação e tente novamente.'}</p><button type="button" className="text-sm font-medium underline" onClick={() => window.location.reload()}>Tentar novamente</button></main>;
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl space-y-5 px-4 py-6">
      <header className="space-y-1">
        <p className="text-xs font-semibold tracking-widest text-muted-foreground">FKT · CAMPO</p>
        <h1 className="text-2xl font-bold tracking-tight">Hoje</h1>
        <p className="text-sm text-muted-foreground">A aplicação Android disponibiliza os fluxos de campo activos e autorizados. O acesso depende dos módulos activos e das permissões confirmadas pelo servidor.</p>
      </header>

      {activeModules.includes('inspect') ? (
        <Link to="/inspect/campo" className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 p-4">
              <span className="rounded-lg bg-primary/10 p-3"><ScanSearch className="h-5 w-5 text-primary" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">Inspecção</span>
                <span className="block text-sm text-muted-foreground">Monitorizações e tarefas de higiene atribuídas</span>
              </span>
              <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>
      ) : (
        <Card><CardContent className="space-y-2 py-8 text-center">
          <ScanSearch className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="font-medium">Inspecção não está activa neste workspace</p>
          <p className="text-sm text-muted-foreground">O acesso depende dos módulos activos e das atribuições confirmadas pelo servidor.</p>
        </CardContent></Card>
      )}
    </main>
  );
}
