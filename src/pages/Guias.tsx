import { useEffect } from 'react';
import { BookOpenCheck, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { UserManual } from '@/components/support/UserManual';
import { setPublicPageMetadata } from '@/lib/seo';

export default function Guias() {
  useEffect(() => {
    setPublicPageMetadata(
      'Guias práticos FKT — Manual de utilização',
      'Aprenda a organizar dossiers, acompanhar obras e medições e utilizar as áreas do FKT através de instruções práticas.',
    );
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-10 sm:px-6">
        <header className="max-w-3xl space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium text-primary">
            <BookOpenCheck className="h-4 w-4" />
            Documentação prática
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Guias de utilização do FKT</h1>
          <p className="text-base leading-7 text-muted-foreground">
            Instruções para executar tarefas concretas, organizar informação e acompanhar trabalho técnico.
            Consulte os capítulos disponíveis e confirme as limitações indicadas em cada procedimento.
          </p>
        </header>

        <UserManual />

        <section className="flex flex-col gap-3 rounded-xl border border-border bg-secondary/30 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="space-y-1">
            <h2 className="font-semibold">Não encontrou o que procurava?</h2>
            <p className="text-sm text-muted-foreground">Consulte as respostas frequentes ou contacte o suporte.</p>
          </div>
          <Button asChild variant="outline">
            <Link to="/ajuda-suporte"><MessageSquare className="mr-2 h-4 w-4" /> Ajuda e suporte</Link>
          </Button>
        </section>
      </main>
      <Footer />
    </div>
  );
}
