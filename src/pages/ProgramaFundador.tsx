import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { setPublicPageMetadata } from '@/lib/seo';

const benefits = [
  'Os primeiros 3 meses da subscrição base são gratuitos.',
  'Depois dos primeiros 3 meses, aplica-se um desconto de 50% sobre a subscrição base.',
  'O desconto mantém-se enquanto a subscrição base permanecer activa, sem interrupção.',
  'O benefício abrange apenas Solo, Pro ou Enterprise.',
  'Os módulos especializados, integrações, armazenamento, implementação e restantes extras não estão incluídos.',
];

export default function ProgramaFundador() {
  useEffect(() => setPublicPageMetadata('Programa Fundador FKT — Junte-se aos primeiros 20', 'Conheça as condições de referência do Programa Fundador FKT, limitado aos primeiros 20 clientes elegíveis.'), []);
  return <div className="min-h-screen flex flex-col bg-background text-foreground">
    <PublicHeader />
    <main className="flex-1">
      <section className="px-6 py-20 md:py-24">
        <div className="mx-auto max-w-4xl space-y-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Programa Fundador</p>
          <h1 className="text-4xl font-bold tracking-tight md:text-6xl">Junte-se aos primeiros 20.</h1>
          <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">O Programa Fundador reconhece os primeiros 20 clientes elegíveis com condições especiais na subscrição base. O Programa Fundador reconhece os primeiros 20 clientes elegíveis com condições especiais na subscrição base.</p>
          <div className="grid gap-4 text-left sm:grid-cols-2">
            <Card><CardHeader><CardTitle className="text-2xl">3 meses</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Gratuitos na subscrição base.</CardContent></Card>
            <Card><CardHeader><CardTitle className="text-2xl">50% permanente*</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Desconto na subscrição base após o período gratuito.</CardContent></Card>
          </div>
          <Button asChild size="lg"><Link to="/contacto">Manifestar interesse <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          <p className="text-xs text-muted-foreground">*Enquanto a subscrição base se mantiver activa, sem interrupção.</p>
        </div>
      </section>
      <section className="border-y border-border bg-secondary/30 px-6 py-16">
        <div className="mx-auto max-w-3xl space-y-6">
          <h2 className="text-2xl font-bold">O que está incluído</h2>
          <ul className="space-y-3">{benefits.map(item => <li key={item} className="flex gap-3 text-sm leading-relaxed"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><span>{item}</span></li>)}</ul>
        </div>
      </section>
      <section className="px-6 py-16">
        <div className="mx-auto max-w-3xl space-y-4">
          <h2 className="text-2xl font-bold">Condições e transparência</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">O programa está limitado aos primeiros 20 clientes elegíveis. O benefício aplica-se à subscrição base Solo, Pro ou Enterprise: os primeiros três meses são gratuitos e, depois, aplica-se um desconto de 50% enquanto a subscrição base se mantiver activa sem interrupção. Os módulos especializados, integrações, armazenamento e restantes add-ons não estão incluídos.</p>
          <p className="text-sm leading-relaxed text-muted-foreground">Os preços gerais de Solo, Pro e Enterprise encontram-se publicados na página Preços: Solo 19 €/mês ou 190 €/ano; Pro 59 €/mês ou 590 €/ano; Enterprise desde 199 €/mês ou 1 990 €/ano. Os valores não incluem IVA e a modalidade anual corresponde ao pagamento de 10 mensalidades. O Programa Fundador aplica 3 meses gratuitos e, depois, 50% de desconto sobre a subscrição base, enquanto esta se mantiver activa sem interrupção. O benefício abrange apenas Solo, Pro ou Enterprise; módulos e restantes add-ons não estão incluídos. A manifestação de interesse não reserva automaticamente uma vaga nem activa descontos.</p>
          <div className="flex flex-wrap gap-3"><Button asChild><Link to="/contacto">Pedir esclarecimentos</Link></Button><Button asChild variant="outline"><Link to="/precos">Voltar a Preços</Link></Button></div>
        </div>
      </section>
    </main>
    <Footer />
  </div>;
}
