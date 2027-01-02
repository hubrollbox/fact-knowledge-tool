import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { setPublicPageMetadata } from '@/lib/seo';

const benefits = [
  'Condições comerciais especiais para clientes elegíveis.',
  'Enquadramento adaptado aos módulos e à dimensão da organização.',
  'Condições comunicadas antes da contratação e formalizadas por escrito.',
];

export default function ProgramaFundador() {
  useEffect(() => setPublicPageMetadata('Programa Fundador FKT — Condições especiais', 'Conheça o Programa Fundador FKT e solicite informação sobre as condições comerciais para clientes elegíveis.'), []);
  return <div className="min-h-screen flex flex-col bg-background text-foreground">
    <PublicHeader />
    <main className="flex-1">
      <section className="px-6 py-20 md:py-24">
        <div className="mx-auto max-w-4xl space-y-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Programa Fundador</p>
          <h1 className="text-4xl font-bold tracking-tight md:text-6xl">Faça parte da construção do FKT.</h1>
          <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">O Programa Fundador prevê condições comerciais especiais para clientes elegíveis que acompanhem as primeiras fases de evolução do FKT.</p>
          <Card className="mx-auto max-w-2xl text-left"><CardHeader><CardTitle>Condições especiais</CardTitle></CardHeader><CardContent className="text-sm leading-6 text-muted-foreground">O enquadramento comercial é apresentado individualmente, em função dos módulos pretendidos e das condições acordadas com cada organização.</CardContent></Card>
          <Button asChild size="lg"><Link to="/contacto?assunto=Programa%20Fundador">Solicitar informação <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
        </div>
      </section>
      <section className="border-y border-border bg-secondary/30 px-6 py-16">
        <div className="mx-auto max-w-3xl space-y-6">
          <h2 className="text-2xl font-bold">Princípios do programa</h2>
          <ul className="space-y-3">{benefits.map(item => <li key={item} className="flex gap-3 text-sm leading-relaxed"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><span>{item}</span></li>)}</ul>
        </div>
      </section>
      <section className="px-6 py-16">
        <div className="mx-auto max-w-3xl space-y-4">
          <h2 className="text-2xl font-bold">Condições e transparência</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">A elegibilidade, o âmbito, os benefícios e a duração das condições especiais são confirmados antes de qualquer contratação e constam da proposta ou acordo aplicável. A manifestação de interesse não reserva uma condição nem activa qualquer desconto.</p>
          <p className="text-sm leading-relaxed text-muted-foreground">O FKT Core mantém-se gratuito nos termos gerais. Não existe uma subscrição paga da plataforma sem contratação de módulos. As condições do Programa Fundador não alteram esta regra.</p>
          <div className="flex flex-wrap gap-3"><Button asChild><Link to="/contacto?assunto=Programa%20Fundador">Pedir esclarecimentos</Link></Button><Button asChild variant="outline"><Link to="/precos">Consultar preços dos módulos</Link></Button></div>
        </div>
      </section>
    </main>
    <Footer />
  </div>;
}
