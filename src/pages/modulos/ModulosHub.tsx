import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { getModuloPublicoPath, modulosPublicos } from '@/data/catalogoPublico';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { ModuloIcon } from '@/components/modulos/ModuloIcon';
import { ModuloEstadoPublico } from '@/components/modulos/ModuloEstadoPublico';
import { useEffect, useState } from 'react';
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

const sectorFilters = [
  { label: 'Todos', slugs: null },
  { label: 'Construção', slugs: ['obras'] },
  { label: 'Alimentar', slugs: ['inspect'] },
  { label: 'Imobiliário', slugs: ['perito'] },
  { label: 'Jurídico', slugs: ['juridico'] },
  { label: 'Frotas', slugs: ['fleet'] },
  { label: 'Veterinária', slugs: ['canil'] },
  { label: 'Conformidade', slugs: ['compliance'] },
] as const;

export default function ModulosHub() {
  const [activeSector, setActiveSector] = useState<string>('Todos');
  const selectedSector = sectorFilters.find((sector) => sector.label === activeSector) ?? sectorFilters[0];
  const visibleModules = modulosPublicos.filter((mod) => !selectedSector.slugs || (selectedSector.slugs as readonly string[]).includes(mod.slug));

  useEffect(() => {
    setPublicPageMetadata(
      'Aplicações FKT — Soluções por actividade',
      'Conheça os módulos especializados do FKT e consulte o estado real de acesso de cada um.',
    );
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />

      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-10">
        <section className="text-center max-w-3xl mx-auto space-y-5 mb-16">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
            Aplicações FKT para diferentes actividades profissionais.
          </h1>
          <p className="text-lg text-muted-foreground leading-relaxed">
            O FKT Core é a base gratuita e autónoma da plataforma. Os módulos especializados acrescentam processos próprios e são contratados separadamente, quando disponíveis. Partilham a base comum do FKT, mantendo os respectivos processos e permissões. Cada módulo tem um estado de acesso próprio.
          </p>
        </section>

        <section className="mb-16">
          <div className="text-center max-w-3xl mx-auto mb-8 space-y-3">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">
              Duas aplicações para acompanhar o trabalho.
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              FKT Campo e FKT Escritório são aplicações instaláveis da mesma plataforma e partilham identidade, workspace, permissões e dados.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>FKT Campo</CardTitle>
                <CardDescription>Registo de informação no local e em mobilidade.</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground leading-relaxed">
                Consulte informação e registe observações e evidências no local, de acordo com as capacidades de cada módulo.
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>FKT Escritório</CardTitle>
                <CardDescription>Para processar, analisar e acompanhar a informação.</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground leading-relaxed">
                Organize processos, reveja registos e acompanhe o trabalho, de acordo com as capacidades de cada módulo.
              </CardContent>
            </Card>
          </div>
          <p className="text-sm text-muted-foreground text-center mt-5">
            São aplicações transversais ao FKT Core e aos módulos especializados; não são módulos nem workspaces separados. A Tesouraria integra o Core e não é um módulo adicional.
          </p>
        </section>

        <section>
          <div className="text-center mb-8 space-y-3">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">Aplicações especializadas</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Consulte a finalidade de cada módulo e confirme o respetivo estado de acesso. As funcionalidades previstas não devem ser confundidas com funcionalidades já disponíveis.
            </p>
          </div>

          <div className="mb-6 flex flex-wrap justify-center gap-2" role="group" aria-label="Filtrar aplicações por sector">
            {sectorFilters.map((sector) => (
              <button
                key={sector.label}
                type="button"
                aria-pressed={activeSector === sector.label}
                onClick={() => setActiveSector(sector.label)}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${activeSector === sector.label ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground'}`}
              >
                {sector.label}
              </button>
            ))}
          </div>
          <p className="mb-4 text-center text-xs text-muted-foreground" aria-live="polite">
            {visibleModules.length} {visibleModules.length === 1 ? 'aplicação' : 'aplicações'}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleModules.map((mod) => (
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
            Um espaço de trabalho pode reunir vários módulos ativos, de acordo com a atividade e as permissões do utilizador. O dashboard reúne tarefas partilhadas e pendências dos módulos activos a que o utilizador tem acesso. Cada módulo mantém os seus processos específicos.
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}
