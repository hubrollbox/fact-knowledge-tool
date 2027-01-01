import { Link, useParams } from 'react-router-dom';
import NotFound from '@/pages/NotFound';
import { useEffect } from 'react';
import { setPublicPageMetadata } from '@/lib/seo';
import { ChevronRight } from 'lucide-react';
import { getModuloPublico } from '@/data/catalogoPublico';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { ModuloIcon } from '@/components/modulos/ModuloIcon';
import { ModuloEstadoPublico } from '@/components/modulos/ModuloEstadoPublico';
import { ModuloCTA } from '@/components/modulos/ModuloCTA';
import { PilotAccessForm } from '@/components/modulos/PilotAccessForm';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

export default function ModuloDetalhe() {
  const { slug } = useParams();
  const modulo = slug ? getModuloPublico(slug) : undefined;

  useEffect(() => {
    if (!modulo) return;
    setPublicPageMetadata(`${modulo.nome} — FKT`, modulo.tagline ?? modulo.descricao);
  }, [modulo]);

  if (!modulo) return <NotFound />;

  const themeClass = ({ obras: 'fkt-works-theme', juridico: 'fkt-lex-theme', canil: 'fkt-vet-theme', inspect: 'fkt-inspect-theme', perito: 'fkt-perito-theme', compliance: 'fkt-compliance-theme', fleet: 'fkt-fleet-theme' } as const)[modulo.slug as 'obras' | 'juridico' | 'canil' | 'inspect' | 'perito' | 'compliance' | 'fleet'];

  return (
    <div className={`min-h-screen flex flex-col bg-background text-foreground ${themeClass ?? ''}`}>
      <PublicHeader />
      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-6 py-6 text-sm text-muted-foreground flex items-center gap-2">
          <Link to="/aplicacoes" className="hover:text-foreground">Aplicações</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">{modulo.nome}</span>
        </div>

        <section className="max-w-4xl mx-auto px-6 py-12 text-center space-y-5">
          <div className="inline-flex items-center justify-center h-16 w-16 rounded-2xl bg-secondary">
            <ModuloIcon name={modulo.icone} className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">{modulo.nome}</h1>
          {modulo.tagline && <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">{modulo.tagline}</p>}
          <p className="max-w-2xl mx-auto text-sm leading-relaxed text-muted-foreground">{modulo.descricao}</p>
          <div className="flex justify-center pt-2"><ModuloCTA modulo={modulo} /></div>
          <ModuloEstadoPublico modulo={modulo} variant="notice" />
        </section>

        {modulo.descricaoLonga && (
          <section className="max-w-3xl mx-auto px-6 py-12 border-t border-border">
            <h2 className="text-2xl font-bold mb-6">O que permite organizar</h2>
            <div className="space-y-4 text-muted-foreground leading-relaxed">
              {modulo.descricaoLonga.map((p, i) => <p key={i}>{p}</p>)}
            </div>
          </section>
        )}

        {modulo.funcionalidades && (
          <section id="funcionalidades" className="bg-secondary/30 border-t border-border">
            <div className="max-w-5xl mx-auto px-6 py-16">
              <h2 className="text-2xl font-bold mb-3 text-center">{modulo.publicStatus === 'controlled-pilot' ? 'Funcionalidades em piloto' : modulo.publicStatus !== 'available' ? 'Âmbito funcional previsto' : 'Funcionalidades'}</h2>
              {modulo.publicStatus !== 'available' && <p className="mx-auto mb-8 max-w-2xl text-center text-sm text-muted-foreground">{modulo.publicStatus === 'controlled-pilot' ? 'As funcionalidades estão sujeitas ao âmbito e às validações do piloto; nem todos os percursos estão necessariamente validados.' : 'As áreas seguintes descrevem o âmbito funcional do módulo. Não significam que esteja disponível para utilização.'}</p>}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {modulo.funcionalidades.map(f => <Card key={f.titulo}><CardHeader className="space-y-2"><ModuloIcon name={f.icone} className="h-5 w-5 text-primary" /><CardTitle className="text-base">{f.titulo}</CardTitle><CardDescription>{f.descricao}</CardDescription></CardHeader></Card>)}
              </div>
            </div>
          </section>
        )}

        {modulo.faq && modulo.faq.length > 0 && (
          <section className="bg-secondary/30 border-t border-border">
            <div className="max-w-3xl mx-auto px-6 py-16">
              <h2 className="text-2xl font-bold mb-8 text-center">Perguntas frequentes</h2>
              <Accordion type="single" collapsible className="w-full">
                {modulo.faq.map((f, i) => <AccordionItem key={i} value={`item-${i}`}><AccordionTrigger>{f.q}</AccordionTrigger><AccordionContent>{f.a}</AccordionContent></AccordionItem>)}
              </Accordion>
            </div>
          </section>
        )}

        <section id="pedido-piloto" className="max-w-3xl mx-auto px-6 py-20 text-center space-y-6 border-t border-border">
          {modulo.publicStatus === 'controlled-pilot' ? (
            <>
              <h2 className="text-3xl font-bold tracking-tight">{modulo.slug === 'juridico' ? 'Pedir avaliação para piloto' : `Pedir acesso ao piloto ${modulo.nome}`}</h2>
              {modulo.slug === 'obras' ? <><p className="text-muted-foreground">Envie uma candidatura para análise. O pedido não garante acesso nem cria uma conta FKT.</p><PilotAccessForm /></> : <><p className="text-muted-foreground">O pedido serve para avaliar a elegibilidade do espaço de trabalho. A aprovação não activa o módulo nem concede acesso; qualquer utilização futura dependerá de convite e autorização específicos.</p><div className="flex justify-center"><ModuloCTA modulo={modulo} /></div></>}
            </>
          ) : (
            <><h2 className="text-3xl font-bold tracking-tight">Conheça o {modulo.nome}</h2><p className="text-muted-foreground">{modulo.publicStatus === 'preparing' ? 'O módulo continua em desenvolvimento e validação. Ainda não está aberto para utilização.' : modulo.availability === 'admin' ? 'A base operacional está implementada, mas a activação é feita exclusivamente pelo Administrador Global, responsável pela administração central da plataforma FKT, num espaço de trabalho seleccionado. Criar uma conta FKT não activa este módulo.' : 'Esta página apresenta informação sobre o módulo. Não está anunciado acesso operacional.'}</p><div className="flex justify-center"><Link to="/aplicacoes" className="text-sm font-medium underline underline-offset-4">Conhecer as aplicações FKT</Link></div></>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
