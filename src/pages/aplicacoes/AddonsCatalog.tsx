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
        <nav aria-label="Categorias do FKT" className="mb-10 flex flex-wrap justify-center gap-2">
          <Link to="/aplicacoes" className="rounded-md border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">Módulos</Link>
          <Link to="/aplicacoes/addons" aria-current="page" className="rounded-md border border-primary bg-primary/10 px-4 py-2 text-sm font-medium">Complementos e Integrações</Link>
        </nav>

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
              <Blocks className="h-6 w-6 text-primary" />
              <h2 className="text-xl font-semibold">Complementos</h2>
            </div>
            <p className="mb-5 text-sm leading-relaxed text-muted-foreground">
              Capacidades opcionais que acrescentam funcionalidades ao FKT. O FKT Core mantém-se gratuito;
              os complementos abaixo são prioridades de produto já identificadas, mas ainda não
              estão disponíveis para activação ou compra.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['Passe por obra', 'Planeado', 'Acesso ou utilização associado a uma obra.'],
                ['Armazenamento extra', 'Planeado', 'Capacidade adicional de armazenamento.'],
                ['Assinatura digital nos autos', 'Planeado', 'Assinatura digital aplicada aos autos.'],
                ['Implementação assistida', 'Planeado', 'Apoio na configuração e entrada em utilização.'],
              ].map(([name, status, description]) => (
                <div key={name} className="rounded-lg border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-medium">{name}</h3>
                    <span className="rounded-full border border-border px-2 py-1 text-xs text-muted-foreground">{status}</span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{description}</p>
                  <p className="mt-3 text-xs text-muted-foreground">Preço e condições por definir · Activação/compra ainda não disponível.</p>
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-xl border border-border bg-card p-6">
            <div className="mb-4 flex items-center gap-3">
              <Cable className="h-6 w-6 text-primary" />
              <h2 className="text-xl font-semibold">Integrações</h2>
            </div>
            <p className="mb-5 text-sm leading-relaxed text-muted-foreground">
              Integrações gratuitas previstas. Ainda não estão disponíveis para ligação
              nem devem ser interpretadas como integrações operacionais.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['Google', 'Em desenvolvimento', 'Integração com serviços Google.'],
                ['iCloud', 'Em desenvolvimento', 'Integração com serviços iCloud.'],
              ].map(([name, status, description]) => (
                <div key={name} className="rounded-lg border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-medium">{name}</h3>
                    <span className="rounded-full border border-border px-2 py-1 text-xs text-muted-foreground">{status}</span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{description}</p>
                  <p className="mt-3 text-xs text-muted-foreground">Gratuito · Ligação ainda não disponível.</p>
                </div>
              ))}
            </div>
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
                As integrações Google e iCloud estão previstos como gratuitos, mas continuam
                em desenvolvimento. Só será possível ligar, activar ou comprar cada item
                quando o respectivo estado mudar para disponível.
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
