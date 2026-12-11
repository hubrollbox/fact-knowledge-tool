import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { modulosPublicos } from '@/data/catalogoPublico';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { ModuloIcon } from '@/components/modulos/ModuloIcon';
import { ModuloEstadoPublico } from '@/components/modulos/ModuloEstadoPublico';
import { useEffect } from 'react';

const moduleThemeClasses: Record<string, string> = {
  obras: 'fkt-works-theme',
  juridico: 'fkt-lex-theme',
  canil: 'fkt-vet-theme',
  inspect: 'fkt-inspect-theme',
  perito: 'fkt-perito-theme',
  compliance: 'fkt-compliance-theme',
};

export default function ModulosHub() {
  const modulosDisponiveis = modulosPublicos.filter((mod) => mod.activationStatus === 'enabled');
  const modulosEmDesenvolvimento = modulosPublicos.filter((mod) => mod.activationStatus === 'disabled');

  useEffect(() => {
    document.title = 'Módulos FKT — Plataforma modular para diferentes actividades';
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', 'Conheça os módulos FKT: uma plataforma comum com ferramentas especializadas para organizar processos, informação, evidências e trabalho.');
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />

      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-16">
        <section className="text-center max-w-3xl mx-auto space-y-5 mb-16">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
            Uma plataforma. Diferentes áreas profissionais.
          </p>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
            Um núcleo comum. Módulos especializados para cada actividade.
          </h1>
          <p className="text-lg text-muted-foreground leading-relaxed">
            O FKT reúne ferramentas de trabalho numa única plataforma. O Core assegura a base comum; cada módulo adapta os processos, a informação e o acompanhamento às necessidades da sua actividade.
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
                <CardDescription>Para o profissional individual, no local e em mobilidade.</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground leading-relaxed">
                Acesso através do telemóvel à informação necessária para executar o trabalho, consultar dados e registar observações, fotografias, medições e evidências.
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Escritório</CardTitle>
                <CardDescription>Para processar, analisar e acompanhar a informação.</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground leading-relaxed">
                Preparação e revisão de processos, análise de registos e evidências, acompanhamento de actividade, tomada de decisão e produção de relatórios.
              </CardContent>
            </Card>
          </div>
          <p className="text-sm text-muted-foreground text-center mt-5">
            Terreno e Escritório são dimensões transversais do FKT Core e dos módulos, não aplicações nem espaços de trabalho separados.
          </p>
        </section>

        <section>
          <div className="text-center mb-8 space-y-3">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">Escolha a área de actividade</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Cada módulo disponibiliza uma organização e ferramentas próprias, mantendo a base comum da plataforma.
            </p>
          </div>

          {[
            { titulo: 'Disponíveis', descricao: 'Módulos com acesso operacional activo.', modulos: modulosDisponiveis },
            { titulo: 'Em desenvolvimento', descricao: 'Módulos cujo acesso ainda não está activado.', modulos: modulosEmDesenvolvimento },
          ].map((grupo) => (
            <div key={grupo.titulo} className="mb-12 last:mb-0">
              <div className="mb-5 space-y-1">
                <h3 className="text-xl font-semibold tracking-tight">{grupo.titulo}</h3>
                <p className="text-sm text-muted-foreground">{grupo.descricao}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {grupo.modulos.map((mod) => (
                  <Link key={mod.slug} to={`/modulos/${mod.slug}`} className="group">
                    <Card className={`h-full transition-all group-hover:shadow-md group-hover:border-primary/40 ${moduleThemeClasses[mod.slug] ?? ''}`}>
                      <CardHeader className="space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <ModuloIcon name={mod.icone} className="h-8 w-8 text-primary" />
                          <ModuloEstadoPublico modulo={mod} />
                        </div>
                        <CardTitle className="flex items-center justify-between">
                          {mod.nome}
                          <ArrowRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </CardTitle>
                        <CardDescription>{mod.tagline ?? mod.descricao}</CardDescription>
                      </CardHeader>
                      <CardContent className="text-sm text-muted-foreground">
                        {mod.problemas?.[0] && <p className="mb-3 leading-relaxed">{mod.problemas[0]}</p>}
                        {mod.funcionalidades?.length ? <p className="mb-2 text-xs font-medium uppercase tracking-wide">Áreas do módulo</p> : null}
                        {mod.funcionalidades?.slice(0, 3).map((f) => (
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
            </div>
          ))}
        </section>

        <section className="text-center max-w-3xl mx-auto mt-16 space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">Vários módulos. Um só espaço de trabalho.</h2>
          <p className="text-muted-foreground leading-relaxed">
            Um espaço de trabalho pode reunir vários módulos activos, de acordo com a actividade e as permissões do utilizador. O FKT Core agrega o acompanhamento e as pendências num dashboard comum, enquanto cada módulo mantém os seus processos, páginas e informação específicos.
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}
