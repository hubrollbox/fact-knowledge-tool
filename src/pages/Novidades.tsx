import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CircleDot } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { modulosPublicos, getModuloPublicoPath } from '@/data/catalogoPublico';
import { ModuloEstadoPublico } from '@/components/modulos/ModuloEstadoPublico';
import { setPublicPageMetadata } from '@/lib/seo';

const updates = [
  { date: '27/12/2026', title: 'FKT Escritório — builds de avaliação', description: 'Instaladores temporários para Windows e Linux já foram compilados. O macOS continua pendente. As builds ainda não foram validadas em computadores reais nem aprovadas para produção.' },
  { date: '27/12/2026', title: 'FKT Core gratuito', description: 'A base transversal da plataforma mantém-se gratuita e pode ser utilizada sem contratar módulos especializados.' },
  { date: '27/12/2026', title: 'FKT Frotas em piloto controlado', description: 'O módulo FKT Frotas encontra-se com acesso controlado por workspace, sujeito a autorização e validação.' },
];

export default function Novidades() {
  useEffect(() => setPublicPageMetadata('Estado dos módulos e novidades — FKT', 'Consulte o estado público de acesso dos módulos FKT e acompanhe as principais novidades da plataforma.'), []);
  return <div className="min-h-screen flex flex-col bg-background text-foreground">
    <PublicHeader />
    <main className="flex-1">
      <section className="px-6 py-20 md:py-24"><div className="mx-auto max-w-4xl space-y-5 text-center"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Estado do produto</p><h1 className="text-4xl font-bold tracking-tight md:text-6xl">O que está disponível. O que está a evoluir.</h1><p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">A maturidade e o acesso de cada módulo são apresentados separadamente. Um módulo em preparação ou em piloto controlado não deve ser entendido como disponibilidade geral.</p></div></section>
      <section className="border-y border-border bg-secondary/30 px-6 py-16"><div className="mx-auto max-w-6xl space-y-8"><h2 className="text-2xl font-bold">Estado dos módulos</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{modulosPublicos.map(module => <Card key={module.slug}><CardHeader className="space-y-3"><CardTitle>{module.nome}</CardTitle><ModuloEstadoPublico modulo={module} /></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">{module.tagline ?? module.descricao}</p><Link className="inline-flex items-center text-sm font-medium hover:underline" to={getModuloPublicoPath(module.slug)}>Consultar módulo <ArrowRight className="ml-2 h-4 w-4" /></Link></CardContent></Card>)}</div></div></section>
      <section className="px-6 py-16"><div className="mx-auto max-w-4xl space-y-8"><h2 className="text-2xl font-bold">Novidades</h2><ol className="space-y-5">{updates.map(update => <li key={update.title} className="relative border-l border-border pl-6"><CircleDot className="absolute -left-[9px] top-0 h-4 w-4 bg-background text-primary" /><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{update.date}</p><h3 className="mt-1 font-semibold">{update.title}</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{update.description}</p></li>)}</ol><p className="text-xs text-muted-foreground">As datas identificam a publicação deste ponto de situação, não necessariamente a data inicial de desenvolvimento ou de lançamento de cada funcionalidade.</p><Button asChild variant="outline"><Link to="/como-funciona">Ver como funciona <ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div></section>
    </main>
    <Footer />
  </div>;
}
