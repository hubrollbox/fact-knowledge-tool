import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { modulos } from '@/data/modulos';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { ModuloIcon } from '@/components/modulos/ModuloIcon';
import { useEffect } from 'react';

const moduleThemeClasses: Record<string, string> = {
  obras: 'fkt-works-theme',
  juridico: 'fkt-lex-theme',
  canil: 'fkt-vet-theme',
  dev: 'fkt-dev-theme',
  inspect: 'fkt-inspect-theme',
  perito: 'fkt-perito-theme',
  compliance: 'fkt-compliance-theme',
};

export default function ModulosHub() {
  useEffect(() => {
    document.title = 'Módulos FKT — Soluções por actividade profissional';
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', 'Conheça FKT Works, Lex, Vet, Inspect, Perito e Compliance: módulos especializados para organizar informação, evidências, decisões e trabalho.');
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />

      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-16">
        <div className="text-center space-y-3 mb-12">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">Módulos</h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Uma plataforma comum para diferentes contextos profissionais. Cada módulo organiza os processos, a informação e o acompanhamento próprios da sua actividade.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modulos.map((mod) => (
            <Link key={mod.slug} to={`/modulos/${mod.slug}`} className="group">
              <Card className={`h-full transition-all group-hover:shadow-md group-hover:border-primary/40 ${moduleThemeClasses[mod.slug] ?? ''}`}>
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between">
                    <ModuloIcon name={mod.icone} className="h-8 w-8 text-primary" />
                    {(mod.emPreparacao || mod.destaque) && (
                      <span className="rounded-full border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground">
                        {mod.destaque ?? 'Em preparação'}
                      </span>
                    )}
                  </div>
                  <CardTitle className="flex items-center justify-between">
                    {mod.nome}
                    <ArrowRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </CardTitle>
                  <CardDescription>{mod.tagline ?? mod.descricao}</CardDescription>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  {mod.problemas?.[0] && <p className="mb-3 leading-relaxed">{mod.problemas[0]}</p>}
                  {mod.funcionalidades?.length ? <p className="mb-2 text-xs font-medium uppercase tracking-wide">{mod.emPreparacao ? "Âmbito funcional previsto" : "Áreas funcionais"}</p> : null}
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
      </main>

      <Footer />
    </div>
  );
}
