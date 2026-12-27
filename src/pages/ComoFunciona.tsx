import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, PlayCircle, Smartphone, Monitor, ShieldCheck } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getContactoMailto } from '@/constants/contactos';
import { setPublicPageMetadata } from '@/lib/seo';

const videos = [
  { title: 'Conhecer o FKT', description: 'Apresentação da plataforma, do Core e da organização do trabalho.' },
  { title: 'Trabalhar em Campo', description: 'Recolha de informação e evidências através do telemóvel.' },
  { title: 'Trabalhar no Escritório', description: 'Organização, análise, acompanhamento e consulta da informação.' },
];

export default function ComoFunciona() {
  useEffect(() => setPublicPageMetadata('Ver como funciona — FKT', 'Conheça o funcionamento do FKT, veja os vídeos demonstrativos e peça acesso ao workspace de demonstração.'), []);
  return <div className="min-h-screen flex flex-col bg-background text-foreground">
    <PublicHeader />
    <main className="flex-1">
      <section className="px-6 py-20 md:py-24">
        <div className="mx-auto max-w-4xl space-y-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Demonstração FKT</p>
          <h1 className="text-4xl font-bold tracking-tight md:text-6xl">Veja como o trabalho fica ligado à evidência.</h1>
          <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">O FKT reúne organização, registos, documentos e acompanhamento num único espaço de trabalho. Esta página será o ponto central dos vídeos e do acesso à demonstração.</p>
          <Button asChild size="lg"><a href={getContactoMailto('Pedido de acesso ao workspace de demonstração FKT')}>Pedir acesso à demonstração <ArrowRight className="ml-2 h-4 w-4" /></a></Button>
          <p className="text-xs text-muted-foreground">O workspace de demonstração e os dados fictícios estão preparados para validação. O acesso externo é disponibilizado mediante pedido; não são publicadas credenciais de demonstração.</p>
        </div>
      </section>
      <section className="border-y border-border bg-secondary/30 px-6 py-16">
        <div className="mx-auto max-w-6xl space-y-8">
          <div className="max-w-3xl space-y-3"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Vídeos demonstrativos</p><h2 className="text-3xl font-bold tracking-tight">Veja o FKT em funcionamento.</h2><p className="text-muted-foreground">Os vídeos serão publicados aqui à medida que forem gravados. Não apresentamos vídeos de terceiros nem ligações provisórias.</p></div>
          <div className="grid gap-5 md:grid-cols-3">
            {videos.map(video => <Card key={video.title} className="h-full">
              <CardHeader><div className="mb-2 flex h-36 items-center justify-center rounded-md border border-dashed bg-muted/40"><PlayCircle className="h-12 w-12 text-muted-foreground" /></div><CardTitle className="text-lg">{video.title}</CardTitle></CardHeader>
              <CardContent className="space-y-3"><p className="text-sm leading-relaxed text-muted-foreground">{video.description}</p><span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Vídeo em preparação</span></CardContent>
            </Card>)}
          </div>
        </div>
      </section>
      <section id="aplicacoes" className="border-y border-border bg-secondary/30 px-6 py-16">
        <div className="mx-auto max-w-5xl space-y-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Aplicações instaláveis</p>
          <h2 className="text-2xl font-bold tracking-tight">Experimente as versões de avaliação.</h2>
          <p className="mx-auto max-w-3xl text-sm leading-relaxed text-muted-foreground">O FKT Escritório tem builds temporárias para Windows e Linux. O instalador macOS ainda não está disponível. O FKT Campo tem apenas uma APK debug/POC. Nenhuma destas builds foi ainda validada como versão final de produção.</p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild><a href="https://github.com/hubrollbox/fact-knowledge-tool/actions/runs/52167003209" target="_blank" rel="noreferrer">Instaladores Desktop (Windows/Linux) <ArrowRight className="ml-2 h-4 w-4" /></a></Button>
            <Button asChild variant="outline"><a href="https://github.com/hubrollbox/fact-knowledge-tool/actions/runs/52126628930" target="_blank" rel="noreferrer">APK experimental Campo <ArrowRight className="ml-2 h-4 w-4" /></a></Button>
          </div>
          <p className="text-xs text-muted-foreground">Artefactos temporários: Desktop até 26/01/2027; Campo até 03/01/2027. A instalação e utilização são da responsabilidade de quem participa na avaliação. Não utilizar dados reais.</p>
        </div>
      </section>
      <section className="px-6 py-16">
        <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-3">
          <Card><CardHeader><Smartphone className="h-7 w-7 text-primary" /><CardTitle>Campo</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Recolha informação e evidências no local, através do telemóvel, de acordo com as capacidades de cada módulo.</CardContent></Card>
          <Card><CardHeader><Monitor className="h-7 w-7 text-primary" /><CardTitle>Escritório</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Organize registos, relacione informação, analise e acompanhe o trabalho num ecrã de maior dimensão.</CardContent></Card>
          <Card><CardHeader><ShieldCheck className="h-7 w-7 text-primary" /><CardTitle>Uma só plataforma</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Campo e Escritório partilham a mesma conta e o mesmo workspace. Não são produtos separados.</CardContent></Card>
        </div>
        <div className="mx-auto mt-10 flex max-w-3xl flex-col items-center gap-3 text-center"><h2 className="text-2xl font-bold">Comece pelo FKT Core.</h2><p className="text-sm text-muted-foreground">A base da plataforma é gratuita. Os módulos especializados dependem do respectivo estado de disponibilidade e activação.</p><div className="flex flex-wrap justify-center gap-3"><Button asChild><Link to="/login?mode=register">Criar conta gratuita</Link></Button><Button asChild variant="outline"><Link to="/precos">Consultar preços e condições</Link></Button></div></div>
      </section>
    </main>
    <Footer />
  </div>;
}
