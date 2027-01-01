import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Blocks, Cable, Clock3 } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { setPublicPageMetadata } from '@/lib/seo';

export default function AddonsCatalog() {
  useEffect(() => {
    setPublicPageMetadata(
      'Complementos e Integrações FKT',
      'Conheça os complementos e as integrações previstos para a plataforma FKT e consulte o respectivo estado de disponibilidade.',
    );
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <header className="mx-auto mb-12 max-w-3xl space-y-4 text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Plataforma FKT</p>
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Complementos e Integrações</h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Capacidades adicionais e ligações a serviços externos, integradas com o FKT Core e os módulos especializados,
            sem fragmentar o trabalho por plataformas ou espaços de trabalho.
          </p>
        </header>

        <section className="space-y-5" aria-label="Catálogo de complementos e integrações">
          <article className="rounded-xl border border-border bg-card p-6">
            <div className="mb-4 flex items-center gap-3">
              <Cable className="h-6 w-6 text-primary" />
              <h2 className="text-xl font-semibold">Integrações externas</h2>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              As integrações externas só serão anunciadas neste catálogo quando o fornecedor,
              o âmbito funcional e a disponibilidade tiverem sido confirmados. Não são
              actualmente apresentadas integrações comerciais disponíveis para activação.
            </p>
          </article>
        </section>

        <section className="mt-8 rounded-xl border border-border bg-secondary/30 p-6">
          <div className="flex items-start gap-3">
            <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
            <div>
              <h2 className="font-semibold">Activação e compra</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Nesta versão, não existe checkout nem activação comercial automática.
                Os complementos planeados não têm ainda preços ou condições comerciais publicados.
                As integrações externas não são disponibilizadas para ligação ou compra nesta fase.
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
