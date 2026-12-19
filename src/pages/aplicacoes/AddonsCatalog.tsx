import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Blocks, Cable, Clock3 } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { setPublicPageMetadata } from '@/lib/seo';

export default function AddonsCatalog() {
  useEffect(() => {
    setPublicPageMetadata(
      'Add-ons e Conectores — Aplicações FKT',
      'Catálogo de extensões e integrações do FKT, com indicação do estado e das condições de activação.',
    );
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <nav aria-label="Famílias de aplicações" className="mb-10 flex flex-wrap justify-center gap-2">
          <Link to="/aplicacoes" className="rounded-md border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">Módulos</Link>
          <Link to="/aplicacoes/addons" aria-current="page" className="rounded-md border border-primary bg-primary/10 px-4 py-2 text-sm font-medium">Add-ons e Conectores</Link>
        </nav>

        <header className="mx-auto mb-12 max-w-3xl space-y-4 text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Ecossistema FKT</p>
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Add-ons e Conectores</h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Extensões e integrações que complementam o FKT Core e os módulos especializados,
            sem fragmentar o trabalho por plataformas ou espaços de trabalho.
          </p>
        </header>

        <section className="grid gap-5 md:grid-cols-2" aria-label="Catálogo de extensões">
          <article className="rounded-xl border border-border bg-card p-6">
            <div className="mb-4 flex items-center gap-3">
              <Blocks className="h-6 w-6 text-primary" />
              <h2 className="text-xl font-semibold">Add-ons</h2>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Funcionalidades complementares que acrescentam capacidade à plataforma.
              Cada add-on será apresentado com o seu âmbito, compatibilidade, condições e
              modalidade de activação ou compra, quando estas estiverem definidas.
            </p>
            <div className="mt-5 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
              Não há, nesta versão do catálogo, add-ons com condições de activação ou compra confirmadas para publicação.
            </div>
          </article>

          <article className="rounded-xl border border-border bg-card p-6">
            <div className="mb-4 flex items-center gap-3">
              <Cable className="h-6 w-6 text-primary" />
              <h2 className="text-xl font-semibold">Conectores</h2>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Integrações com serviços externos. A publicação de cada conector depende
              da validação técnica, das permissões necessárias, dos termos do fornecedor
              e da definição do modelo de acesso.
            </p>
            <div className="mt-5 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
              Não há, nesta versão do catálogo, conectores com disponibilidade e processo de ligação confirmados para publicação.
            </div>
          </article>
        </section>

        <section className="mt-8 rounded-xl border border-border bg-secondary/30 p-6">
          <div className="flex items-start gap-3">
            <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
            <div>
              <h2 className="font-semibold">Em desenvolvimento e planeamento</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Os itens só serão identificados individualmente nesta área quando existir
                uma definição verificável do âmbito e do estado. Não são apresentados
                como disponíveis nem passíveis de compra enquanto não estiverem validados.
              </p>
            </div>
          </div>
        </section>

        <div className="mt-10 flex justify-center">
          <Link to="/aplicacoes" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
            Voltar aos módulos <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
