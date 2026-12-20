import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { getModuloPublicoPath, modulosPublicos } from '@/data/catalogoPublico';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { ModuloIcon } from '@/components/modulos/ModuloIcon';
import { ModuloEstadoPublico } from '@/components/modulos/ModuloEstadoPublico';
import { useEffect } from 'react';
import { setPublicPageMetadata } from '@/lib/seo';

const moduleThemeClasses: Record<string, string> = {
  obras: 'fkt-works-theme',
  juridico: 'fkt-lex-theme',
  canil: 'fkt-vet-theme',
  inspect: 'fkt-inspect-theme',
  perito: 'fkt-perito-theme',
  compliance: 'fkt-compliance-theme',
  fleet: 'fkt-fleet-theme',
};

export default function ModulosHub() {
  useEffect(() => {
    setPublicPageMetadata(
      'Aplicações FKT — Módulos, complementos e integrações',
      'Explore os módulos especializados, complementos e integrações do ecossistema FKT e consulte o respectivo estado de disponibilidade.',
    );
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />

      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-10"><nav aria-label="Categorias de aplicações" className="mb-10 flex flex-wrap justify-center gap-2"><Link to="/aplicacoes" aria-current="page" className="rounded-md border border-primary bg-primary/10 px-4 py-2 text-sm font-medium">Módulos</Link><Link to="/aplicacoes/addons" className="rounded-md border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">Complementos e Integrações</Link></nav>
        <section className="text-center max-w-3xl mx-auto space-y-5 mb-16">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
            FKT · APLICAÇÕES
          </p>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
            Uma base comum para diferentes áreas de trabalho.
          </h1>
          <p className="text-lg text-muted-foreground leading-relaxed">
            O FKT Core é a base gratuita da plataforma e inclui capacidades transversais, entre elas Tesouraria. Os módulos especializados acrescentam processos próprios para actividades concretas. A conta e o workspace são comuns; a activação de cada módulo especializado é solicitada separadamente, de acordo com a sua disponibilidade.
          </p>
        </section>

        <section className="mb-16">
          <div className="text-center max-w-3xl mx-auto mb-8 space-y-3">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">
              Terreno e Escritório: duas dimensões do mesmo trabalho.
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              A plataforma acompanha o trabalho desde a recolha de informação no local até ao seu tratamento e análise.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Terreno</CardTitle>
                <CardDescription>Registo de informação no local e em mobilidade.</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground leading-relaxed">
                A dimensão Terreno está orientada para consultar informação e registar observações e evidências no local, através de dispositivos móveis, de acordo com as capacidades de cada módulo.
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Escritório</CardTitle>
                <CardDescription>Para processar, analisar e acompanhar a informação.</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground leading-relaxed">
                A dimensão Escritório apoia a preparação e revisão de processos, a análise de registos e o acompanhamento do trabalho, de acordo com as capacidades de cada módulo.
              </CardContent>
            </Card>
          </div>
          <p className="text-sm text-muted-foreground text-center mt-5">
            Terreno e Escritório são dimensões transversais do FKT Core e dos módulos, não aplicações nem espaços de trabalho separados. A Tesouraria integra o Core e não é um módulo adicional.
          </p>
        </section>

        <section>
          <div className="text-center mb-8 space-y-3">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">Módulos especializados</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              O catálogo apresenta o âmbito de cada módulo e o respetivo estado de acesso. As funcionalidades descritas nas páginas de módulos ainda não abertos são âmbito previsto, não disponibilidade operacional.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {modulosPublicos.map((mod) => (
              <Link key={mod.slug} to={getModuloPublicoPath(mod.slug)} className="group">
                <Card className={`h-full transition-all group-hover:shadow-md group-hover:border-primary/40 ${moduleThemeClasses[mod.slug] ?? ''}`}>
                  <CardHeader className="space-y-3">
                    <div className="flex items-center gap-3">
                      <ModuloIcon name={mod.icone} className="h-8 w-8 text-primary" />
                    </div>
                    <CardTitle className="flex items-center justify-between gap-3">
                      <span>{mod.nome}</span>
                      <ArrowRight className="h-4 w-4 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </CardTitle>
                    <ModuloEstadoPublico modulo={mod} />
                    <CardDescription>{mod.tagline ?? mod.descricao}</CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    {mod.problemas?.[0] && <p className="mb-3 leading-relaxed">{mod.problemas[0]}</p>}
                    {mod.funcionalidades?.length && mod.activationStatus === 'enabled' ? <p className="mb-2 text-xs font-medium uppercase tracking-wide">Áreas do módulo</p> : null}
                    {mod.activationStatus === 'enabled' && mod.funcionalidades?.slice(0, 3).map((f) => (
                      <div key={f.titulo} className="flex items-center gap-2 py-1">
                        <span className="h-1 w-1 rounded-full bg-muted-foreground/60" />
                        {f.titulo}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>

        <section className="text-center max-w-3xl mx-auto mt-16 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">O Core mantém a base comum.</h2>
          <p className="text-muted-foreground leading-relaxed">
            Um espaço de trabalho pode reunir vários módulos ativos, de acordo com a atividade e as permissões do utilizador. O dashboard do Core reúne tarefas partilhadas e pendências dos módulos ativos a que o utilizador tem acesso; cada módulo mantém os seus processos e informação específicos.
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}
