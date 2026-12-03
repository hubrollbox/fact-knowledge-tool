import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function PrecosUtilizacao() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="px-6 py-20 md:py-28">
          <div className="mx-auto max-w-4xl space-y-8 text-center">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">FKT · Subscrições</p>
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Um modelo claro para cada espaço de trabalho.</h1>
            <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">
              O FKT reúne módulos especializados numa única plataforma. O espaço de trabalho reúne a organização, os processos e os membros autorizados. As condições comerciais de cada módulo serão apresentadas antes da adesão.
            </p>
            <p className="mx-auto max-w-3xl leading-relaxed text-muted-foreground">
              Os preços e os limites de cada plano serão apresentados juntamente com as condições de utilização, antes de qualquer contratação. Não publicamos valores indicativos como se fossem uma oferta comercial definitiva.
            </p>
            <div className="flex justify-center">
              <Button asChild size="lg"><Link to="/modulos/obras#pedido-piloto">Conhecer o FKT Works <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-secondary/30 px-6 py-16">
          <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Um espaço de trabalho comum</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                <p>O espaço de trabalho reúne os membros autorizados e os processos da organização. A colaboração respeita os papéis e as permissões atribuídos.</p>
                <p>Cada módulo mantém os seus processos e dados específicos, assentes na fundação comum FKT Core.</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Informação antes da adesão</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                <p>Antes de contratar, serão indicados o preço, a periodicidade, o IVA aplicável e os limites concretos do plano.</p>
                <p>Serão igualmente apresentadas as regras de membros, armazenamento, funcionalidades incluídas, suporte, renovação e cancelamento.</p>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="border-b border-border px-6 py-16">
          <div className="mx-auto max-w-3xl space-y-5 text-center">
            <h2 className="text-2xl font-bold tracking-tight">Preços por módulo</h2>
            <p className="leading-relaxed text-muted-foreground">
              Cada módulo terá condições comerciais próprias, adequadas ao seu âmbito e à unidade de utilização. Os valores só serão publicados quando estiverem definidos e puderem ser aplicados pela plataforma.
            </p>
            <Button asChild variant="outline"><Link to="/modulos">Conhecer os seis módulos FKT <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-3xl space-y-6">
            <div className="text-center space-y-2">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Informação prática</p>
              <h2 className="text-2xl font-bold tracking-tight">Perguntas frequentes</h2>
            </div>
            <div className="divide-y divide-border rounded-lg border border-border">
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como será calculada a subscrição?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">A unidade de contratação e os limites de cada módulo serão indicados na respectiva oferta. Não assumimos uma cobrança por utilizador ou por espaço de trabalho antes de essas condições estarem definidas.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Os preços já estão disponíveis?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Os valores definitivos e as condições de contratação ainda não estão publicados. Serão apresentados antes de qualquer adesão paga, sem custos ocultos ou limites comunicados apenas depois da contratação.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">O que será indicado em cada plano?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Preço, periodicidade, IVA, número e tipo de membros, capacidade de utilização, armazenamento, funcionalidades incluídas, suporte, renovação e cancelamento.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">A criação de conta implica pagamento?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Não deve ser cobrado qualquer valor sem uma oferta comercial apresentada e aceite. As condições aplicáveis serão comunicadas antes da contratação.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como são tratados os meus dados e onde obtenho ajuda?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O tratamento de dados está descrito na <Link to="/privacidade" className="underline underline-offset-2">Política de Privacidade</Link>. Para instruções de utilização e apoio, consulte <Link to="/ajuda-suporte" className="underline underline-offset-2">Ajuda e Suporte</Link>.</p>
              </details>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
