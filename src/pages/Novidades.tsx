import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { modulosPublicos, getModuloPublicoPath } from '@/data/catalogoPublico';
import { ModuloEstadoPublico } from '@/components/modulos/ModuloEstadoPublico';
import { setPublicPageMetadata } from '@/lib/seo';

export default function Novidades() {
  useEffect(() => setPublicPageMetadata('Estado das aplicações — FKT', 'Consulte o estado público de disponibilidade das aplicações FKT e as respectivas áreas funcionais.'), []);
  return <div className="min-h-screen flex flex-col bg-background text-foreground">
    <PublicHeader />
    <main className="flex-1">
      <section className="px-6 py-16 md:py-20">
        <div className="mx-auto max-w-4xl space-y-5 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Estado do produto</p>
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Disponibilidade das aplicações.</h1>
          <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">Consulte o estado de cada aplicação antes de planear a sua utilização. A descrição de uma área funcional não significa que esteja aberta ao público ou validada para produção.</p>
        </div>
      </section>
      <section className="border-y border-border bg-secondary/30 px-6 py-16">
        <div className="mx-auto max-w-6xl space-y-8">
          <div className="max-w-3xl space-y-3"><h2 className="text-2xl font-bold">Aplicações FKT</h2><p className="text-sm leading-relaxed text-muted-foreground">O FKT Core é a base gratuita da plataforma. As aplicações especializadas têm estados de acesso próprios, apresentados em cada página.</p></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modulosPublicos.map(module => <Card key={module.slug}><CardHeader className="space-y-3"><CardTitle>{module.nome}</CardTitle><ModuloEstadoPublico modulo={module} /></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">{module.tagline ?? module.descricao}</p><Link className="inline-flex items-center text-sm font-medium hover:underline" to={getModuloPublicoPath(module.slug)}>Ver funcionalidades e âmbito <ArrowRight className="ml-2 h-4 w-4" /></Link></CardContent></Card>)}
          </div>
        </div>
      </section>
      <section className="px-6 py-14">
        <div className="mx-auto max-w-4xl rounded-xl border border-border p-6 md:p-8">
          <h2 className="text-xl font-semibold">Versões de avaliação</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">As builds instaláveis, sistemas operativos suportados, instruções e limitações de cada versão são mantidos na página de Downloads. Não misturamos notas de compilação com a disponibilidade funcional das aplicações.</p>
          <Button asChild className="mt-5" variant="outline"><Link to="/downloads">Consultar downloads <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
        </div>
      </section>
    </main>
    <Footer />
  </div>;
}
