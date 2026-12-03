import { Link, useParams, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { ChevronRight } from 'lucide-react';
import { getModulo } from '@/data/modulos';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { ModuloIcon } from '@/components/modulos/ModuloIcon';
import { ModuloCTA } from '@/components/modulos/ModuloCTA';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { PilotAccessForm } from '@/components/modulos/PilotAccessForm';

export default function ModuloDetalhe() {
  const { slug } = useParams();
  const modulo = slug ? getModulo(slug) : undefined;

  useEffect(() => {
    if (!modulo) return;
    document.title = `${modulo.nome} — Módulo FKT`;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', modulo.tagline ?? modulo.descricao);
    if (window.location.hash === '#pedido-piloto') {
      requestAnimationFrame(() => document.getElementById('pedido-piloto')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }, [modulo]);

  if (!modulo) return <Navigate to="/modulos" replace />;

  const themeClass = ({ obras: 'fkt-works-theme', juridico: 'fkt-lex-theme', canil: 'fkt-vet-theme', dev: 'fkt-dev-theme', inspect: 'fkt-inspect-theme', perito: 'fkt-perito-theme', compliance: 'fkt-compliance-theme' } as const)[modulo.slug as 'obras' | 'juridico' | 'canil' | 'dev' | 'inspect' | 'perito' | 'compliance'];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: `${modulo.nome} — FKT`,
    applicationCategory: 'BusinessApplication',
    description: modulo.tagline ?? modulo.descricao,
  };

  return (
    <div className={`min-h-screen flex flex-col bg-background text-foreground ${themeClass ?? ''}`}>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />}
      <PublicHeader />

      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-6 py-6 text-sm text-muted-foreground flex items-center gap-2">
          <Link to="/modulos" className="hover:text-foreground">Módulos</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">{modulo.nome}</span>
        </div>

        {/* HERO */}
        <section className="max-w-4xl mx-auto px-6 py-12 text-center space-y-6">
          <div className="inline-flex items-center justify-center h-16 w-16 rounded-2xl bg-secondary">
            <ModuloIcon name={modulo.icone} className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">{modulo.nome}</h1>
          {modulo.tagline && (
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">{modulo.tagline}</p>
          )}
          {modulo.destaque && <p className="text-xs font-medium text-muted-foreground">{modulo.destaque}</p>}
          <div className="flex justify-center pt-2"><ModuloCTA modulo={modulo} /></div>
          {modulo.activationStatus !== 'enabled' && <p className="mx-auto max-w-xl text-sm text-muted-foreground">Este módulo está em preparação e ainda não está disponível para utilização geral. As áreas descritas nesta página representam o âmbito previsto, não uma declaração de funcionalidades já disponíveis.</p>}
          {modulo.slug === 'obras' && <p className="mx-auto max-w-xl text-sm text-muted-foreground">O FKT Works é o módulo prioritário em validação. O pedido de acesso permite avaliar a adequação ao piloto; não garante admissão nem cria uma conta.</p>}
        </section>

        {/* DESCRIÇÃO */}
        {modulo.descricaoLonga && (
          <section className="max-w-3xl mx-auto px-6 py-12 border-t border-border">
            <h2 className="text-2xl font-bold mb-6">O que é</h2>
            <div className="space-y-4 text-muted-foreground leading-relaxed">
              {modulo.descricaoLonga.map((p, i) => <p key={i}>{p}</p>)}
            </div>
          </section>
        )}

        {/* PROBLEMAS QUE O MÓDULO PROCURA RESOLVER */}
        {modulo.problemas && modulo.problemas.length > 0 && (
          <section className="max-w-3xl mx-auto px-6 py-12 border-t border-border">
            <h2 className="text-2xl font-bold mb-6">Problemas que procura resolver</h2>
            <ul className="space-y-3 text-muted-foreground leading-relaxed">
              {modulo.problemas.map((problema) => (
                <li key={problema} className="flex gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  <span>{problema}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* FUNCIONALIDADES */}
        {modulo.funcionalidades && (
          <section id="funcionalidades" className="bg-secondary/30 border-t border-border">
            <div className="max-w-5xl mx-auto px-6 py-16">
              <h2 className="text-2xl font-bold mb-3 text-center">{modulo.emPreparacao ? 'Âmbito funcional previsto' : 'O que pode organizar'}</h2>
              {modulo.emPreparacao && <p className="mx-auto mb-8 max-w-2xl text-center text-sm text-muted-foreground">Estas são as áreas definidas para o produto. A implementação e a validação de cada fluxo são necessárias antes da sua disponibilização.</p>}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {modulo.funcionalidades.map((f) => (
                  <Card key={f.titulo}>
                    <CardHeader className="space-y-2">
                      <ModuloIcon name={f.icone} className="h-5 w-5 text-primary" />
                      <CardTitle className="text-base">{f.titulo}</CardTitle>
                      <CardDescription>{f.descricao}</CardDescription>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* FLUXO */}
        {modulo.fluxo && (
          <section className="max-w-3xl mx-auto px-6 py-16 border-t border-border">
            <h2 className="text-2xl font-bold mb-3 text-center">Percurso de trabalho</h2>
            {modulo.emPreparacao && <p className="mx-auto mb-8 max-w-2xl text-center text-sm text-muted-foreground">Fluxo conceptual previsto para o módulo, sujeito à implementação e validação.</p>}
            <ol className="space-y-4">
              {modulo.fluxo.map((p, i) => (
                <li key={p.titulo} className="flex gap-4">
                  <div className="flex-shrink-0 h-8 w-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-semibold">
                    {i + 1}
                  </div>
                  <div>
                    <h3 className="font-semibold">{p.titulo}</h3>
                    <p className="text-sm text-muted-foreground">{p.descricao}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* FAQ */}
        {modulo.faq && modulo.faq.length > 0 && (
          <section className="bg-secondary/30 border-t border-border">
            <div className="max-w-3xl mx-auto px-6 py-16">
              <h2 className="text-2xl font-bold mb-8 text-center">Perguntas frequentes</h2>
              <Accordion type="single" collapsible className="w-full">
                {modulo.faq.map((f, i) => (
                  <AccordionItem key={i} value={`item-${i}`}>
                    <AccordionTrigger>{f.q}</AccordionTrigger>
                    <AccordionContent>{f.a}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </section>
        )}

        {modulo.slug === 'obras' && (
          <section id="pedido-piloto" className="max-w-2xl mx-auto px-6 py-20 border-t border-border scroll-mt-24">
            <div className="space-y-6">
              <div className="text-center space-y-3">
                <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Fale connosco sobre o FKT Works</h2>
                <p className="text-muted-foreground">Partilhe o contexto da sua actividade de fiscalização e as necessidades de acompanhamento de obra.</p>
              </div>
              <PilotAccessForm />
            </div>
          </section>
        )}

        {/* CTA FINAL */}
        <section className="max-w-3xl mx-auto px-6 py-20 text-center space-y-6 border-t border-border">
          {modulo.slug === 'obras' ? (
            <>
              <h2 className="text-3xl font-bold tracking-tight">Conheça o FKT Works</h2>
              <p className="text-muted-foreground">Fale connosco sobre a utilização do módulo no contexto da sua actividade de fiscalização.</p>
              <div className="flex justify-center"><ModuloCTA modulo={modulo} /></div>
            </>
          ) : (
            <>
              <h2 className="text-3xl font-bold tracking-tight">{modulo.nome} está em preparação</h2>
              <p className="text-muted-foreground">Estamos a consolidar o produto e a validar os fluxos antes de o disponibilizar. Consulte os restantes módulos FKT enquanto este trabalho decorre.</p>
              <div className="flex justify-center"><Link to="/modulos" className="text-sm font-medium underline underline-offset-4">Conhecer os módulos FKT</Link></div>
            </>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
