import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const plans = [
  {
    name: 'Solo',
    price: '29',
    description: 'Para o fiscal de obra independente.',
    fit: 'Uma operação individual que precisa de registos organizados e rastreáveis.',
  },
  {
    name: 'Equipa',
    price: '79',
    description: 'Para pequenas equipas de fiscalização.',
    fit: 'Uma equipa que precisa de partilhar informação e acompanhar várias frentes de trabalho.',
    featured: true,
  },
  {
    name: 'Pro',
    price: '149',
    description: 'Para operações de fiscalização com maior dimensão.',
    fit: 'Organizações que necessitam de maior capacidade e acompanhamento operacional.',
  },
];

export default function PrecosUtilizacao() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="px-6 py-16 md:py-24">
          <div className="mx-auto max-w-5xl space-y-8">
            <div className="mx-auto max-w-3xl space-y-5 text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">FKT · Preçários de referência</p>
              <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Preços por módulo, alinhados com o trabalho.</h1>
              <p className="mx-auto max-w-2xl text-lg leading-relaxed text-muted-foreground">
                O FKT Works está em validação comercial. Os valores abaixo são referências de trabalho, não uma oferta vinculativa. Os preços dos restantes módulos serão comunicados apenas quando existir âmbito e disponibilidade comercial confirmados.
              </p>
              <h2 className="pt-4 text-2xl font-semibold tracking-tight">FKT Works</h2>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {plans.map(plan => (
                <Card key={plan.name} className={plan.featured ? 'border-primary shadow-md' : ''}>
                  <CardHeader className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-xl">{plan.name}</CardTitle>
                      {plan.featured && <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">Plano recomendado</span>}
                    </div>
                    <p className="text-sm text-muted-foreground">{plan.description}</p>
                    <div className="flex items-baseline gap-1 pt-2">
                      <span className="text-4xl font-bold tracking-tight">{plan.price} €</span>
                      <span className="text-sm text-muted-foreground">/ mês</span>
                    </div>
                    <p className="text-sm leading-6 text-muted-foreground">{plan.fit}</p>
                  </CardHeader>
                  <CardContent>
                    <Button asChild className="w-full" variant={plan.featured ? 'default' : 'outline'}>
                      <Link to="/modulos/obras#pedido-piloto">Manifestar interesse <ArrowRight className="ml-2 h-4 w-4" /></Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="mx-auto max-w-3xl space-y-3 rounded-lg border border-border bg-card p-5">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                <div className="space-y-2 text-sm leading-6 text-muted-foreground">
                  <p className="font-medium text-foreground">Valores de referência para validação comercial</p>
                  <p>Estes valores são uma proposta de preços para a fase de lançamento e não constituem, nesta fase, uma oferta comercial vinculativa. Os limites de utilização, os membros incluídos, o armazenamento, o suporte e as condições de contratação estão a ser fechados e serão apresentados antes de qualquer adesão paga.</p>
                  <p>O tratamento de IVA será indicado nas condições comerciais aplicáveis antes da contratação.</p>
                </div>
              </div>
            </div>
          </div>
        </section>


        <section className="border-t border-border px-6 py-16">
          <div className="mx-auto max-w-3xl space-y-4 text-center">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Próximos módulos</p>
            <h2 className="text-2xl font-bold tracking-tight">Preços transparentes, quando os produtos estiverem prontos.</h2>
            <p className="leading-relaxed text-muted-foreground">FKT Lex, Vet, Inspect, Perito e Compliance encontram-se em preparação. Não publicamos preços nem condições de contratação para módulos que ainda não estão disponíveis. O modelo comercial será apresentado depois de os respectivos âmbitos, fluxos e condições terem sido validados.</p>
            <Button asChild variant="outline"><Link to="/modulos">Conhecer os módulos <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div>
        </section>

        <section className="border-t border-border bg-secondary/30 px-6 py-16">
          <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Como funciona o modelo</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                <p><strong className="text-foreground">Uma subscrição por workspace.</strong> O preço não é calculado multiplicando a mensalidade pelo número de pessoas que precisam de trabalhar em conjunto.</p>
                <p>Os planos destinam-se a diferentes dimensões de utilização: profissional independente, pequena equipa e operação de maior dimensão.</p>
                <p>Os limites concretos de cada plano só serão publicados quando estiverem definidos e efectivamente aplicados na plataforma.</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>O que estamos a fechar</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                {[
                  'Número de membros internos e regras de acesso externo',
                  'Capacidade de obras, ficheiros e armazenamento',
                  'Funcionalidades e módulos incluídos em cada plano',
                  'Exportações, suporte e níveis de serviço',
                  'Pagamento, renovação, alteração de plano e cancelamento',
                ].map(item => (
                  <div key={item} className="flex items-start gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" /><span>{item}</span></div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="border-t border-border px-6 py-16">
          <div className="mx-auto max-w-3xl space-y-6">
            <div className="text-center space-y-2">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Informação prática</p>
              <h2 className="text-2xl font-bold tracking-tight">Perguntas frequentes</h2>
            </div>
            <div className="divide-y divide-border rounded-lg border border-border">
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Os preços já estão disponíveis para contratação?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Ainda não. Os valores apresentados são referências para validação comercial. A contratação paga só será disponibilizada depois de publicados os limites, as condições e o tratamento de IVA aplicáveis.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Porque é que o preço é por workspace?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O valor do FKT Works está na organização do processo de fiscalização, na informação partilhada e na rastreabilidade do trabalho. Por isso, o modelo em avaliação tem o workspace como unidade comercial, em vez de cobrar automaticamente por cada utilizador.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Existe desconto anual?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Está em avaliação uma modalidade anual equivalente a dez mensalidades, correspondente a dois meses sem cobrança. O valor e as condições finais serão confirmados antes da abertura das subscrições.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como posso participar no piloto?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Pode apresentar um pedido de acesso ao piloto FKT Works na página do módulo. O envio do pedido não cria uma conta nem garante a admissão; o acesso depende de confirmação.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como funciona o cancelamento?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">As condições de cancelamento, renovação e cobrança serão apresentadas antes da contratação de qualquer plano pago. Não é devido pagamento pela mera criação de conta ou pelo envio de um pedido de acesso ao piloto, na ausência de uma oferta comercial activa e aceite.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como são tratados os meus dados e onde obtenho ajuda?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O tratamento de dados está descrito na <Link to="/privacidade" className="underline underline-offset-2">Política de Privacidade</Link>. Para instruções de utilização e apoio, consulte <Link to="/ajuda-suporte" className="underline underline-offset-2">Ajuda e Suporte</Link>.</p>
              </details>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-3xl space-y-5 px-6 py-16 text-center">
          <h2 className="text-2xl font-bold tracking-tight">Quer testar o FKT Works?</h2>
          <p className="text-muted-foreground">O piloto permite validar a utilização real com fiscais de obra e pequenas equipas antes da abertura das subscrições comerciais.</p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild><Link to="/modulos/obras#pedido-piloto">Pedir acesso ao piloto <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
            <Button asChild variant="outline"><Link to="/ajuda-suporte">Consultar ajuda e suporte</Link></Button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
